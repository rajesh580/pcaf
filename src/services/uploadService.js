const cloudinary = require('cloudinary').v2;
const multer = require('multer');
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

// Configure Cloudinary
if (process.env.CLOUDINARY_URL) {
  cloudinary.config({
    cloudinary_url: process.env.CLOUDINARY_URL,
  });
} else {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

// Configure Neon Object Storage S3 Client
const isNeonStorageConfigured = Boolean(
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY &&
  process.env.AWS_ENDPOINT_URL_S3
);

const BUCKET_NAME = process.env.NEON_STORAGE_BUCKET || 'uploads';

const s3Client = isNeonStorageConfigured
  ? new S3Client({
      forcePathStyle: true,
      region: process.env.AWS_REGION || 'ap-southeast-1',
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    })
  : null;

/**
 * Upload buffer directly to Neon Object Storage
 */
async function uploadToNeonStorage(buffer, key, contentType = 'application/octet-stream') {
  if (!s3Client) throw new Error('Neon Object Storage is not configured.');
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });
  await s3Client.send(command);
  return { key, bucket: BUCKET_NAME };
}

/**
 * Get object stream from Neon Object Storage
 */
async function getFromNeonStorage(key) {
  if (!s3Client) throw new Error('Neon Object Storage is not configured.');
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });
  return await s3Client.send(command);
}

/**
 * Delete object from Neon Object Storage
 */
async function deleteFromNeonStorage(key) {
  if (!s3Client) return;
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });
    await s3Client.send(command);
  } catch (err) {
    console.warn(`Failed to delete ${key} from Neon Storage:`, err.message);
  }
}

// Memory storage for buffer-based upload (avoids peer dependency conflicts)
const storage = multer.memoryStorage();

const uploadResume = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

const uploadProfilePhoto = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

/**
 * Upload buffer directly to Cloudinary
 */
const uploadToCloudinary = (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    stream.end(buffer);
  });
};

module.exports = {
  cloudinary,
  uploadResume,
  uploadProfilePhoto,
  uploadToCloudinary,
  isNeonStorageConfigured,
  uploadToNeonStorage,
  getFromNeonStorage,
  deleteFromNeonStorage,
  BUCKET_NAME,
};
