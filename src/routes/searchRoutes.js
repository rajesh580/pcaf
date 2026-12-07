const express = require('express');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { getStudentApplicationStatusMap } = require('../services/opportunityRepository');

const router = express.Router();

const mergeOpportunitySkills = (opp) => {
  const fromRelation = (opp.requiredSkills || []).map((rs) => rs.skill?.name).filter(Boolean);
  const fromPreferred = Array.isArray(opp.preferredSkills) ? opp.preferredSkills : [];
  return [...new Set([...fromRelation, ...fromPreferred])];
};

/**
 * 1. Student Search: Companies, Jobs, Internships, Skill Programs
 */
router.get('/student-search', authenticate, async (req, res) => {
  try {
    const query = String(req.query.query || '').trim();
    const entity = String(req.query.entity || 'ALL').toUpperCase();
    const results = {};

    if (entity === 'ALL' || entity === 'COMPANIES') {
      const companies = await prisma.company.findMany({
        where: query
          ? {
              OR: [
                { name: { contains: query, mode: 'insensitive' } },
                { website: { contains: query, mode: 'insensitive' } },
              ],
            }
          : undefined,
        take: 30,
        orderBy: [{ isVerified: 'desc' }, { createdAt: 'desc' }],
        include: {
          _count: { select: { opportunities: { where: { status: 'ACTIVE' } } } },
        },
      });
      results.companies = companies.map((c) => ({
        id: c.id,
        name: c.name,
        website: c.website || '',
        verificationStatus: c.verificationStatus,
        isVerified: c.isVerified,
        openRolesCount: c._count?.opportunities || 0,
      }));
    }

    if (entity === 'ALL' || entity === 'JOBS' || entity === 'INTERNSHIPS') {
      const typeFilter =
        entity === 'JOBS' ? 'JOB' : entity === 'INTERNSHIPS' ? 'INTERNSHIP' : undefined;

      const opportunities = await prisma.opportunity.findMany({
        where: {
          status: 'ACTIVE',
          ...(typeFilter ? { type: typeFilter } : {}),
          ...(query
            ? {
                OR: [
                  { title: { contains: query, mode: 'insensitive' } },
                  { location: { contains: query, mode: 'insensitive' } },
                  { description: { contains: query, mode: 'insensitive' } },
                  { company: { name: { contains: query, mode: 'insensitive' } } },
                  { requiredSkills: { some: { skill: { name: { contains: query, mode: 'insensitive' } } } } },
                  { preferredSkills: { has: query } },
                ],
              }
            : {}),
        },
        take: 50,
        orderBy: { createdAt: 'desc' },
        include: {
          company: { select: { id: true, name: true } },
          requiredSkills: { include: { skill: { select: { name: true } } } },
        },
      });

      const qLower = query.toLowerCase();
      const matched = query
        ? opportunities.filter((opp) => {
            const hay = [
              opp.title,
              opp.location,
              opp.description,
              opp.company?.name,
              ...mergeOpportunitySkills(opp),
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase();
            return hay.includes(qLower);
          })
        : opportunities;

      const appMap = req.user.role === 'STUDENT'
        ? await getStudentApplicationStatusMap(req.user.id)
        : {};

      if (entity === 'ALL' || entity === 'JOBS') {
        results.jobs = matched
          .filter((opp) => opp.type === 'JOB')
          .map((j) => ({
            id: j.id,
            title: j.title,
            company: j.company?.name || 'Partner Company',
            location: j.location || j.workMode,
            package: j.salary || 'Negotiable',
            workMode: j.workMode,
            deadline: j.deadline,
            skills: mergeOpportunitySkills(j),
            myApplicationStatus: appMap[j.id]?.status || null,
          }));
      }

      if (entity === 'ALL' || entity === 'INTERNSHIPS') {
        results.internships = matched
          .filter((opp) => opp.type === 'INTERNSHIP')
          .map((i) => ({
            id: i.id,
            title: i.title,
            company: i.company?.name || 'Partner Company',
            mode: i.workMode,
            duration: i.duration || 'Flexible',
            stipend: i.stipend || 'Unpaid / Merit',
            location: i.location || i.workMode,
            deadline: i.deadline,
            skills: mergeOpportunitySkills(i),
            myApplicationStatus: appMap[i.id]?.status || null,
          }));
      }
    }

    if (entity === 'ALL' || entity === 'SKILL_PROGRAMS') {
      const programs = await prisma.trainingProgram.findMany({
        take: 40,
        orderBy: { createdAt: 'desc' },
      });
      const qLower = query.toLowerCase();
      results.skillPrograms = programs
        .filter((p) => {
          if (!qLower) return true;
          const hay = [p.title, p.domain, p.provider, ...(p.skillsCovered || [])]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(qLower);
        })
        .map((p) => ({
          id: p.id,
          title: p.title,
          domain: p.domain,
          provider: p.provider,
          mode: p.mode,
          format: p.format,
          durationWeeks: p.durationWeeks,
          skills: p.skillsCovered || [],
        }));
    }

    return res.json({ query, results });
  } catch (error) {
    console.error('Student search error:', error);
    return res.status(500).json({ error: 'Failed to search opportunities.' });
  }
});

/**
 * 2. Company Search: Students, Skills, Departments, Colleges, CGPA, Batch, Certifications
 */
router.get('/company-search', authenticate, async (req, res) => {
  try {
    const { skill, department, college, minCgpa, graduationYear, certification, search } = req.query;

    const where = {};
    if (minCgpa !== undefined && String(minCgpa).trim() !== '') {
      const parsedCgpa = parseFloat(minCgpa);
      if (!Number.isNaN(parsedCgpa)) where.cgpa = { gte: parsedCgpa };
    }
    if (graduationYear !== undefined && String(graduationYear).trim() !== '') {
      const parsedYear = parseInt(graduationYear, 10);
      if (!Number.isNaN(parsedYear)) where.graduationYear = parsedYear;
    }
    if (department && String(department).trim()) {
      const dept = String(department).trim();
      where.department = {
        OR: [
          { code: { contains: dept, mode: 'insensitive' } },
          { name: { contains: dept, mode: 'insensitive' } },
        ],
      };
    }
    if (college && String(college).trim()) {
      where.college = {
        OR: [
          { name: { contains: String(college).trim(), mode: 'insensitive' } },
          { code: { contains: String(college).trim(), mode: 'insensitive' } },
        ],
      };
    }
    if (skill && String(skill).trim()) {
      where.skills = {
        some: { skill: { name: { contains: String(skill).trim(), mode: 'insensitive' } } },
      };
    }
    if (certification && String(certification).trim()) {
      where.certifications = {
        some: { name: { contains: String(certification).trim(), mode: 'insensitive' } },
      };
    }
    if (search && String(search).trim()) {
      const term = String(search).trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { usn: { contains: term, mode: 'insensitive' } },
        { department: { code: { contains: term, mode: 'insensitive' } } },
        { college: { name: { contains: term, mode: 'insensitive' } } },
        { skills: { some: { skill: { name: { contains: term, mode: 'insensitive' } } } } },
      ];
    }

    const students = await prisma.student.findMany({
      where,
      take: 50,
      orderBy: [{ cgpa: 'desc' }, { name: 'asc' }],
      include: {
        college: { select: { name: true, code: true } },
        department: { select: { name: true, code: true } },
        skills: { include: { skill: { select: { name: true } } } },
        certifications: { select: { name: true } },
      },
    });

    const candidates = students.map((s) => ({
      id: s.id,
      userId: s.userId,
      name: s.name,
      usn: s.usn,
      college: s.college?.name || 'Partner Institution',
      department: s.department?.code || s.department?.name || '—',
      cgpa: s.cgpa,
      graduationYear: s.graduationYear,
      skills: s.skills.map((sk) => sk.skill?.name).filter(Boolean),
      certifications: s.certifications.map((c) => c.name).filter(Boolean),
    }));

    return res.json({ total: candidates.length, candidates });
  } catch (error) {
    console.error('Company search error:', error);
    return res.status(500).json({ error: 'Failed to search candidate directory.' });
  }
});

