import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  DollarSign,
  TrendingUp,
  UserCheck,
  RefreshCw,
  Send,
  Plus,
  ChevronDown,
  ChevronUp,
  Briefcase
} from 'lucide-react';
import api from '../services/api';

const OFFER_BADGES = {
  OFFER_EXTENDED: 'bg-amber-50 text-amber-800 border-amber-200',
  OFFER_ACCEPTED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  OFFER_DECLINED: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function RecruiterPpoTab({ records, loading, error, onRefresh, onGoToApplications }) {
  const [expandedId, setExpandedId] = useState('');
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [feedbackForms, setFeedbackForms] = useState({});
  const [skillForms, setSkillForms] = useState({});
  const [evalForms, setEvalForms] = useState({});
  const [offerForms, setOfferForms] = useState({});

  const initFormsForRecord = (rec) => {
    setFeedbackForms((prev) => prev[rec.id] ? prev : {
      ...prev,
      [rec.id]: {
        attendancePercentage: rec.attendancePercentage ?? 90,
        performanceScore: rec.performanceScore ?? 4.2,
        projectCompletionPercentage: rec.projectCompletion?.completionPercentage ?? 80,
        notes: '',
      },
    });
    setSkillForms((prev) => prev[rec.id] ? prev : {
      ...prev,
      [rec.id]: { skill: '', beforeLevel: 'BEGINNER', afterLevel: 'INTERMEDIATE' },
    });
    setEvalForms((prev) => prev[rec.id] ? prev : {
      ...prev,
      [rec.id]: {
        verdict: rec.finalEvaluation?.verdict === 'NOT_ELIGIBLE' ? 'NOT_ELIGIBLE' : 'ELIGIBLE',
        overallRemarks: rec.finalEvaluation?.overallRemarks || '',
      },
    });
    setOfferForms((prev) => prev[rec.id] ? prev : {
      ...prev,
      [rec.id]: {
        jobTitle: rec.ppoDetails?.jobTitle || rec.opportunityTitle || 'Software Development Engineer',
        salaryPackage: rec.ppoDetails?.salaryPackage || '12 LPA',
        joiningDate: rec.ppoDetails?.joiningDate || '',
        offerLetterUrl: rec.ppoDetails?.offerLetterUrl || '',
      },
    });
  };

  const toggleExpand = (rec) => {
    const nextId = expandedId === rec.id ? '' : rec.id;
    setExpandedId(nextId);
    if (nextId) initFormsForRecord(rec);
    setNotice('');
    setActionError('');
  };

  const runAction = async (id, fn) => {
    setBusyId(id);
    setNotice('');
    setActionError('');
    try {
      const message = await fn();
      setNotice(message);
      await onRefresh();
    } catch (err) {
      setActionError(err.response?.data?.error || 'Operation failed.');
    } finally {
      setBusyId('');
    }
  };

  const summary = {
    total: records.length,
    eligible: records.filter((r) => r.finalEvaluation?.verdict === 'ELIGIBLE').length,
    offered: records.filter((r) => r.ppoDetails?.offered).length,
    accepted: records.filter((r) => r.ppoDetails?.status === 'OFFER_ACCEPTED').length,
  };

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-600" />
              Intern Performance & PPO Conversion Tracker
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Log attendance, mentor ratings, project completion, final eligibility verdicts, and issue Pre-Placement Offers (PPO) to selected/intern candidates.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Trackable Candidates', value: summary.total, tone: 'bg-slate-50 text-slate-800 border-slate-200' },
            { label: 'Evaluated Eligible', value: summary.eligible, tone: 'bg-blue-50 text-blue-800 border-blue-200' },
            { label: 'PPO Offers Extended', value: summary.offered, tone: 'bg-amber-50 text-amber-800 border-amber-200' },
            { label: 'Offers Accepted', value: summary.accepted, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
          ].map((kpi) => (
            <div key={kpi.label} className={`rounded-xl border px-3.5 py-2.5 ${kpi.tone}`}>
              <span className="block text-[10px] font-bold uppercase tracking-wider opacity-80">{kpi.label}</span>
              <strong className="mt-0.5 block text-xl font-bold">{kpi.value}</strong>
            </div>
          ))}
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {(error || actionError) && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
          {actionError || error}
        </div>
      )}

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <Briefcase className="w-9 h-9 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No candidates in Selected / Internship stages yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Move a candidate in the Applications tab to <strong>Selected</strong>, <strong>Internship Started</strong>, or <strong>Internship Completed</strong> to start logging evaluations and issuing PPO offers here.
          </p>
          <button
            type="button"
            onClick={onGoToApplications}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Go to Applications Tab
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((rec) => {
            const isExpanded = expandedId === rec.id;
            const fb = feedbackForms[rec.id] || {
              attendancePercentage: rec.attendancePercentage ?? 90,
              performanceScore: rec.performanceScore ?? 4.2,
              projectCompletionPercentage: rec.projectCompletion?.completionPercentage ?? 80,
              notes: '',
            };
            const sk = skillForms[rec.id] || { skill: '', beforeLevel: 'BEGINNER', afterLevel: 'INTERMEDIATE' };
            const ev = evalForms[rec.id] || {
              verdict: rec.finalEvaluation?.verdict === 'NOT_ELIGIBLE' ? 'NOT_ELIGIBLE' : 'ELIGIBLE',
              overallRemarks: rec.finalEvaluation?.overallRemarks || '',
            };
            const of = offerForms[rec.id] || {
              jobTitle: rec.ppoDetails?.jobTitle || rec.opportunityTitle || '',
              salaryPackage: rec.ppoDetails?.salaryPackage || '12 LPA',
              joiningDate: rec.ppoDetails?.joiningDate || '',
              offerLetterUrl: rec.ppoDetails?.offerLetterUrl || '',
            };
            const busy = busyId === rec.id;

            return (
              <article key={rec.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50/90 px-5 py-4 border-b border-slate-200">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{rec.studentName}</h3>
                      <span className="text-xs text-slate-500">({rec.studentEmail})</span>
                      <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {rec.applicationStatus.replaceAll('_', ' ')}
                      </span>
                      {rec.ppoDetails?.offered && (
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${OFFER_BADGES[rec.ppoDetails.status] || 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                          {rec.ppoDetails.status.replaceAll('_', ' ')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Role: <strong className="text-slate-700">{rec.opportunityTitle}</strong> ({rec.opportunityType})
                      {rec.studentDepartment ? ` · ${rec.studentDepartment}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-center">
                      <span className="block text-[10px] text-slate-400">Attendance</span>
                      <strong className="text-slate-800">{rec.attendancePercentage}%</strong>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-center">
                      <span className="block text-[10px] text-slate-400">Rating</span>
                      <strong className="text-amber-600">{rec.performanceScore} / 5</strong>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-center">
                      <span className="block text-[10px] text-slate-400">Project</span>
                      <strong className="text-blue-700">{rec.projectCompletion?.completionPercentage || 0}%</strong>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-center">
                      <span className="block text-[10px] text-slate-400">Verdict</span>
                      <strong className={rec.finalEvaluation?.verdict === 'ELIGIBLE' ? 'text-emerald-700' : rec.finalEvaluation?.verdict === 'NOT_ELIGIBLE' ? 'text-rose-600' : 'text-amber-700'}>
                        {rec.finalEvaluation?.verdict || 'PENDING'}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExpand(rec)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <span>{isExpanded ? 'Close' : 'Evaluate & PPO'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="grid gap-5 p-5 lg:grid-cols-2 bg-white">
                    {/* 1. Log Mentor Feedback & Metrics */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-blue-600" />
                        1. Mentor Feedback & Progress Metrics
                      </h4>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Attendance %</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={fb.attendancePercentage}
                            onChange={(e) => setFeedbackForms({ ...feedbackForms, [rec.id]: { ...fb, attendancePercentage: e.target.value } })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Rating (0–5)</label>
                          <input
                            type="number"
                            min="0"
                            max="5"
                            step="0.1"
                            value={fb.performanceScore}
                            onChange={(e) => setFeedbackForms({ ...feedbackForms, [rec.id]: { ...fb, performanceScore: e.target.value } })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Project %</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={fb.projectCompletionPercentage}
                            onChange={(e) => setFeedbackForms({ ...feedbackForms, [rec.id]: { ...fb, projectCompletionPercentage: e.target.value } })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Add mentor review note / milestone feedback..."
                        value={fb.notes}
                        onChange={(e) => setFeedbackForms({ ...feedbackForms, [rec.id]: { ...fb, notes: e.target.value } })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => runAction(rec.id, async () => {
                          const res = await api.post(`/ppo-conversion/${rec.id}/feedback`, fb);
                          setFeedbackForms((prev) => ({ ...prev, [rec.id]: { ...fb, notes: '' } }));
                          return res.data.message;
                        })}
                        className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {busy ? 'Saving…' : 'Save Feedback & Metrics'}
                      </button>

                      {rec.mentorFeedback?.length > 0 && (
                        <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
                          <span className="text-[10px] font-bold uppercase text-slate-500">Recent Feedback Logs</span>
                          {rec.mentorFeedback.slice(0, 3).map((item, idx) => (
                            <div key={idx} className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-600">
                              <strong className="text-slate-800">{item.date}:</strong> {item.notes}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 2. Skill Improvement Log */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                        2. Verified Skill Progression
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Skill (e.g. React)"
                          value={sk.skill}
                          onChange={(e) => setSkillForms({ ...skillForms, [rec.id]: { ...sk, skill: e.target.value } })}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <select
                          value={sk.beforeLevel}
                          onChange={(e) => setSkillForms({ ...skillForms, [rec.id]: { ...sk, beforeLevel: e.target.value } })}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="BEGINNER">From: BEGINNER</option>
                          <option value="INTERMEDIATE">From: INTERMEDIATE</option>
                          <option value="ADVANCED">From: ADVANCED</option>
                        </select>
                        <select
                          value={sk.afterLevel}
                          onChange={(e) => setSkillForms({ ...skillForms, [rec.id]: { ...sk, afterLevel: e.target.value } })}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="INTERMEDIATE">To: INTERMEDIATE</option>
                          <option value="ADVANCED">To: ADVANCED</option>
                          <option value="EXPERT">To: EXPERT</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={busy || !sk.skill.trim()}
                        onClick={() => runAction(rec.id, async () => {
                          const res = await api.post(`/ppo-conversion/${rec.id}/skill-improvement`, sk);
                          setSkillForms((prev) => ({ ...prev, [rec.id]: { ...sk, skill: '' } }));
                          return res.data.message;
                        })}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Record Skill Gain</span>
                      </button>

                      {rec.skillImprovement?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 border-t border-slate-200 pt-2.5">
                          {rec.skillImprovement.map((item, idx) => (
                            <span key={idx} className="rounded-md border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800">
                              {item.skill}: {item.before} → {item.after}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 3. Final Evaluation Verdict */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-indigo-600" />
                        3. Final Evaluation for PPO Eligibility
                      </h4>
                      <select
                        value={ev.verdict}
                        onChange={(e) => setEvalForms({ ...evalForms, [rec.id]: { ...ev, verdict: e.target.value } })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                      >
                        <option value="ELIGIBLE">ELIGIBLE for Pre-Placement Offer (PPO)</option>
                        <option value="NOT_ELIGIBLE">NOT ELIGIBLE</option>
                      </select>
                      <textarea
                        rows={2}
                        placeholder="Overall evaluation remarks..."
                        value={ev.overallRemarks}
                        onChange={(e) => setEvalForms({ ...evalForms, [rec.id]: { ...ev, overallRemarks: e.target.value } })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => runAction(rec.id, async () => {
                          const res = await api.post(`/ppo-conversion/${rec.id}/final-evaluation`, ev);
                          return res.data.message;
                        })}
                        className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {busy ? 'Saving…' : 'Submit Final Verdict'}
                      </button>
                    </div>

                    {/* 4. Issue Formal PPO Offer */}
                    <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                        <DollarSign className="w-4 h-4 text-amber-600" />
                        4. Issue Formal PPO Offer
                      </h4>
                      {rec.finalEvaluation?.verdict !== 'ELIGIBLE' && (
                        <p className="text-[11px] font-medium text-amber-800 bg-amber-100/70 rounded-lg px-2.5 py-1.5">
                          Submit an <strong>ELIGIBLE</strong> Final Verdict in Step 3 first to unlock PPO issuance.
                        </p>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Offered Job Title</label>
                          <input
                            type="text"
                            value={of.jobTitle}
                            onChange={(e) => setOfferForms({ ...offerForms, [rec.id]: { ...of, jobTitle: e.target.value } })}
                            placeholder="e.g. Software Engineer"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Annual CTC Package</label>
                          <input
                            type="text"
                            value={of.salaryPackage}
                            onChange={(e) => setOfferForms({ ...offerForms, [rec.id]: { ...of, salaryPackage: e.target.value } })}
                            placeholder="e.g. ₹14 LPA"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Joining Date</label>
                          <input
                            type="date"
                            value={of.joiningDate}
                            onChange={(e) => setOfferForms({ ...offerForms, [rec.id]: { ...of, joiningDate: e.target.value } })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Offer Letter URL (Optional)</label>
                          <input
                            type="url"
                            value={of.offerLetterUrl}
                            onChange={(e) => setOfferForms({ ...offerForms, [rec.id]: { ...of, offerLetterUrl: e.target.value } })}
                            placeholder="https://..."
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || rec.finalEvaluation?.verdict !== 'ELIGIBLE' || !of.jobTitle || !of.salaryPackage || !of.joiningDate}
                        onClick={() => runAction(rec.id, async () => {
                          const res = await api.post(`/ppo-conversion/${rec.id}/ppo-offer`, of);
                          return res.data.message;
                        })}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{rec.ppoDetails?.offered ? 'Update / Re-issue PPO Offer' : 'Extend Formal PPO Offer'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
