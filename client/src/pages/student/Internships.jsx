import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { internshipService } from '../../services/internshipService';
import { studentService } from '../../services/studentService';
import {
  GraduationCap,
  Building2,
  MapPin,
  Clock,
  DollarSign,
  Award,
  Sparkles,
  X,
  ArrowRight,
  Filter
} from 'lucide-react';
import { ApplicationStatusBadges, AppliedStatusAction } from '../../components/ApplicationStatusPills';

export default function Internships() {
  const [internships, setInternships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [appliedMap, setAppliedMap] = useState({});
  const [student, setStudent] = useState(null);
  const [evalModal, setEvalModal] = useState(null);
  const [filterMode, setFilterMode] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([
      internshipService.getAllInternships({ mode: filterMode || undefined }),
      internshipService.getMyApplications().catch(() => null),
      student ? Promise.resolve({ student }) : studentService.getProfile().catch(() => null),
    ])
      .then(([internRes, appsRes, profRes]) => {
        if (!active) return;
        const list = internRes.internships || [];
        setInternships(list);

        const map = {};
        list.forEach((opp) => {
          if (opp.myApplicationStatus) map[opp.id] = opp.myApplicationStatus;
        });
        (appsRes?.applications || []).forEach((app) => {
          const oppId = app.opportunityId || app.internshipId;
          if (oppId) map[oppId] = app.status;
        });
        setAppliedMap((prev) => ({ ...prev, ...map }));

        if (profRes?.student) setStudent(profRes.student);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [filterMode]);

  const handleEvaluate = async (internship) => {
    if (!student) return;
    try {
      const res = await internshipService.evaluateStudent(internship.id, student);
      setEvalModal(res.evaluation);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-purple-600" />
            Internship Opportunities
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Discover and apply for curated practical internships matching your skills
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            className="text-xs border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium focus:ring-2 focus:ring-purple-500 transition"
          >
            <option value="">All Work Modes</option>
            <option value="HYBRID">Hybrid</option>
            <option value="ONLINE">Online (Remote)</option>
            <option value="OFFLINE">Offline (On-Site)</option>
          </select>
        </div>
      </div>

      {/* Internship Cards Grid */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500">
          Loading active internships...
        </div>
      ) : internships.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 p-12 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
          <GraduationCap className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No active internships found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Try changing the work mode filter or check back soon.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {internships.map((opp) => {
            const appliedStatus = appliedMap[opp.id] || opp.myApplicationStatus;
            return (
              <div
                key={opp.id}
                className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition duration-200 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                        <Building2 className="w-3.5 h-3.5" />
                        {opp.companyName}
                      </span>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white font-display mt-0.5">
                        {opp.title}
                      </h3>
                    </div>
                    <span className="text-xs bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 px-3 py-1 rounded-lg font-semibold border border-purple-200 dark:border-purple-800 shrink-0">
                      {opp.mode}
                    </span>
                  </div>

                  {appliedStatus && <ApplicationStatusBadges status={appliedStatus} />}

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {opp.description || 'Hands-on practical internship opportunity.'}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Stipend: {opp.stipend || 'Unpaid'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Duration: {opp.duration || '3 Months'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{opp.location || 'Remote'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>CGPA: ≥ {opp.minimumCgpa ?? opp.minCgpa ?? 0}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(opp.requiredSkills || []).map((s) => (
                      <span
                        key={s.name}
                        className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-medium px-2.5 py-0.5 rounded-md"
                      >
                        {s.name} ({s.minLevel || 'Basic'})
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                  <button
                    onClick={() => handleEvaluate(opp)}
                    className="inline-flex items-center gap-1.5 text-xs text-purple-600 dark:text-purple-400 hover:underline font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Check Eligibility
                  </button>
                  {appliedStatus ? (
                    <AppliedStatusAction status={appliedStatus} />
                  ) : (
                    <Link
                      to={`/student/internships/${opp.id}/apply`}
                      className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow-sm"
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

      {/* Eligibility Modal */}
      {evalModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 max-w-md w-full p-6 rounded-2xl shadow-xl space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-white text-base font-display flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                Eligibility Result
              </h3>
              <button onClick={() => setEvalModal(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-between items-center bg-purple-50 dark:bg-purple-950/40 p-4 rounded-xl border border-purple-100 dark:border-purple-900">
              <span className="text-xs uppercase font-bold tracking-wider text-purple-700 dark:text-purple-300">Eligibility Verdict</span>
              <span className={`text-xs font-bold px-3 py-1 rounded-lg ${evalModal.isEligible ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300' : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'}`}>
                {evalModal.isEligible ? 'ELIGIBLE' : 'NOT ELIGIBLE'}
              </span>
            </div>

            <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
              <span className="text-xs uppercase font-medium text-slate-500">Overall Match Score</span>
              <span className="text-lg font-bold text-purple-600 dark:text-purple-400 font-display">
                {evalModal.matchScoreFormatted || `${evalModal.matchScore}%`}
              </span>
            </div>

            {evalModal.criteriaDetails && (
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-800 dark:text-slate-200 uppercase text-[11px]">Criteria Breakdown</h4>
                {Object.entries(evalModal.criteriaDetails).map(([key, val]) => (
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
            )}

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
