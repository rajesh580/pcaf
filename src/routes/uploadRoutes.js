const express = require('express');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { authenticate, authorize } = require('../middleware/auth');
const {
  uploadResume,
  uploadProfilePhoto,
  uploadToCloudinary,
  cloudinary,
  isNeonStorageConfigured,
  uploadToNeonStorage,
  getFromNeonStorage,
  deleteFromNeonStorage,
} = require('../services/uploadService');
const { resumesDir, cacheCloudinaryResume, removeCachedResume } = require('../services/resumeAssetService');
const prisma = require('../prisma');

const router = express.Router();

function streamCloudinaryResume(fetchUrl, res, format, attachment) {
  const allowedHost = (hostname) => hostname === 'cloudinary.com' || hostname.endsWith('.cloudinary.com');
  const send = (url, redirects = 0) => {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' || !allowedHost(parsedUrl.hostname)) {
      return res.status(502).json({ error: 'Cloudinary returned an unsupported resume location.' });
    }
    const upstream = https.get(parsedUrl, { headers: { Accept: 'application/pdf,application/octet-stream;q=0.9', 'User-Agent': 'PFAC-Portal resume access' } }, (assetRes) => {
      const status = assetRes.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status) && assetRes.headers.location && redirects < 4) {
        assetRes.resume();
        return send(new URL(assetRes.headers.location, parsedUrl).toString(), redirects + 1);
      }
      if (status < 200 || status >= 300) {
        assetRes.resume();
        return res.status(502).json({ error: 'Cloudinary denied access to this resume. Re-upload the file through Resume Management to store a portal copy.' });
      }
      const upstreamType = String(assetRes.headers['content-type'] || '').toLowerCase();
      const isWord = upstreamType.includes('wordprocessingml') || upstreamType.includes('msword') || ['doc', 'docx'].includes(format);
      if (!attachment && isWord) {
        assetRes.resume();
        return res.status(415).json({ error: 'This resume is a Word document. Download it or upload a PDF for inline preview.' });
      }
      const ext = format || (upstreamType.includes('wordprocessingml') ? 'docx' : upstreamType.includes('msword') ? 'doc' : 'pdf');
      const contentType = ext === 'pdf' ? 'application/pdf' : ext === 'doc' ? 'application/msword' : ext === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : upstreamType || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `${attachment ? 'attachment' : 'inline'}; filename="resume.${ext}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      assetRes.pipe(res);
    });
    upstream.on('error', (error) => {
      console.error('Cloudinary resume request failed:', error.message);
      if (!res.headersSent) res.status(502).json({ error: 'Could not retrieve this resume from Cloudinary. Re-upload it through Resume Management to store a portal copy.' });
      else res.destroy(error);
    });
  };
  send(fetchUrl);
}

/**
 * GET /api/upload/resume/preview
 * Streams the active student resume for in-page viewing (PDF inline)
 */
router.get('/resume/preview', authenticate, async (req, res) => {
  try {
    const student = await prisma.student.findUnique({
      where: { userId: req.user.id },
      select: { resumeUrl: true },
    });
    if (!student?.resumeUrl) {
      return res.status(404).json({ error: 'No resume linked to this account.' });
    }

    // Handle Neon Object Storage
    if (student.resumeUrl.startsWith('neon://')) {
      try {
        const key = student.resumeUrl.replace('neon://', '');
        const object = await getFromNeonStorage(key);
        const ext = path.extname(key).toLowerCase();
        const contentType = ext === '.pdf' ? 'application/pdf' : 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', 'inline; filename="resume.pdf"');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        return object.Body.pipe(res);
      } catch (neonErr) {
        console.error('Neon Object Storage preview error:', neonErr);
        return res.status(502).json({ error: 'Could not retrieve resume from Neon Object Storage.' });
      }
    }

    // Handle local file
    if (student.resumeUrl.startsWith('/uploads/')) {
      let localFilePath = path.join(__dirname, '../..', student.resumeUrl);
      if (!fs.existsSync(localFilePath) && fs.existsSync(resumesDir)) {
        // Fallback: search for any existing local upload matching this user ID
        const matchingFiles = fs.readdirSync(resumesDir).filter((file) => file.startsWith(`resume_${req.user.id}_`));
        if (matchingFiles.length > 0) {
          localFilePath = path.join(resumesDir, matchingFiles[matchingFiles.length - 1]);
        }
      }

      if (fs.existsSync(localFilePath)) {
        const ext = path.extname(localFilePath).toLowerCase();
        const contentType = ext === '.pdf' ? 'application/pdf' : 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', 'inline; filename="resume.pdf"');
        res.setHeader('Cache-Control', 'private, no-store');
        return fs.createReadStream(localFilePath).pipe(res);
      }
    }

    // Download and cache a Cloudinary asset only when its preview is requested.
    if (student.resumeUrl.includes('cloudinary.com')) {
      const cached = await cacheCloudinaryResume(student.resumeUrl);
      if (cached.extension !== '.pdf') return res.status(415).json({ error: 'This resume is a Word document. Download it or upload a PDF for inline preview.' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline; filename="resume.pdf"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      return fs.createReadStream(cached.filePath).pipe(res);
    }

    return res.status(404).json({ error: 'Resume file unavailable. Please re-upload your resume file.' });
  } catch (error) {
    console.error('Resume preview error:', error);
    return res.status(502).json({ error: error.message || 'Failed to stream resume preview.' });
  }
});

/**
 * GET /api/upload/resume/download
 * Downloads student resume as file attachment
 */
router.get('/resume/download', authenticate, async (req, res) => {
  try {
    const student = await prisma.student.findUnique({
      where: { userId: req.user.id },
      select: { resumeUrl: true },
    });
    if (!student?.resumeUrl) {
      return res.status(404).json({ error: 'No resume linked to this account.' });
    }

    // Handle Neon Object Storage
    if (student.resumeUrl.startsWith('neon://')) {
      try {
        const key = student.resumeUrl.replace('neon://', '');
        const object = await getFromNeonStorage(key);
        const ext = path.extname(key).toLowerCase();
        const contentType = ext === '.pdf' ? 'application/pdf' : 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="resume${ext || '.pdf'}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        return object.Body.pipe(res);
      } catch (neonErr) {
        console.error('Neon Object Storage download error:', neonErr);
        return res.status(502).json({ error: 'Could not download resume from Neon Object Storage.' });
      }
    }

    // Local file handling
    if (student.resumeUrl.startsWith('/uploads/')) {
      let localFilePath = path.join(__dirname, '../..', student.resumeUrl);
      if (!fs.existsSync(localFilePath) && fs.existsSync(resumesDir)) {
        const matchingFiles = fs.readdirSync(resumesDir).filter((file) => file.startsWith(`resume_${req.user.id}_`));
        if (matchingFiles.length > 0) {
          localFilePath = path.join(resumesDir, matchingFiles[matchingFiles.length - 1]);
        }
      }

      if (fs.existsSync(localFilePath)) {
        const ext = path.extname(localFilePath).toLowerCase();
        const contentType = ext === '.pdf' ? 'application/pdf' : 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="resume${ext}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        return fs.createReadStream(localFilePath).pipe(res);
      }
    }

    // Legacy Cloudinary fallback
    if (student.resumeUrl.includes('cloudinary.com')) {
      const assetUrl = new URL(student.resumeUrl);
      const match = assetUrl.pathname.match(/\/upload\/(?:v\d+\/)?(.+)$/);
      let fetchUrl = student.resumeUrl;
      if (match && match[1]) {
        const publicId = decodeURIComponent(match[1]);
        const format = publicId.match(/\.(pdf|docx?)$/i)?.[1]?.toLowerCase() || '';
        fetchUrl = cloudinary.utils.private_download_url(publicId, format, {
          resource_type: 'raw',
          type: 'upload',
        });
      }

      return streamCloudinaryResume(fetchUrl, res, match?.[1]?.match(/\.(pdf|docx?)$/i)?.[1]?.toLowerCase() || '', true);
    }

    return res.status(404).json({ error: 'Resume file not found on server.' });
  } catch (error) {
    console.error('Resume download error:', error);
    return res.status(500).json({ error: 'Failed to download resume.' });
  }
});

/**
 * POST /api/upload/resume
 * Upload student resume to Cloudinary and save its URL as the primary record.
 */
router.post(
  '/resume',
  authenticate,
  authorize('STUDENT'),
  uploadResume.single('resume'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please upload a resume file (PDF/DOCX).' });
      }

      const originalName = req.file.originalname || 'resume.pdf';
      const safeExtension = originalName.match(/\.(pdf|docx?)$/i)?.[0]?.toLowerCase() || '.pdf';
      const safeBaseName = originalName
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-z0-9_-]+/gi, '_')
        .replace(/^_+|_+$/g, '') || 'resume';

      const filename = `resume_${req.user?.id || 'user'}_${Date.now()}_${safeBaseName}${safeExtension}`;
      const previousStudent = await prisma.student.findUnique({
        where: { userId: req.user.id },
        select: { resumeUrl: true },
      });
      if (!previousStudent) return res.status(404).json({ error: 'Student profile not found.' });

      // 1. ALWAYS save to local uploads directory first
      fs.mkdirSync(resumesDir, { recursive: true });
      const localFilePath = path.join(resumesDir, filename);
      fs.writeFileSync(localFilePath, req.file.buffer);
      const relativeLocalUrl = `/uploads/resumes/${filename}`;

      let finalResumeUrl = relativeLocalUrl;

      // 2. Primary: Upload to Neon Object Storage if configured
      if (isNeonStorageConfigured) {
        try {
          const contentType = safeExtension === '.pdf'
            ? 'application/pdf'
            : safeExtension === '.docx'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : (req.file.mimetype || 'application/octet-stream');

          await uploadToNeonStorage(req.file.buffer, `resumes/${filename}`, contentType);
          finalResumeUrl = `neon://resumes/${filename}`;
        } catch (neonErr) {
          console.warn('Neon storage upload warning (falling back to Cloudinary/local):', neonErr.message);
        }
      }

      // 3. Fallback: If Cloudinary IS configured and Neon wasn't used, upload to Cloudinary
      const isCloudinaryConfigured = Boolean(
        process.env.CLOUDINARY_URL || (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)
      );

      if (!finalResumeUrl.startsWith('neon://') && isCloudinaryConfigured) {
        try {
          const result = await uploadToCloudinary(req.file.buffer, {
            folder: 'pfac/resumes',
            resource_type: 'raw',
            public_id: filename.replace(/\.[^.]+$/, ''),
            type: 'upload',
          });
          if (result?.secure_url) {
            finalResumeUrl = result.secure_url;
          }
        } catch (cloudErr) {
          console.warn('Cloudinary upload warning (falling back to local file storage):', cloudErr.message);
        }
      }

      await prisma.student.update({ where: { userId: req.user.id }, data: { resumeUrl: finalResumeUrl } });

      // Clean up previous file if needed
      const oldResumeUrl = previousStudent.resumeUrl;
      if (oldResumeUrl?.startsWith('neon://')) {
        deleteFromNeonStorage(oldResumeUrl.replace('neon://', ''));
      } else if (oldResumeUrl?.startsWith('/uploads/resumes/')) {
        const oldFilePath = path.resolve(resumesDir, path.basename(oldResumeUrl));
        if (fs.existsSync(oldFilePath) && oldFilePath !== localFilePath) {
          try { fs.unlinkSync(oldFilePath); }
          catch (error) { console.warn('Previous local resume cleanup failed:', error.message); }
        }
      } else if (oldResumeUrl) {
        removeCachedResume(oldResumeUrl);
      }

      return res.json({
        message: 'Resume uploaded successfully and linked to your profile!',
        fileUrl: finalResumeUrl,
      });
    } catch (error) {
      console.error('Resume upload error:', error);
      return res.status(500).json({ error: error.message || 'Failed to upload resume' });
    }
  }
);

