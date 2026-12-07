import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { authService } from '../services/authService';
import { ApplicationStatusBadges, AppliedStatusAction } from '../components/ApplicationStatusPills';
import {
  Search as SearchIcon,
  GraduationCap,
  Building2,
  School,
  Briefcase,
  Sparkles,
  Award,
  CheckCircle2,
  UserCheck,
  ArrowRight,
  AlertCircle,
  ExternalLink
} from 'lucide-react';

export default function Search() {
  const [activeTab, setActiveTab] = useState('student'); // 'student' | 'company' | 'college'
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const currentUser = authService.getCurrentUser();
  const isStudent = currentUser?.role === 'STUDENT';
  const isCompany = ['COMPANY_ADMIN', 'COMPANY_RECRUITER'].includes(currentUser?.role);

  // Filters for company talent search
  const [talentFilters, setTalentFilters] = useState({
    minCgpa: '',
    department: '',
    skill: '',
    graduationYear: ''
  });

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setResults(null);
    setErrorMsg('');
    try {
      if (activeTab === 'student') {
        const res = await api.get(`/search/student-search?query=${encodeURIComponent(query)}`);
        setResults(res.data.results);
      } else if (activeTab === 'company') {
        const params = new URLSearchParams();
        if (query) params.append('search', query);
        if (talentFilters.minCgpa) params.append('minCgpa', talentFilters.minCgpa);
        if (talentFilters.department) params.append('department', talentFilters.department);
        if (talentFilters.skill) params.append('skill', talentFilters.skill);
        if (talentFilters.graduationYear) params.append('graduationYear', talentFilters.graduationYear);
        const res = await api.get(`/search/company-search?${params.toString()}`);
        setResults(res.data.candidates);
      } else if (activeTab === 'college') {
        const res = await api.get(`/search/college-search?query=${encodeURIComponent(query)}`);
        setResults(res.data.results);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const hasStudentResults =
    results &&
    activeTab === 'student' &&
    ((results.jobs?.length || 0) > 0 ||
      (results.internships?.length || 0) > 0 ||
      (results.companies?.length || 0) > 0 ||
      (results.skillPrograms?.length || 0) > 0);

  const hasCollegeResults =
    results &&
    activeTab === 'college' &&
    ((results.placementRecords?.length || 0) > 0 ||
      (results.opportunities?.length || 0) > 0 ||
      (results.companies?.length || 0) > 0 ||
      (results.students?.length || 0) > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-display text-slate-900 dark:text-white flex items-center gap-2">
            <SearchIcon className="w-6 h-6 text-blue-600" />
            Unified Portal Search & Intelligence Directory
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Cross-portal search across internships, jobs, candidates, partner companies, and placement drives
          </p>
        </div>
      </div>

      {/* Styled Tabs */}
      <div className="bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm inline-flex flex-wrap gap-1">
        {[
          { id: 'student', label: 'Opportunities & Courses', icon: GraduationCap },
          { id: 'company', label: 'Candidate Talent Directory', icon: UserCheck },
          { id: 'college', label: 'Placement & Corporate Index', icon: School },
        ].map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setActiveTab(tab.id); setResults(null); setErrorMsg(''); }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <IconComp className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Search Input Box */}
      <form onSubmit={handleSearch} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <SearchIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                activeTab === 'student'
                  ? "Search by company name, job role, internship, or skill..."
                  : activeTab === 'company'
                  ? "Search candidates by name, USN, or keyword..."
                  : "Search by company, student USN, or placement records..."
              }
              className="pl-10 pr-4 py-3 w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl text-xs font-semibold transition shadow-md shadow-blue-600/20 disabled:opacity-50 shrink-0"
          >
            <SearchIcon className="w-4 h-4" />
            <span>{loading ? 'Searching...' : 'Search Directory'}</span>
          </button>
        </div>

        {/* Talent Filters */}
        {activeTab === 'company' && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Min CGPA</label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 7.5"
                value={talentFilters.minCgpa}
                onChange={(e) => setTalentFilters({ ...talentFilters, minCgpa: e.target.value })}
                className="w-full mt-1.5 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Department</label>
              <select
                value={talentFilters.department}
                onChange={(e) => setTalentFilters({ ...talentFilters, department: e.target.value })}
                className="w-full mt-1.5 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200"
              >
                <option value="">All Departments</option>
                <option value="CSE">CSE</option>
                <option value="ISE">ISE</option>
                <option value="AIML">AIML</option>
                <option value="ECE">ECE</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Skill</label>
              <input
                type="text"
                placeholder="e.g. Python, React"
                value={talentFilters.skill}
                onChange={(e) => setTalentFilters({ ...talentFilters, skill: e.target.value })}
                className="w-full mt-1.5 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Graduation Year</label>
              <input
                type="number"
                placeholder="e.g. 2027"
                value={talentFilters.graduationYear}
                onChange={(e) => setTalentFilters({ ...talentFilters, graduationYear: e.target.value })}
                className="w-full mt-1.5 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
          </div>
        )}
      </form>

      {errorMsg && (
        <div role="alert" className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Results View */}
      {results && (
        <div className="space-y-6">
          {activeTab === 'student' && (
            <div className="space-y-6">
              {!hasStudentResults && (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching jobs, internships, partner companies, or training programs found. Try another keyword or leave blank to browse all.
                </div>
              )}

              {results.jobs && results.jobs.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-blue-600" />
                    Matching Jobs ({results.jobs.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {results.jobs.map((j) => (
                      <div key={j.id} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <h4 className="font-bold text-slate-900 dark:text-white font-display">{j.title}</h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{j.company} • {j.location}</p>
                            </div>
                            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0">
                              {j.package}
                            </span>
                          </div>
                          {isStudent && j.myApplicationStatus && (
                            <div className="mt-2.5">
                              <ApplicationStatusBadges status={j.myApplicationStatus} />
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {j.skills?.map((s) => (
                              <span key={s} className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-md">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                        {(isStudent || isCompany) && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                            {isStudent && j.myApplicationStatus ? (
                              <AppliedStatusAction status={j.myApplicationStatus} compact />
                            ) : (
                              <Link
                                to={isStudent ? `/student/jobs/${j.id}/apply` : '/company/recruitment'}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                              >
                                <span>{isStudent ? 'View & Apply' : 'Open Recruitment Hub'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.internships && results.internships.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-purple-600" />
                    Matching Internships ({results.internships.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {results.internships.map((i) => (
                      <div key={i.id} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <h4 className="font-bold text-slate-900 dark:text-white font-display">{i.title}</h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{i.company} • Mode: {i.mode}</p>
                            </div>
                            <span className="text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 px-2.5 py-1 rounded-lg border border-purple-200 dark:border-purple-800 shrink-0">
                              {i.stipend}
                            </span>
                          </div>
                          {isStudent && i.myApplicationStatus && (
                            <div className="mt-2.5">
                              <ApplicationStatusBadges status={i.myApplicationStatus} />
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {i.skills?.map((s) => (
                              <span key={s} className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-md">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                        {(isStudent || isCompany) && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                            {isStudent && i.myApplicationStatus ? (
                              <AppliedStatusAction status={i.myApplicationStatus} compact />
                            ) : (
                              <Link
                                to={isStudent ? `/student/internships/${i.id}/apply` : '/company/recruitment'}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-600 hover:text-purple-700"
                              >
                                <span>{isStudent ? 'View & Apply' : 'Open Recruitment Hub'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.skillPrograms && results.skillPrograms.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Matching Training Programs ({results.skillPrograms.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {results.skillPrograms.map((p) => (
                      <div key={p.id} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <h4 className="font-bold text-slate-900 dark:text-white font-display">{p.title}</h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{p.provider} • {p.domain}</p>
                            </div>
                            <span className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800 shrink-0">
                              {p.durationWeeks} weeks
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {p.skills?.map((s) => (
                              <span key={s} className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-md">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                        {isStudent && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                            <Link
                              to="/student/training"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                            >
                              <span>Explore Training Catalog</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.companies && results.companies.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-600" />
                    Partner Companies ({results.companies.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {results.companies.map((c) => (
                      <div key={c.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{c.name}</h4>
                          {c.isVerified && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" title="Verified Partner" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Active openings: <strong className="text-slate-800 dark:text-slate-200">{c.openRolesCount}</strong>
                        </p>
                        {c.website && (
                          <a
                            href={c.website.startsWith('http') ? c.website : `https://${c.website}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                          >
                            <span>Company Website</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'company' && Array.isArray(results) && (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Matching Candidates ({results.length})
              </h3>
              {results.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching candidates found for these criteria. Try broadening your CGPA or clearing a filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.map((cand) => (
                    <div key={cand.id} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h4 className="font-bold text-slate-900 dark:text-white font-display">{cand.name}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{cand.usn} • {cand.college}</p>
                        </div>
                        <span className="text-xs font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800 shrink-0">
                          CGPA {cand.cgpa}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                        Dept: {cand.department} | Batch: {cand.graduationYear}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {cand.skills?.map((s) => (
                          <span key={s} className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-md">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'college' && (
            <div className="space-y-6">
              {!hasCollegeResults && (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  No placement records, students, opportunities, or partner companies matched your query.
                </div>
              )}

              {results.placementRecords && results.placementRecords.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-600" />
                    Placement Records ({results.placementRecords.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {results.placementRecords.map((rec) => (
                      <div key={rec.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3">
                        <div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{rec.studentName} ({rec.usn})</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{rec.role} at {rec.company}</p>
                        </div>
                        <span className="text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0">
                          {rec.status.replaceAll('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.opportunities && results.opportunities.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-blue-600" />
                    Corporate Opportunities ({results.opportunities.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {results.opportunities.map((opp) => (
                      <div key={opp.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1.5">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{opp.title}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {opp.company} • {opp.type} • {opp.location} ({opp.applicationsCount} applicants)
                          </p>
                          {isStudent && opp.myApplicationStatus && (
                            <ApplicationStatusBadges status={opp.myApplicationStatus} />
                          )}
                        </div>
                        {isStudent ? (
                          opp.myApplicationStatus ? (
                            <AppliedStatusAction status={opp.myApplicationStatus} compact />
                          ) : (
                            <Link
                              to={opp.type === 'JOB' ? `/student/jobs/${opp.id}/apply` : `/student/internships/${opp.id}/apply`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline shrink-0"
                            >
                              <span>Apply</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          )
                        ) : (
                          <span className="text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg shrink-0">
                            {opp.packageOrStipend}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.companies && results.companies.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-indigo-600" />
                    Registered Partner Companies ({results.companies.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {results.companies.map((c) => (
                      <div key={c.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{c.name}</h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {c.verificationStatus}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.students && results.students.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <School className="w-4 h-4 text-purple-600" />
                    Enrolled Students ({results.students.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {results.students.map((st) => (
                      <div key={st.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">{st.name}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{st.usn} • {st.department} ({st.graduationYear})</p>
                        <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">CGPA: {st.cgpa}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
