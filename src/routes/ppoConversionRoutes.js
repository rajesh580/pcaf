const express = require('express');
const prisma = require('../prisma');
const { authenticate, authorize, checkPermission } = require('../middleware/auth');

const router = express.Router();

const TRACKABLE_STATUSES = [
  'SELECTED',
  'INTERNSHIP_STARTED',
  'INTERNSHIP_COMPLETED',
  'JOINED',
  'COMPLETED',
];

const applicationInclude = {
  student: {
    include: {
      user: { select: { id: true, email: true } },
      college: { select: { name: true } },
      department: { select: { name: true, code: true } },
    },
  },
  opportunity: {
    include: {
      company: { select: { id: true, name: true } },
    },
  },
};

function getRawSelectionDetails(application) {
  return application?.selectionRoundDetails &&
    typeof application.selectionRoundDetails === 'object' &&
    !Array.isArray(application.selectionRoundDetails)
    ? application.selectionRoundDetails
    : {};
}

function getPpoTrackingState(application) {
  const raw = getRawSelectionDetails(application);
  const saved = raw.ppoTracking && typeof raw.ppoTracking === 'object' ? raw.ppoTracking : {};
  return {
    attendancePercentage: saved.attendancePercentage ?? 0,
    performanceScore: saved.performanceScore ?? 0,
    projectCompletion: saved.projectCompletion || { completionPercentage: 0 },
    mentorFeedback: Array.isArray(saved.mentorFeedback) ? saved.mentorFeedback : [],
    skillImprovement: Array.isArray(saved.skillImprovement) ? saved.skillImprovement : [],
    finalEvaluation: saved.finalEvaluation || { verdict: 'PENDING', overallRemarks: '' },
    ppoDetails: saved.ppoDetails || {
      offered: false,
      status: null,
      jobTitle: null,
      salaryPackage: null,
      joiningDate: null,
      offerLetterUrl: application.offerLetterUrl || null,
    },
    updatedAt: saved.updatedAt || application.createdAt,
  };
}

function buildTrackingRecord(application) {
  const state = getPpoTrackingState(application);
  return {
    id: application.id,
    applicationId: application.id,
    studentId: application.studentId,
    studentUserId: application.student?.userId || null,
    studentName: application.student?.name || '',
    studentEmail: application.student?.user?.email || '',
    studentUsn: application.student?.usn || '',
    studentCollege: application.student?.college?.name || '',
    studentDepartment: application.student?.department?.name || application.student?.department?.code || '',
    companyId: application.opportunity?.companyId || null,
    companyName: application.opportunity?.company?.name || 'Host Company',
    opportunityId: application.opportunityId,
    opportunityTitle: application.opportunity?.title || '',
    opportunityType: application.opportunity?.type || 'INTERNSHIP',
    applicationStatus: application.status,
    ...state,
  };
}

async function savePpoTrackingState(application, nextTracking, extraData = {}) {
  const raw = getRawSelectionDetails(application);
  const mergedDetails = {
    ...raw,
    ppoTracking: {
      ...getPpoTrackingState(application),
      ...nextTracking,
      updatedAt: new Date().toISOString(),
    },
  };

  return prisma.application.update({
    where: { id: application.id },
    data: {
      selectionRoundDetails: mergedDetails,
      ...extraData,
    },
    include: applicationInclude,
  });
}

/**
 * 1. Get Internship & PPO Tracking Records for a Company
 */
router.get('/company', authenticate, checkPermission('APPLICATION_VIEW'), async (req, res) => {
  if (!['COMPANY_ADMIN', 'COMPANY_RECRUITER'].includes(req.user.role) || !req.user.recruiterAtId) {
    return res.status(403).json({ error: 'A linked company account is required.' });
  }

  try {
    const applications = await prisma.application.findMany({
      where: {
        opportunity: { companyId: req.user.recruiterAtId },
        status: { in: TRACKABLE_STATUSES },
      },
      include: applicationInclude,
      orderBy: { createdAt: 'desc' },
    });

    const records = applications.map(buildTrackingRecord);
    return res.json({ total: records.length, interns: records });
  } catch (error) {
    console.error('Company PPO tracking lookup failed:', error);
    return res.status(500).json({ error: 'Could not load PPO tracking records.' });
  }
});

/**
 * 2. Get Intern Evaluation & PPO Status (for Student, College Admin, or Platform Admin)
 */
