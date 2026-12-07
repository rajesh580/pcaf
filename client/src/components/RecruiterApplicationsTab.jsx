import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  GraduationCap,
  Users,
  Search,
  Sparkles,
  CheckCircle2,
  Clock,
  Calendar,
  MapPin,
  DollarSign,
  ChevronDown,
  ChevronUp,
  FileText,
  RefreshCw,
  Award,
  ExternalLink
} from 'lucide-react';

const STATUS_STYLES = {
  APPLIED: 'bg-blue-50 text-blue-700 border-blue-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  SHORTLISTED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ASSESSMENT: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  TECHNICAL_INTERVIEW: 'bg-purple-50 text-purple-700 border-purple-200',
  HR_INTERVIEW: 'bg-violet-50 text-violet-700 border-violet-200',
  INTERVIEW: 'bg-purple-50 text-purple-700 border-purple-200',
  SELECTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  JOINED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  COMPLETED: 'bg-teal-50 text-teal-800 border-teal-200',
  INTERNSHIP_STARTED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  INTERNSHIP_COMPLETED: 'bg-teal-50 text-teal-800 border-teal-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  WITHDRAWN: 'bg-slate-100 text-slate-600 border-slate-200',
};

const ALL_STAGE_FILTERS = [
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'ASSESSMENT',
  'TECHNICAL_INTERVIEW',
  'HR_INTERVIEW',
  'SELECTED',
  'JOINED',
  'COMPLETED',
  'INTERNSHIP_STARTED',
  'INTERNSHIP_COMPLETED',
  'REJECTED',
  'WITHDRAWN',
];

function getAllowedNextStatuses(status, isJob) {
  return {
    APPLIED: ['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED'],
    UNDER_REVIEW: ['SHORTLISTED', 'REJECTED'],
    SHORTLISTED: ['ASSESSMENT', 'TECHNICAL_INTERVIEW', 'HR_INTERVIEW', 'REJECTED'],
    ASSESSMENT: ['TECHNICAL_INTERVIEW', 'HR_INTERVIEW', 'SELECTED', 'REJECTED'],
    TECHNICAL_INTERVIEW: ['HR_INTERVIEW', 'SELECTED', 'REJECTED'],
    HR_INTERVIEW: ['SELECTED', 'REJECTED'],
    INTERVIEW: ['HR_INTERVIEW', 'SELECTED', 'REJECTED'],
    SELECTED: isJob ? ['JOINED'] : ['INTERNSHIP_STARTED'],
    JOINED: ['COMPLETED'],
    INTERNSHIP_STARTED: ['INTERNSHIP_COMPLETED'],
  }[status] || [];
}

/**
 * Enhanced Recruiter Applications view showing every Job & Internship opening
 * and its applicants grouped cleanly on the same page.
 */
