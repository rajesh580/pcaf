import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { skillMatchService } from '../../services/skillMatchService';
import { studentService } from '../../services/studentService';
import { internshipService } from '../../services/internshipService';
import { ApplicationStatusBadges, AppliedStatusAction } from '../../components/ApplicationStatusPills';

export default function Recommendations() {
  const [recommendations, setRecommendations] = useState([]);
  const [appliedMap, setAppliedMap] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      studentService.getProfile(),
      internshipService.getMyApplications().catch(() => ({ applications: [] }))
    ]).then(([profileRes, appsRes]) => {
      const map = {};
      (appsRes.applications || []).forEach((app) => {
        const oppId = app.opportunityId || app.internshipId;
        if (oppId) map[oppId] = app.status;
      });
      setAppliedMap(map);

      if (profileRes.student) {
        return skillMatchService.getRecommendedOpportunities(profileRes.student)
          .then((rec) => setRecommendations(rec.recommendations || []));
      }
      return null;
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center text-slate-500">Generating personalized AI recommendations...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Personalized Opportunity Recommendations</h1>
        <p className="text-sm text-slate-500">Ranked by the AI Skill Matching Engine based on your verified skills and academic record</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {recommendations.map((item) => {
          const opp = item.opportunity;
          const applyPath = opp.type === 'JOB'
            ? `/student/jobs/${opp.id}/apply`
            : `/student/internships/${opp.id}/apply`;
          return (
            <div key={opp.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-semibold text-blue-600 uppercase">{opp.companyName}</span>
                  <h3 className="text-lg font-bold text-slate-900">{opp.title}</h3>
                </div>
                <div className="text-right">
                  <span className="text-xs uppercase font-bold text-slate-400 block">Match Score</span>
                  <span className="text-lg font-bold text-emerald-600">{item.matchScore}%</span>
                </div>
              </div>

              {(appliedMap[opp.id] || opp.myApplicationStatus) && (
                <ApplicationStatusBadges status={appliedMap[opp.id] || opp.myApplicationStatus} />
              )}

              <div className="bg-slate-50 p-3 rounded-lg text-xs space-y-1">
                <div><strong>Eligibility:</strong> {item.isEligible ? '✓ Fully Eligible' : '⚠ Academic Prerequisite Mismatch'}</div>
                <div><strong>Strong Skills:</strong> {(item.strongSkills || []).map((s) => s.name).join(', ') || 'Aligned'}</div>
                {item.skillGaps?.length > 0 && (
                  <div className="text-amber-700"><strong>Skill Gaps:</strong> {item.skillGaps.map((g) => g.name).join(', ')}</div>
                )}
              </div>

              <div className="pt-2 flex justify-between items-center">
                <span className="text-xs text-slate-500">{opp.type === 'INTERNSHIP' ? (opp.duration || 'Internship') : (opp.employmentType || 'Full-time')} • {opp.stipend || opp.salaryPackage || 'Compensation not listed'}</span>
                {(appliedMap[opp.id] || opp.myApplicationStatus) ? (
                  <AppliedStatusAction status={appliedMap[opp.id] || opp.myApplicationStatus} compact />
                ) : (
                  <Link
                    to={applyPath}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition"
                  >
                    Apply
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