router.get('/student/:studentId', authenticate, async (req, res) => {
  try {
    const student = await prisma.student.findFirst({
      where: {
        OR: [{ id: req.params.studentId }, { userId: req.params.studentId }],
      },
      select: { id: true, userId: true },
    });

    if (!student) {
      return res.status(404).json({ error: 'Student profile not found.' });
    }

    const isOwner = student.userId === req.user.id;
    const isAdminOrCollege = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'COLLEGE_ADMIN', 'DEPARTMENT_ADMIN', 'FACULTY_COORDINATOR'].includes(req.user.role);
    const isCompany = ['COMPANY_ADMIN', 'COMPANY_RECRUITER'].includes(req.user.role);

    if (!isOwner && !isAdminOrCollege && !isCompany) {
      return res.status(403).json({ error: 'You are not authorized to view this PPO record.' });
    }

    const applications = await prisma.application.findMany({
      where: {
        studentId: student.id,
        status: { in: TRACKABLE_STATUSES },
        ...(isCompany && req.user.recruiterAtId ? { opportunity: { companyId: req.user.recruiterAtId } } : {}),
      },
      include: applicationInclude,
      orderBy: { createdAt: 'desc' },
    });

    if (!applications.length) {
      return res.status(404).json({ error: 'No active internship or PPO tracking record found.' });
    }

    // Prioritize records with active PPO offers or internships
    const records = applications.map(buildTrackingRecord).sort((a, b) => {
      if (Boolean(b.ppoDetails?.offered) !== Boolean(a.ppoDetails?.offered)) {
        return b.ppoDetails?.offered ? 1 : -1;
      }
      if (a.opportunityType === 'INTERNSHIP' && b.opportunityType !== 'INTERNSHIP') return -1;
      if (a.opportunityType !== 'INTERNSHIP' && b.opportunityType === 'INTERNSHIP') return 1;
      return 0;
    });

    return res.json({
      trackingRecord: records[0],
      trackingRecords: records,
    });
  } catch (error) {
    console.error('Student PPO tracking lookup failed:', error);
    return res.status(500).json({ error: 'Could not load PPO tracking details.' });
  }
});

/**
 * 3. Log Mentor Feedback & Track Milestone Progress
 */
router.post('/:id/feedback', authenticate, checkPermission('APPLICATION_UPDATE'), async (req, res) => {
  const { notes, attendancePercentage, performanceScore, projectCompletionPercentage } = req.body;

  try {
    const application = await prisma.application.findUnique({
      where: { id: req.params.id },
      include: applicationInclude,
    });
    if (!application) return res.status(404).json({ error: 'Tracking record not found.' });
    if (['COMPANY_ADMIN', 'COMPANY_RECRUITER'].includes(req.user.role) && application.opportunity.companyId !== req.user.recruiterAtId) {
      return res.status(403).json({ error: 'This record belongs to another company.' });
    }

    const current = getPpoTrackingState(application);
    const nextFeedback = [...current.mentorFeedback];
    if (notes && String(notes).trim()) {
      nextFeedback.unshift({
        date: new Date().toISOString().split('T')[0],
        notes: String(notes).trim(),
      });
    }

    const nextAttendance = attendancePercentage !== undefined && attendancePercentage !== ''
      ? Math.min(100, Math.max(0, Number(attendancePercentage)))
      : current.attendancePercentage;
    const nextScore = performanceScore !== undefined && performanceScore !== ''
      ? Math.min(5, Math.max(0, Number(performanceScore)))
      : current.performanceScore;
    const nextProjectPct = projectCompletionPercentage !== undefined && projectCompletionPercentage !== ''
      ? Math.min(100, Math.max(0, Number(projectCompletionPercentage)))
      : (current.projectCompletion?.completionPercentage ?? 0);

    if (!Number.isFinite(nextAttendance) || !Number.isFinite(nextScore) || !Number.isFinite(nextProjectPct)) {
      return res.status(400).json({ error: 'Attendance, rating, and project completion must be valid numbers.' });
    }

    const updated = await savePpoTrackingState(application, {
      mentorFeedback: nextFeedback,
      attendancePercentage: nextAttendance,
      performanceScore: nextScore,
      projectCompletion: { completionPercentage: nextProjectPct },
    });

    return res.json({
      message: 'Mentor feedback and performance metrics saved.',
      record: buildTrackingRecord(updated),
    });
  } catch (error) {
    console.error('PPO feedback save failed:', error);
    return res.status(500).json({ error: 'Could not save mentor feedback.' });
  }
});

