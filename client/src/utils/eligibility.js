/**
 * Computes client-side eligibility reasons so students immediately see which
 * academic requirement failed (with exact values) before submitting an application.
 */
export function getOpportunityEligibilityIssues(student, opportunity) {
  if (!student || !opportunity) return [];

  const issues = [];
  const studentCgpa = Number(student.cgpa ?? student.academicProfile?.cgpa ?? 0);
  const minCgpa = Number(opportunity.minimumCgpa ?? opportunity.minCgpa ?? 0);
  if (Number.isFinite(minCgpa) && studentCgpa < minCgpa) {
    issues.push(`CGPA ${studentCgpa} is below minimum required ${minCgpa}`);
  }

  const studentBacklogs = Number.parseInt(student.backlogs ?? student.academicProfile?.backlogs ?? 0, 10) || 0;
  const maxBacklogs = Number.parseInt(opportunity.maximumBacklogs ?? opportunity.maxBacklogs ?? 0, 10) || 0;
  if (studentBacklogs > maxBacklogs) {
    issues.push(`Active backlogs (${studentBacklogs}) exceed max allowed (${maxBacklogs})`);
  }

  const studentGradYear = Number.parseInt(student.graduationYear ?? 0, 10) || 0;
  const oppGradYear = Number.parseInt(opportunity.graduationYear ?? 0, 10) || 0;
  if (oppGradYear && studentGradYear !== oppGradYear) {
    issues.push(`Graduation batch ${studentGradYear || 'Not set'} does not match required batch ${oppGradYear}`);
  }

  const eligibleDepts = (opportunity.requiredDepartments || opportunity.eligibleDeptCodes || opportunity.departments || [])
    .map((d) => String(d).trim().toUpperCase())
    .filter(Boolean);
  const studentDeptCode = String(student.academicProfile?.branch || '').trim().toUpperCase();
  if (eligibleDepts.length > 0 && !eligibleDepts.includes(studentDeptCode)) {
    issues.push(`Department "${studentDeptCode || 'Not set'}" is not in eligible departments (${eligibleDepts.join(', ')})`);
  }

  return issues;
}
