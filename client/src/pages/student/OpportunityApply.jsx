import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { jobService } from '../../services/jobService';
import { internshipService } from '../../services/internshipService';
import { studentService } from '../../services/studentService';
import api from '../../services/api';
import ResumeChoice from '../../components/ResumeChoice';
import { ApplicationStatusBadges } from '../../components/ApplicationStatusPills';
import { getOpportunityEligibilityIssues } from '../../utils/eligibility';
import {
  Briefcase,
  GraduationCap,
  Building2,
  MapPin,
  DollarSign,
  Award,
  Clock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileText,
  Upload,
  Plus,
  Sparkles,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';

export default function OpportunityApply({ type = 'JOB' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const isJob = type === 'JOB';
  const backPath = isJob ? '/student/jobs' : '/student/internships';
  const backLabel = isJob ? 'Back to Placement Jobs' : 'Back to Internships';

  const [opportunity, setOpportunity] = useState(null);
  const [student, setStudent] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [existingApp, setExistingApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [resumeFile, setResumeFile] = useState(null);
  const [resumeType, setResumeType] = useState('');
  const [uploadingResume, setUploadingResume] = useState(false);
  const [addingSkill, setAddingSkill] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [oppRes, profileRes, appsRes] = await Promise.all([
        isJob ? jobService.getJobById(id) : internshipService.getInternshipById(id),
        studentService.getProfile(),
        internshipService.getMyApplications().catch(() => ({ applications: [] }))
      ]);

      const oppData = isJob ? oppRes.job : oppRes.internship;
      setOpportunity(oppData || null);
      setStudent(profileRes.student || null);

      const matched = (appsRes.applications || []).find(
        (app) => (app.opportunityId || app.jobId || app.internshipId) === id
      );
      setExistingApp(matched || null);

      if (oppData && profileRes.student) {
        const evalRes = isJob
          ? await jobService.evaluateStudent(id, profileRes.student).catch(() => null)
          : await internshipService.evaluateStudent(id, profileRes.student).catch(() => null);
        if (evalRes?.evaluation) setEvaluation(evalRes.evaluation);
      }
    } catch (err) {
      setLoadError(err.response?.data?.error || 'Could not load this opportunity.');
    } finally {
      setLoading(false);
    }
  }, [id, isJob]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const refreshProfileAndEvaluation = async () => {
    const profileRes = await studentService.getProfile();
    setStudent(profileRes.student || null);
    if (opportunity && profileRes.student) {
      const evalRes = isJob
        ? await jobService.evaluateStudent(id, profileRes.student).catch(() => null)
        : await internshipService.evaluateStudent(id, profileRes.student).catch(() => null);
      if (evalRes?.evaluation) setEvaluation(evalRes.evaluation);
    }
  };

  const handleUploadNewResume = async () => {
    if (!resumeFile) return;
    setUploadingResume(true);
    setFeedback('');
    setError('');
    const formData = new FormData();
    formData.append('resume', resumeFile);
    try {
      await api.post('/upload/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFeedback('Resume uploaded and linked to your profile!');
      setResumeFile(null);
      setResumeType('UPLOADED');
      await refreshProfileAndEvaluation();
    } catch (err) {
      setError(err.response?.data?.error || 'Resume upload failed.');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleQuickAddSkill = async (skillName) => {
    setAddingSkill(skillName);
    setFeedback('');
    setError('');
    try {
      await studentService.addOrUpdateSkill({ name: skillName, level: 'INTERMEDIATE' });
      setFeedback(`Skill '${skillName}' added to your profile!`);
      await refreshProfileAndEvaluation();
    } catch (err) {
      setError(err.response?.data?.error || `Failed to add skill '${skillName}'.`);
    } finally {
      setAddingSkill('');
    }
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    if (!opportunity || !student) return;
    setError('');
    setFeedback('');

    const eligibilityIssues = getOpportunityEligibilityIssues(student, opportunity);
    if (eligibilityIssues.length > 0) {
      setError(`Not eligible: ${eligibilityIssues.join('; ')}. Update your Academic Profile first.`);
      return;
    }

    if (!['UPLOADED', 'GENERATED'].includes(resumeType)) {
      setError('Choose either your uploaded resume or generated profile resume before submitting.');
      return;
    }
    if (resumeType === 'UPLOADED' && !student.resumeUrl) {
      setError('Upload a resume first, or choose your generated profile resume.');
      return;
    }

    setSubmitting(true);
    try {
      if (isJob) {
        await jobService.applyForJob(opportunity.id, student, resumeType);
      } else {
        await internshipService.applyForInternship({
          internshipId: opportunity.id,
          internshipTitle: opportunity.title,
          companyName: opportunity.companyName,
          matchScore: evaluation?.matchScore ?? 90,
          resumeType
        });
      }
      setSubmitted(true);
      setFeedback(`Application for "${opportunity.title}" at ${opportunity.companyName} submitted successfully!`);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not submit your application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[320px] space-y-4">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-500">Loading application details...</p>
      </div>
    );
  }

  if (loadError || !opportunity) {
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{loadError || 'Opportunity not found'}</h2>
        <Link to={backPath} className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline">
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </Link>
      </div>
    );
  }

  const eligibilityIssues = getOpportunityEligibilityIssues(student, opportunity);
  const reqSkills = opportunity.requiredSkills || [];
  const studentSkillNames = (student?.skills || []).map((s) => s.name.toLowerCase());
  const matchingSkills = reqSkills.filter((s) => studentSkillNames.includes(s.name.toLowerCase()));
  const missingSkills = reqSkills.filter((s) => !studentSkillNames.includes(s.name.toLowerCase()));

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to={backPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </Link>
        {evaluation && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-300">
            <Sparkles className="w-3.5 h-3.5" />
            Match Score: {evaluation.matchScoreFormatted || `${evaluation.matchScore}%`}
          </span>
        )}
      </div>

      {/* Role Summary Banner */}
      <div className="bg-slate-900 text-white p-6 md:p-8 rounded-2xl border border-slate-800 shadow-md space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-500/20 border border-blue-400/30 text-blue-300 text-[11px] font-bold uppercase tracking-wider">
              {isJob ? <Briefcase className="w-3.5 h-3.5" /> : <GraduationCap className="w-3.5 h-3.5" />}
              {isJob ? 'Full-Time Job Application' : 'Internship Application'}
            </span>
            <h1 className="text-2xl font-bold font-display text-white">{opportunity.title}</h1>
            <p className="text-xs text-slate-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>{opportunity.companyName}</span>
            </p>
          </div>
          <div className="bg-emerald-500/15 border border-emerald-400/30 px-4 py-2 rounded-xl text-right">
            <span className="block text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
              {isJob ? 'CTC Package' : 'Stipend'}
            </span>
            <span className="text-base font-bold text-white flex items-center gap-1">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              {(isJob ? opportunity.salaryPackage : opportunity.stipend) || 'Industry Standard'}
            </span>
          </div>
        </div>

        {opportunity.description && (
          <p className="text-xs text-slate-300 leading-relaxed border-t border-slate-800 pt-4">
            {opportunity.description}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs text-slate-300">
          <div className="bg-slate-800/70 p-3 rounded-xl flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="truncate">{opportunity.location || 'Hybrid'} ({opportunity.workMode || 'HYBRID'})</span>
          </div>
          <div className="bg-slate-800/70 p-3 rounded-xl flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Min CGPA: {opportunity.minimumCgpa ?? 0}</span>
          </div>
          <div className="bg-slate-800/70 p-3 rounded-xl flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-400 shrink-0" />
            <span>{isJob ? `Batch: ${opportunity.graduationYear || 'Any'}` : `Duration: ${opportunity.duration || 'N/A'}`}</span>
          </div>
          <div className="bg-slate-800/70 p-3 rounded-xl flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Due: {new Date(opportunity.applicationDeadline || opportunity.deadline).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {submitted || existingApp ? (
        <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-sm text-center space-y-4">
          <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">
            {submitted ? 'Application Submitted!' : 'Already Applied'}
          </h2>
          <div className="flex justify-center">
            <ApplicationStatusBadges status={existingApp?.status || 'APPLIED'} />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {feedback || `You have already applied for "${opportunity.title}" at ${opportunity.companyName}. Current status: ${(existingApp?.status || 'APPLIED').replaceAll('_', ' ')}.`}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/student/applications')}
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition shadow-sm"
            >
              <span>Track My Applications</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              to={backPath}
              className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 px-5 py-2.5 rounded-xl text-xs font-semibold transition"
            >
              <span>{backLabel}</span>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmitApplication} className="space-y-6">
          {/* Eligibility Check Box */}
          {eligibilityIssues.length > 0 ? (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-2xl text-xs space-y-2">
              <div className="font-bold flex items-center gap-2 text-sm">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Academic Eligibility Mismatch</span>
              </div>
              <ul className="list-disc pl-5 space-y-1">
                {eligibilityIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
              <Link
                to="/student/profile"
                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-bold hover:underline pt-1"
              >
                Update your Academic Profile (CGPA / Batch / Backlogs) →
              </Link>
            </div>
          ) : (
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-2xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Your academic profile meets all eligibility requirements for this role.</span>
            </div>
          )}

          {feedback && (
            <div role="status" className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {error && (
            <div role="alert" className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 rounded-xl text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Resume Verification & Upload */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              Step 1: Select or Upload Your Resume
            </h2>

            {student?.resumeUrl ? (
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Uploaded Profile Resume Linked</p>
                    <p className="text-[11px] text-emerald-600 font-medium">Ready to attach to this application</p>
                  </div>
                </div>
                <Link
                  to="/student/resume"
                  className="text-xs bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 px-3 py-1.5 rounded-lg font-semibold transition"
                >
                  Manage Resume ↗
                </Link>
              </div>
            ) : (
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 font-medium">
                No uploaded resume is linked yet. Upload a PDF/DOCX below or select your generated profile resume.
              </div>
            )}

            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Upload New Resume (Optional)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setResumeFile(e.target.files[0])}
                  className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 flex-1"
                />
                <button
                  type="button"
                  disabled={!resumeFile || uploadingResume}
                  onClick={handleUploadNewResume}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition shrink-0 flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingResume ? 'Uploading...' : 'Upload'}</span>
                </button>
              </div>
            </div>

            <ResumeChoice student={student} value={resumeType} onChange={setResumeType} />
          </div>

          {/* Step 2: Skill Compatibility */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Step 2: Skill Compatibility ({matchingSkills.length}/{reqSkills.length} matched)
            </h2>

            <div>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase mb-2">
                Matching Skills in Profile
              </p>
              {matchingSkills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {matchingSkills.map((s) => (
                    <span
                      key={s.name}
                      className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs px-3 py-1 rounded-lg font-semibold"
                    >
                      ✓ {s.name} ({s.minLevel})
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No matching required skills listed on your profile yet.</p>
              )}
            </div>

            {missingSkills.length > 0 && (
              <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase mb-2">
                  Missing Skills ({missingSkills.length}) — Add if you already know them
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {missingSkills.map((s) => (
                    <div key={s.name} className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{s.name}</span>
                        <span className="text-[10px] text-slate-500 ml-2">Req: {s.minLevel}</span>
                      </div>
                      <button
                        type="button"
                        disabled={addingSkill === s.name}
                        onClick={() => handleQuickAddSkill(s.name)}
                        className="text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 px-2.5 py-1 rounded-lg font-semibold transition disabled:opacity-50 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{addingSkill === s.name ? 'Adding...' : 'Add'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Submit Footer */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <Link
              to={backPath}
              className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 rounded-xl text-xs font-semibold transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || eligibilityIssues.length > 0 || !['UPLOADED', 'GENERATED'].includes(resumeType) || (resumeType === 'UPLOADED' && !student?.resumeUrl)}
              className="px-6 py-2.5 bg-blue-600 text-white hover:bg-blue-700 rounded-xl text-xs font-semibold shadow-sm transition disabled:opacity-50 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Submitting Application...' : 'Confirm & Submit Application'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