export default function RecruiterApplicationsTab({
  applications,
  openings,
  applicationsError,
  busyApplication,
  expandedApplication,
  setExpandedApplication,
  resumePreview,
  setResumePreview,
  loadCandidateResume,
  updateApplication,
  onRefresh,
  loading,
  interviewForm,
  setInterviewForm,
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('NEWEST');
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [showScheduleBar, setShowScheduleBar] = useState(false);

  const summary = useMemo(() => {
    const pending = applications.filter((a) => ['APPLIED', 'UNDER_REVIEW'].includes(a.status)).length;
    const interviewing = applications.filter((a) => ['SHORTLISTED', 'ASSESSMENT', 'TECHNICAL_INTERVIEW', 'HR_INTERVIEW', 'INTERVIEW'].includes(a.status)).length;
    const selected = applications.filter((a) => ['SELECTED', 'JOINED', 'COMPLETED', 'INTERNSHIP_STARTED', 'INTERNSHIP_COMPLETED'].includes(a.status)).length;
    return {
      openings: openings.length,
      total: applications.length,
      pending,
      interviewing,
      selected,
    };
  }, [applications, openings]);

  const groupedOpportunities = useMemo(() => {
    const groupMap = new Map();

    // Seed groups with all company openings so every job/internship appears on the page
    openings.forEach((opp) => {
      groupMap.set(opp.id, {
        id: opp.id,
        title: opp.title,
        type: opp.type,
        status: opp.status,
        location: opp.location || '',
        workMode: opp.workMode || '',
        compensation: opp.type === 'JOB' ? opp.salaryPackage : opp.stipend,
        deadline: opp.deadline,
        applications: [],
      });
    });

    applications.forEach((app) => {
      const oppId = app.opportunityId || app.jobId || app.internshipId;
      if (!groupMap.has(oppId)) {
        groupMap.set(oppId, {
          id: oppId,
          title: app.jobTitle || app.internshipTitle,
          type: app.opportunityType || 'JOB',
          status: app.opportunityStatus || 'ACTIVE',
          location: app.location || '',
          workMode: app.workMode || '',
          compensation: app.opportunityType === 'JOB' ? app.salaryPackage : app.stipend,
          deadline: app.opportunityDeadline,
          applications: [],
        });
      }
      groupMap.get(oppId).applications.push(app);
    });

    const term = search.trim().toLowerCase();
    const result = [];

    groupMap.forEach((group) => {
      if (typeFilter !== 'ALL' && group.type !== typeFilter) return;

      const filteredApps = group.applications
        .filter((app) => {
          if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
          if (!term) return true;
          const haystack = [
            group.title,
            app.studentName,
            app.studentEmail,
            app.studentUsn,
            app.studentCollege,
            app.studentDepartment,
            ...(app.studentSkills || []).map((s) => s.name),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return haystack.includes(term);
        })
        .sort((a, b) => {
          if (sortBy === 'MATCH') return (b.matchScore || 0) - (a.matchScore || 0);
          return new Date(b.appliedAt || b.createdAt || 0) - new Date(a.appliedAt || a.createdAt || 0);
        });

      const titleMatches = !term || group.title.toLowerCase().includes(term);
      if (statusFilter !== 'ALL' && filteredApps.length === 0) return;
      if (term && !titleMatches && filteredApps.length === 0) return;

      const stageCounts = group.applications.reduce((acc, app) => {
        acc[app.status] = (acc[app.status] || 0) + 1;
        return acc;
      }, {});

      result.push({
        ...group,
        allApplicantCount: group.applications.length,
        stageCounts,
        filteredApps,
      });
    });

    // Sort: openings with applications first, then active openings
    return result.sort((a, b) => {
      if (b.filteredApps.length !== a.filteredApps.length) return b.filteredApps.length - a.filteredApps.length;
      if (a.status === 'ACTIVE' && b.status !== 'ACTIVE') return -1;
      if (a.status !== 'ACTIVE' && b.status === 'ACTIVE') return 1;
      return a.title.localeCompare(b.title);
    });
  }, [openings, applications, typeFilter, statusFilter, search, sortBy]);

  const toggleGroup = (id) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAllGroups = (collapse) => {
    const next = {};
    groupedOpportunities.forEach((g) => {
      next[g.id] = collapse;
    });
    setCollapsedGroups(next);
  };

  return (
    <section className="space-y-5">
      {/* Header & KPI Overview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">All Job & Internship Applications</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              View and manage candidates grouped by each opening on one page — review resumes, scores, and update selection stages.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowScheduleBar((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                showScheduleBar
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{showScheduleBar ? 'Hide Interview Setup' : 'Quick Interview Setup'}</span>
            </button>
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
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Openings', value: summary.openings, tone: 'bg-slate-50 text-slate-800 border-slate-200' },
            { label: 'Total Applicants', value: summary.total, tone: 'bg-blue-50 text-blue-800 border-blue-200' },
            { label: 'Pending Review', value: summary.pending, tone: 'bg-amber-50 text-amber-800 border-amber-200' },
            { label: 'In Pipeline / Interviews', value: summary.interviewing, tone: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
            { label: 'Selected / Joined', value: summary.selected, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
          ].map((kpi) => (
            <div key={kpi.label} className={`rounded-xl border px-3.5 py-2.5 ${kpi.tone}`}>
              <span className="block text-[10px] font-bold uppercase tracking-wider opacity-80">{kpi.label}</span>
              <strong className="mt-0.5 block text-xl font-bold">{kpi.value}</strong>
            </div>
          ))}
        </div>

        {/* Optional Quick Inline Interview Setup */}
        {showScheduleBar && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
            <p className="text-xs font-semibold text-blue-900">
              Interview / Assessment Round Defaults (automatically attached when moving any candidate to Assessment, Technical Interview, or HR Interview):
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Round Name</label>
                <input
                  type="text"
                  value={interviewForm.roundName}
                  onChange={(e) => setInterviewForm({ ...interviewForm, roundName: e.target.value })}
                  placeholder="e.g. Technical Interview Round 1"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  value={interviewForm.scheduledTime}
                  onChange={(e) => setInterviewForm({ ...interviewForm, scheduledTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Meeting / Test Link</label>
                <input
                  type="url"
                  value={interviewForm.meetingUrl}
                  onChange={(e) => setInterviewForm({ ...interviewForm, meetingUrl: e.target.value })}
                  placeholder="https://meet.google.com/..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* Filter, Search & Sort Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_auto_auto_auto_auto] gap-2.5 pt-1">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search candidate, USN, skill, college, or job title…"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by opportunity type"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Types (Jobs & Internships)</option>
            <option value="JOB">Full-Time Jobs Only</option>
            <option value="INTERNSHIP">Internships Only</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by application status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Stages</option>
            {ALL_STAGE_FILTERS.map((st) => (
              <option key={st} value={st}>{st.replaceAll('_', ' ')}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort candidates"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="NEWEST">Sort: Latest Applied</option>
            <option value="MATCH">Sort: Highest Match %</option>
          </select>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => toggleAllGroups(false)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={() => toggleAllGroups(true)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              Collapse All
            </button>
          </div>
        </div>
      </div>

      {applicationsError && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {applicationsError}
        </div>
      )}

      {/* Per-Job / Per-Internship Sections on Same Page */}
      {groupedOpportunities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No matching openings or applications</h3>
          <p className="text-xs text-slate-500">
            {applications.length === 0 && openings.length === 0
              ? 'Publish a job or internship to start receiving candidate applications.'
              : 'Try adjusting your search query or stage/type filters.'}
          </p>
          {(search || typeFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => { setSearch(''); setTypeFilter('ALL'); setStatusFilter('ALL'); }}
              className="mt-2 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {groupedOpportunities.map((group) => {
            const isJob = group.type === 'JOB';
            const isCollapsed = Boolean(collapsedGroups[group.id]);
            return (
              <article
                key={group.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                {/* Opening Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/90 px-5 py-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isJob
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-purple-200 bg-purple-50 text-purple-700'
                        }`}
                      >
                        {isJob ? <Briefcase className="w-3 h-3" /> : <GraduationCap className="w-3 h-3" />}
                        {isJob ? 'Full-Time Job' : 'Internship'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          group.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : group.status === 'PAUSED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {group.status}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">{group.title}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {group.compensation && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <DollarSign className="w-3.5 h-3.5" />
                          {group.compensation}
                        </span>
                      )}
                      {(group.location || group.workMode) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {[group.location, group.workMode].filter(Boolean).join(' · ')}
                        </span>
                      )}
                      {group.deadline && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          Due {new Date(group.deadline).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Stage breakdown chips */}
                    <div className="hidden md:flex flex-wrap items-center gap-1.5">
                      {Object.entries(group.stageCounts).map(([st, cnt]) => (
                        <span
                          key={st}
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLES[st] || 'bg-slate-100 text-slate-700 border-slate-200'}`}
                        >
                          {cnt} {st.replaceAll('_', ' ')}
                        </span>
                      ))}
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">
                      <Users className="w-3.5 h-3.5" />
                      <span>
                        {group.filteredApps.length}
                        {group.filteredApps.length !== group.allApplicantCount ? ` / ${group.allApplicantCount}` : ''} Applicant{group.allApplicantCount === 1 ? '' : 's'}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={!isCollapsed}
                      className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                      title={isCollapsed ? 'Expand applications' : 'Collapse applications'}
                    >
                      {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Candidate Applications Table for this Opening */}
                {!isCollapsed && (
                  group.filteredApps.length === 0 ? (
                    <div className="px-5 py-6 text-center text-xs text-slate-500">
                      No candidates {statusFilter !== 'ALL' || search ? 'match the current filters for this opening.' : 'have applied to this opening yet.'}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100">
                          <tr>
                            <th className="px-5 py-3">Candidate</th>
                            <th className="px-4 py-3">Academics</th>
                            <th className="px-4 py-3">Match</th>
                            <th className="px-4 py-3">Resume & Applied</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Next Stage</th>
                            <th className="px-5 py-3 text-right">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {group.filteredApps.map((application) => {
                            const allowed = getAllowedNextStatuses(application.status, isJob);
                            const expanded = expandedApplication === application.id;
                            const hasResume = resumePreview.applicationId === application.id && resumePreview.url;
                            const isPreviewableResume = resumePreview.mimeType === 'application/pdf' || resumePreview.mimeType === 'text/html';
                            const timeline = Array.isArray(application.statusTimeline) ? application.statusTimeline : [];

                            return (
                              <React.Fragment key={application.id}>
                                <tr className={`transition ${expanded ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'}`}>
                                  <td className="px-5 py-3.5">
                                    <p className="font-bold text-slate-900 text-sm">{application.studentName}</p>
                                    <p className="text-[11px] text-slate-500">{application.studentEmail}</p>
                                    {application.studentUsn && (
                                      <span className="inline-block mt-0.5 text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                        {application.studentUsn}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-600">
                                    <p className="font-semibold text-slate-800">{application.studentDepartment || 'N/A'}</p>
                                    <p className="text-[11px] text-slate-500">
                                      CGPA {application.studentCgpa ?? 'N/A'}
                                      {application.studentGraduationYear ? ` · Batch ${application.studentGraduationYear}` : ''}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <div className="flex items-center gap-2">
                                      <span className="inline-flex items-center gap-1 font-bold text-blue-700 text-sm">
                                        <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                                        {application.matchScore}%
                                      </span>
                                    </div>
                                    <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                                      <div
                                        className="h-full rounded-full bg-blue-600"
                                        style={{ width: `${Math.min(100, Math.max(0, application.matchScore || 0))}%` }}
                                      />
                                    </div>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                      <FileText className="w-3 h-3" />
                                      {application.submittedResumeType === 'GENERATED'
                                        ? 'Generated'
                                        : application.submittedResumeType === 'UPLOADED'
                                          ? 'Uploaded'
                                          : 'Profile'}
                                    </span>
                                    <p className="mt-1 text-[11px] text-slate-400">
                                      {application.appliedAt ? new Date(application.appliedAt).toLocaleDateString() : ''}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLES[application.status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                                      {application.status.replaceAll('_', ' ')}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    {allowed.length ? (
                                      <select
                                        disabled={busyApplication === application.id}
                                        value=""
                                        onChange={(event) => updateApplication(application, event.target.value)}
                                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                                      >
                                        <option value="">Move stage…</option>
                                        {allowed.map((status) => (
                                          <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                                        ))}
                                      </select>
                                    ) : (
                                      <span className="text-[11px] text-slate-400">Final stage</span>
                                    )}
                                  </td>
                                  <td className="px-5 py-3.5 text-right">
                                    <button
                                      type="button"
                                      aria-expanded={expanded}
                                      onClick={() => {
                                        setExpandedApplication(expanded ? '' : application.id);
                                        if (!expanded && resumePreview.applicationId !== application.id) {
                                          setResumePreview({ applicationId: '', url: '', mimeType: '', loading: false, error: '' });
                                        }
                                      }}
                                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                        expanded
                                          ? 'bg-slate-900 text-white'
                                          : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                                      }`}
                                    >
                                      {expanded ? 'Hide Profile' : 'Profile & Resume'}
                                    </button>
                                  </td>
                                </tr>

                                {expanded && (
                                  <tr>
                                    <td colSpan={7} className="bg-slate-50 px-5 py-5 border-t border-slate-200">
                                      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
                                        <section className="space-y-4">
                                          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                              <div>
                                                <h4 className="font-bold text-slate-900 text-sm">{application.studentName}</h4>
                                                <p className="text-xs text-slate-500">
                                                  {[application.studentCollege, application.studentDepartment].filter(Boolean).join(' · ') || 'College details not provided'}
                                                </p>
                                              </div>
                                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                                <Award className="w-3 h-3" />
                                                CGPA {application.studentCgpa ?? 'N/A'}
                                              </span>
                                            </div>
                                            <p className="text-[11px] font-semibold text-amber-700">
                                              Submitted resume: {application.submittedResumeType === 'GENERATED' ? 'Generated profile resume' : application.submittedResumeType === 'UPLOADED' ? 'Uploaded resume' : 'Profile resume'}
                                            </p>
                                          </div>

                                          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                                            <div>
                                              <h5 className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Skills</h5>
                                              <div className="flex flex-wrap gap-1.5">
                                                {application.studentSkills?.length ? (
                                                  application.studentSkills.map((skill) => (
                                                    <span key={skill.name} className="rounded-md border border-blue-100 bg-blue-50/50 px-2.5 py-1 text-xs text-slate-700 font-medium">
                                                      {skill.name} <span className="text-slate-400">({skill.level?.toLowerCase()})</span>
                                                    </span>
                                                  ))
                                                ) : (
                                                  <span className="text-xs text-slate-400">No skills listed</span>
                                                )}
                                              </div>
                                            </div>

                                            <div className="grid gap-3 sm:grid-cols-2 border-t border-slate-100 pt-3">
                                              <div>
                                                <h5 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Certifications</h5>
                                                <p className="text-xs text-slate-700">
                                                  {application.studentCertifications?.length
                                                    ? application.studentCertifications.map((item) => item.name).join(', ')
                                                    : 'None listed'}
                                                </p>
                                              </div>
                                              <div>
                                                <h5 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Projects</h5>
                                                <p className="text-xs text-slate-700">
                                                  {application.studentProjects?.length ? application.studentProjects.join(', ') : 'None listed'}
                                                </p>
                                              </div>
                                            </div>
                                          </div>

                                          {application.selectionRoundDetails?.roundName && (
                                            <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-4 space-y-1 text-xs">
                                              <p className="font-bold text-purple-900">Scheduled Round: {application.selectionRoundDetails.roundName}</p>
                                              {application.selectionRoundDetails.scheduledAt && (
                                                <p className="text-purple-800">Time: {new Date(application.selectionRoundDetails.scheduledAt).toLocaleString()}</p>
                                              )}
                                              {application.selectionRoundDetails.platformUrl && (
                                                <a
                                                  href={application.selectionRoundDetails.platformUrl}
                                                  target="_blank"
                                                  rel="noreferrer"
                                                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline pt-1"
                                                >
                                                  <span>Open Meeting Link</span>
                                                  <ExternalLink className="w-3 h-3" />
                                                </a>
                                              )}
                                            </div>
                                          )}

                                          {timeline.length > 0 && (
                                            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                                              <h5 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Status History</h5>
                                              <div className="space-y-1.5">
                                                {timeline.map((step, idx) => (
                                                  <div key={idx} className="flex items-center justify-between text-[11px]">
                                                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                                      {step.status.replaceAll('_', ' ')}
                                                    </span>
                                                    <span className="text-slate-400">
                                                      {step.timestamp ? new Date(step.timestamp).toLocaleDateString() : ''}
                                                    </span>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          )}

                                          <button
                                            type="button"
                                            onClick={() => loadCandidateResume(application)}
                                            disabled={resumePreview.loading && resumePreview.applicationId === application.id}
                                            className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition"
                                          >
                                            {resumePreview.loading && resumePreview.applicationId === application.id
                                              ? 'Loading submitted resume…'
                                              : hasResume
                                                ? 'Hide Submitted Resume Preview'
                                                : 'View Submitted Resume'}
                                          </button>

                                          {resumePreview.applicationId === application.id && resumePreview.error && (
                                            <p role="alert" className="text-xs font-semibold text-rose-700">
                                              {resumePreview.error}
                                            </p>
                                          )}
                                        </section>

                                        <section>
                                          {hasResume ? (
                                            isPreviewableResume ? (
                                              <iframe
                                                title={`${application.studentName} submitted resume`}
                                                src={resumePreview.url}
                                                sandbox={resumePreview.mimeType === 'text/html' ? '' : undefined}
                                                className="h-[620px] w-full rounded-xl border border-slate-200 bg-white shadow-sm"
                                              />
                                            ) : (
                                              <div className="flex h-full min-h-48 flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-6 text-center">
                                                <p className="text-sm font-semibold text-slate-700">
                                                  This uploaded resume ({resumePreview.mimeType}) cannot be previewed inline.
                                                </p>
                                                <a
                                                  href={resumePreview.url}
                                                  download="candidate-resume"
                                                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                                                >
                                                  Download Resume
                                                </a>
                                              </div>
                                            )
                                          ) : (
                                            <div className="flex h-full min-h-48 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                                              Click "View Submitted Resume" to preview the exact resume the student sent for this {isJob ? 'job' : 'internship'}.
                                            </div>
                                          )}
                                        </section>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