/**
 * GET /api/upload/avatar/:userId
 * Public endpoint to stream profile pictures from Neon Object Storage or redirect to external provider
 */
router.get('/avatar/:userId', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.userId },
      select: { photoUrl: true },
    });
    if (!user || !user.photoUrl) {
      return res.status(404).json({ error: 'No profile photo found.' });
    }

    // If external Cloudinary URL, redirect
    if (user.photoUrl.startsWith('http://') || user.photoUrl.startsWith('https://')) {
      return res.redirect(user.photoUrl);
    }

    // Retrieve from Neon Object Storage
    if (isNeonStorageConfigured) {
      for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
        try {
          const key = `avatars/avatar_${req.params.userId}${ext}`;
          const object = await getFromNeonStorage(key);
          const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
          res.setHeader('Content-Type', mime);
          res.setHeader('Cache-Control', 'public, max-age=86400');
          return object.Body.pipe(res);
        } catch {
          // Continue to next extension
        }
      }
    }

    return res.status(404).json({ error: 'Avatar image not found in storage.' });
  } catch (error) {
    console.error('Avatar fetch error:', error);
    return res.status(500).json({ error: 'Failed to retrieve avatar.' });
  }
});

/**
 * POST /api/upload/avatar
 * Upload profile photo to Neon Object Storage (with Cloudinary fallback)
 */