/**
 * 4. Record Skill Improvements during Internship
 */
router.post('/:id/skill-improvement', authenticate, checkPermission('APPLICATION_UPDATE'), async (req, res) => {
  const { skill, beforeLevel, afterLevel } = req.body;
  if (!skill || !String(skill).trim() || !beforeLevel || !afterLevel) {
    return res.status(400).json({ error: 'skill, beforeLevel, and afterLevel are required.' });
  }

  try {
    const application = await prisma.application.findUnique({
      where: { id: req.params.id },
      include: applicationInclude,
    });
    if (!application) return res.status(404).json({ error: 'Tracking record not found.' });
    if (['COMPANY_ADMIN', 'COMPANY_RECRUITER'].includes(req.user.role) && application.opportunity.companyId !== req.user.recruiterAtId) {
      return res.status(403).json({ error: 'This record belongs to another company.' });
    }

    const current = getPpoTrackingState(application);
    const entry = {
      skill: String(skill).trim(),
      before: String(beforeLevel).trim().toUpperCase(),
      after: String(afterLevel).trim().toUpperCase(),
    };

    const updated = await savePpoTrackingState(application, {
      skillImprovement: [...current.skillImprovement, entry],
    });

    const validLevels = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'];
    if (validLevels.includes(entry.after)) {
      const skillRecord = await prisma.skill.upsert({
        where: { name: entry.skill },
        update: {},
        create: { name: entry.skill, category: 'Technical' },
      }).catch(() => null);
      if (skillRecord) {
        await prisma.studentSkill.upsert({
          where: {
            studentId_skillId: { studentId: application.studentId, skillId: skillRecord.id },
          },
          update: { level: entry.after },
          create: { studentId: application.studentId, skillId: skillRecord.id, level: entry.after },
        }).catch(() => null);
      }
    }

    const record = buildTrackingRecord(updated);
    return res.json({
      message: 'Skill improvement recorded.',
      skillImprovement: record.skillImprovement,
      record,
    });
  } catch (error) {
    console.error('PPO skill improvement save failed:', error);
    return res.status(500).json({ error: 'Could not record skill improvement.' });
  }
});

/**
 * 5. Conduct Final Evaluation (ELIGIBLE vs NOT_ELIGIBLE)
 */
router.post('/:id/final-evaluation', authenticate, checkPermission('APPLICATION_UPDATE'), async (req, res) => {
  const { verdict, overallRemarks } = req.body;
  if (!['ELIGIBLE', 'NOT_ELIGIBLE'].includes(verdict)) {
    return res.status(400).json({ error: "Verdict must be either 'ELIGIBLE' or 'NOT_ELIGIBLE'." });
  }

  try {
    const application = await prisma.application.findUnique({
      where: { id: req.params.id },
      include: applicationInclude,
    });
    if (!application) return res.status(404).json({ error: 'Tracking record not found.' });
    if (['COMPANY_ADMIN', 'COMPANY_RECRUITER'].includes(req.user.role) && application.opportunity.companyId !== req.user.recruiterAtId) {
      return res.status(403).json({ error: 'This record belongs to another company.' });
    }

    const finalEvaluation = {
      evaluatedAt: new Date().toISOString(),
      verdict,
      overallRemarks: overallRemarks ? String(overallRemarks).trim() : '',
    };

    const updated = await savePpoTrackingState(application, { finalEvaluation });
    const record = buildTrackingRecord(updated);

    return res.json({
      message: `Final evaluation completed. Candidate marked as ${verdict} for PPO rollout.`,
      finalEvaluation: record.finalEvaluation,
      record,
    });
  } catch (error) {
    console.error('PPO final evaluation save failed:', error);
    return res.status(500).json({ error: 'Could not save final evaluation.' });
  }
});

/**
 * 6. Roll out PPO / Full-Time Placement Offer
 * (Requires student to be evaluated as ELIGIBLE)
 */