/**
 * 3. College Search: Companies, Opportunities, Students, Placement Records
 */
router.get('/college-search', authenticate, async (req, res) => {
  try {
    const query = String(req.query.query || '').trim();
    const entity = String(req.query.entity || 'ALL').toUpperCase();
    const results = {};

    if (entity === 'ALL' || entity === 'COMPANIES') {
      const companies = await prisma.company.findMany({
        where: query
          ? {
              OR: [
                { name: { contains: query, mode: 'insensitive' } },
                { website: { contains: query, mode: 'insensitive' } },
              ],
            }
          : undefined,
        take: 30,
        orderBy: [{ isVerified: 'desc' }, { name: 'asc' }],
      });
      results.companies = companies.map((c) => ({
        id: c.id,
        name: c.name,
        website: c.website || '',
        verificationStatus: c.verificationStatus,
        isVerified: c.isVerified,
      }));
    }

    if (entity === 'ALL' || entity === 'OPPORTUNITIES') {
      const opportunities = await prisma.opportunity.findMany({
        where: query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { location: { contains: query, mode: 'insensitive' } },
                { company: { name: { contains: query, mode: 'insensitive' } } },
              ],
            }
          : undefined,
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          company: { select: { name: true } },
          _count: { select: { applications: true } },
        },
      });
      const oppAppMap = req.user.role === 'STUDENT'
        ? await getStudentApplicationStatusMap(req.user.id)
        : {};
      results.opportunities = opportunities.map((o) => ({
        id: o.id,
        title: o.title,
        company: o.company?.name || 'Partner Company',
        type: o.type,
        workMode: o.workMode,
        location: o.location || o.workMode,
        packageOrStipend: o.type === 'JOB' ? o.salary || 'Negotiable' : o.stipend || 'Stipend',
        status: o.status,
        applicationsCount: o._count?.applications || 0,
        myApplicationStatus: oppAppMap[o.id]?.status || null,
      }));
    }

    if (entity === 'ALL' || entity === 'STUDENTS') {
      const students = await prisma.student.findMany({
        where: query
          ? {
              OR: [
                { name: { contains: query, mode: 'insensitive' } },
                { usn: { contains: query, mode: 'insensitive' } },
                { department: { code: { contains: query, mode: 'insensitive' } } },
                { department: { name: { contains: query, mode: 'insensitive' } } },
                { college: { name: { contains: query, mode: 'insensitive' } } },
              ],
            }
          : undefined,
        take: 30,
        orderBy: [{ cgpa: 'desc' }, { name: 'asc' }],
        include: {
          department: { select: { code: true, name: true } },
          college: { select: { name: true } },
        },
      });
      results.students = students.map((s) => ({
        id: s.id,
        userId: s.userId,
        name: s.name,
        usn: s.usn,
        department: s.department?.code || s.department?.name || '—',
        college: s.college?.name || '—',
        cgpa: s.cgpa,
        graduationYear: s.graduationYear,
      }));
    }

    if (entity === 'ALL' || entity === 'PLACEMENT_RECORDS') {
      const placements = await prisma.application.findMany({
        where: {
          status: { in: ['SELECTED', 'JOINED', 'INTERNSHIP_COMPLETED', 'COMPLETED'] },
          ...(query
            ? {
                OR: [
                  { student: { name: { contains: query, mode: 'insensitive' } } },
                  { student: { usn: { contains: query, mode: 'insensitive' } } },
                  { opportunity: { title: { contains: query, mode: 'insensitive' } } },
                  { opportunity: { company: { name: { contains: query, mode: 'insensitive' } } } },
                ],
              }
            : {}),
        },
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          student: { select: { name: true, usn: true } },
          opportunity: {
            select: {
              id: true,
              title: true,
              type: true,
              company: { select: { name: true } },
            },
          },
        },
      });
      results.placementRecords = placements.map((r) => ({
        id: r.id,
        studentName: r.student?.name || 'Student',
        usn: r.student?.usn || '—',
        company: r.opportunity?.company?.name || 'Partner Company',
        role: r.opportunity?.title || 'Role',
        type: r.opportunity?.type || 'JOB',
        status: r.status,
        matchScore: r.matchScore,
      }));
    }

    return res.json({ query, results });
  } catch (error) {
    console.error('College search error:', error);
    return res.status(500).json({ error: 'Failed to query placement and corporate index.' });
  }
});

module.exports = router;