router.post(
  '/avatar',
  authenticate,
  uploadProfilePhoto.single('avatar'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please upload an image file.' });
      }

      if (!req.file.mimetype?.startsWith('image/')) {
        return res.status(400).json({ error: 'Profile pictures must be an image file.' });
      }

      // 1. Primary: Neon Object Storage
      if (isNeonStorageConfigured) {
        try {
          const ext = req.file.originalname?.match(/\.(jpe?g|png|webp|gif)$/i)?.[0]?.toLowerCase() || '.png';
          const key = `avatars/avatar_${req.user.id}${ext}`;
          await uploadToNeonStorage(req.file.buffer, key, req.file.mimetype || 'image/png');
          const photoUrl = `/api/upload/avatar/${req.user.id}?t=${Date.now()}`;
          await prisma.user.update({
            where: { id: req.user.id },
            data: { photoUrl },
          });
          return res.json({
            message: 'Profile photo uploaded successfully to Neon Object Storage!',
            photoUrl,
          });
        } catch (neonErr) {
          console.warn('Neon storage avatar upload error (falling back to Cloudinary):', neonErr.message);
        }
      }

      // 2. Fallback: Cloudinary
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: 'pfac/profile_photos',
        resource_type: 'image',
        transformation: [{ width: 500, height: 500, crop: 'fill', gravity: 'face' }],
        public_id: `avatar_${req.user?.id || 'guest'}_${Date.now()}`,
      });

      await prisma.user.update({
        where: { id: req.user.id },
        data: { photoUrl: result.secure_url },
      });

      return res.json({
        message: 'Profile photo uploaded successfully',
        photoUrl: result.secure_url,
      });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
);

module.exports = router;