router.post('/:id/ppo-offer', authenticate, checkPermission('APPLICATION_UPDATE'), async (req, res) => {
  const { jobTitle, salaryPackage, joiningDate, offerLetterUrl } = req.body;
  if (!jobTitle || !salaryPackage || !joiningDate) {
    return res.status(400).json({ error: 'jobTitle, salaryPackage, and joiningDate are mandatory.' });
  }

  try {
    const application = await prisma.application.findUnique({
      where: { id: req.params.id },
      include: applicationInclude,
    });
    if (!application) return res.status(404).json({ error: 'Tracking record not found.' });
    if (['COMPANY_ADMIN', 'COMPANY_RECRUITER'].includes(req.user.role) && application.opportunity.companyId !== req.user.recruiterAtId) {
      return res.status(403).json({ error: 'This record belongs to another company.' });
    }

    const current = getPpoTrackingState(application);
    if (current.finalEvaluation?.verdict !== 'ELIGIBLE') {
      return res.status(400).json({
        error: 'Cannot extend PPO. Candidate must first receive an ELIGIBLE final evaluation verdict.',
      });
    }

    const ppoDetails = {
      offered: true,
      offeredAt: new Date().toISOString(),
      jobTitle: String(jobTitle).trim(),
      salaryPackage: String(salaryPackage).trim(),
      joiningDate,
      status: 'OFFER_EXTENDED',
      offerLetterUrl: offerLetterUrl ? String(offerLetterUrl).trim() : null,
    };

    const timeline = [
      ...(Array.isArray(application.statusTimeline) ? application.statusTimeline : []),
      {
        status: 'PPO_OFFER_EXTENDED',
        timestamp: new Date().toISOString(),
        notes: `PPO offered for ${ppoDetails.jobTitle} (${ppoDetails.salaryPackage})`,
      },
    ];

    const updated = await savePpoTrackingState(
      application,
      { ppoDetails },
      {
        ...(ppoDetails.offerLetterUrl && { offerLetterUrl: ppoDetails.offerLetterUrl }),
        statusTimeline: timeline,
      }
    );

    const record = buildTrackingRecord(updated);
    return res.status(201).json({
      message: `Pre-Placement Offer (PPO) issued to ${record.studentName} for ${ppoDetails.jobTitle}!`,
      ppoDetails: record.ppoDetails,
      record,
    });
  } catch (error) {
    console.error('PPO offer creation failed:', error);
    return res.status(500).json({ error: 'Could not issue PPO offer.' });
  }
});

/**
 * 7. Student Response to PPO (Accept or Decline)
 */
router.patch('/:id/ppo-response', authenticate, authorize('STUDENT'), async (req, res) => {
  const { response } = req.body; // 'ACCEPT' or 'DECLINE'
  if (!['ACCEPT', 'DECLINE'].includes(response)) {
    return res.status(400).json({ error: "Response must be 'ACCEPT' or 'DECLINE'." });
  }

  try {
    const application = await prisma.application.findUnique({
      where: { id: req.params.id },
      include: applicationInclude,
    });

    if (!application || application.student?.userId !== req.user.id) {
      return res.status(404).json({ error: 'No active PPO offer found for your account.' });
    }

    const current = getPpoTrackingState(application);
    if (!current.ppoDetails?.offered) {
      return res.status(404).json({ error: 'No active PPO offer has been extended for this record.' });
    }

    const nextOfferStatus = response === 'ACCEPT' ? 'OFFER_ACCEPTED' : 'OFFER_DECLINED';
    const nextPpoDetails = {
      ...current.ppoDetails,
      status: nextOfferStatus,
      respondedAt: new Date().toISOString(),
    };

    const timeline = [
      ...(Array.isArray(application.statusTimeline) ? application.statusTimeline : []),
      {
        status: nextOfferStatus,
        timestamp: new Date().toISOString(),
        notes: `Student ${response === 'ACCEPT' ? 'accepted' : 'declined'} the PPO offer.`,
      },
    ];

    const updated = await savePpoTrackingState(application, { ppoDetails: nextPpoDetails }, { statusTimeline: timeline });
    const record = buildTrackingRecord(updated);

    return res.json({
      message: `PPO Offer has been ${nextOfferStatus.replaceAll('_', ' ')}.`,
      ppoDetails: record.ppoDetails,
      record,
    });
  } catch (error) {
    console.error('PPO response failed:', error);
    return res.status(500).json({ error: 'Could not submit PPO offer response.' });
  }
});

module.exports = router;
