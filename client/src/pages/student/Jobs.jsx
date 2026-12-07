import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { jobService } from '../../services/jobService';
import { internshipService } from '../../services/internshipService';
import { studentService } from '../../services/studentService';
import {
  Briefcase,
  Search,
  Building2,
  MapPin,
  DollarSign,
  Award,
  AlertCircle,
  Sparkles,
  X,
  ArrowRight,
  Calendar,
  GraduationCap
} from 'lucide-react';
import { ApplicationStatusBadges, AppliedStatusAction } from '../../components/ApplicationStatusPills';

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [appliedMap, setAppliedMap] = useState({});
  const [student, setStudent] = useState(null);
  const [evalModal, setEvalModal] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    Promise.all([
      jobService.getAllJobs({ search: search || undefined }),
      internshipService.getMyApplications().catch(() => null),
      student ? Promise.resolve({ student }) : studentService.getProfile().catch(() => null),
    ])
      .then(([jobsRes, appsRes, profRes]) => {
        if (!active) return;
        const list = jobsRes.jobs || [];
        setJobs(list);

        const map = {};
        list.forEach((j) => {
          if (j.myApplicationStatus) map[j.id] = j.myApplicationStatus;
        });
        (appsRes?.applications || []).forEach((app) => {
          const oppId = app.opportunityId || app.jobId || app.internshipId;
          if (oppId) map[oppId] = app.status;
        });
        setAppliedMap((prev) => ({ ...prev, ...map }));

        if (profRes?.student) setStudent(profRes.student);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err.response?.data?.error || 'Could not load job opportunities.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [search]);

  const handleEvaluate = async (job) => {
    if (!student) return;
    try {
      const res = await jobService.evaluateStudent(job.id, student);
      setEvalModal(res.evaluation);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-blue-600" />
            Full-Time Placement Drives
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Explore active full-time job openings with top corporate partners
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, company, or skill..."
            className="pl-9 pr-4 py-2.5 w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition"
          />
        </div>
      </div>

      {loadError && (
        <div role="alert" className="bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs font-semibold p-4 rounded-xl border border-rose-200 dark:border-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Jobs Grid */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500">
          Loading active job drives...
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 p-12 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No active job openings found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {search ? 'Try clearing your search filter or checking back later.' : 'Companies have not published any active full-time job drives yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {jobs.map((job) => {
            const appliedStatus = appliedMap[job.id] || job.myApplicationStatus;
            return (
              <div
                key={job.id}
                className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition duration-200 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                        <Building2 className="w-3.5 h-3.5" />
                        {job.companyName}
                      </span>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white font-display mt-0.5">
                        {job.title}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-3 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0">
                      <DollarSign className="w-3.5 h-3.5" />
                      {job.salaryPackage || 'Industry Standard'}
                    </span>
                  </div>

                  {appliedStatus && <ApplicationStatusBadges status={appliedStatus} />}

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {job.description || 'Full-time software engineering and technical position.'}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{job.location || 'Bangalore'} ({job.workMode || 'HYBRID'})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>CGPA Cutoff: ≥ {job.minimumCgpa ?? 0}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Batch: {job.graduationYear || 'Any'} • Max Backlogs: {job.maximumBacklogs ?? 0}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Deadline: {new Date(job.applicationDeadline || job.deadline).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(job.requiredSkills || []).map((s) => (
                      <span
                        key={s.name}
                        className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-medium px-2.5 py-0.5 rounded-md"
                      >
                        {s.name} ({s.minLevel})
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                  <button
                    onClick={() => handleEvaluate(job)}
                    className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Check Match Rating
                  </button>
                  {appliedStatus ? (
                    <AppliedStatusAction status={appliedStatus} />
                  ) : (
                    <Link
                      to={`/student/jobs/${job.id}/apply`}
                      className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow-sm"
                    >
                      <span>Apply Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Compatibility Modal */}
      {evalModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 max-w-md w-full p-6 rounded-2xl shadow-xl space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-white text-base font-display flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-600" />
                Job Placement Match Report
              </h3>
              <button onClick={() => setEvalModal(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-between items-center bg-blue-50 dark:bg-blue-950/40 p-4 rounded-xl border border-blue-100 dark:border-blue-900">
              <span className="text-xs uppercase font-bold tracking-wider text-blue-700 dark:text-blue-300">Overall Match Rating</span>
              <span className="text-2xl font-bold text-blue-600 dark:text-blue-400 font-display">
                {evalModal.matchScoreFormatted || `${evalModal.matchScore}%`}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-slate-800 dark:text-slate-200 uppercase text-[11px]">Criteria Breakdown</h4>
              {Object.entries(evalModal.criteriaDetails || {}).map(([key, val]) => (
                <div key={key} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300 capitalize">
                    {key === 'graduationYear' ? 'Graduation Year' : key}
                    {key === 'cgpa' ? ` (${val.value} vs ≥ ${val.required})` : ''}
                    {key === 'backlogs' ? ` (${val.value} vs ≤ ${val.maxAllowed})` : ''}
                    {key === 'graduationYear' ? ` (${val.value} vs ${val.required || 'Any'})` : ''}
                  </span>
                  <span className={val.met ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                    {val.met ? '✓ Eligible' : '✗ Mismatch'}
                  </span>
                </div>
              ))}
            </div>

            <button
              onClick={() => setEvalModal(null)}
              className="w-full bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold py-2.5 rounded-xl hover:bg-slate-800 transition"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
