import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Award } from 'lucide-react';

const POSITIVE_SELECTION_STATUSES = [
  'SELECTED',
  'JOINED',
  'COMPLETED',
  'INTERNSHIP_STARTED',
  'INTERNSHIP_COMPLETED',
];

export const formatApplicationStage = (status = '') =>
  String(status)
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');

export const isPositiveSelectionStatus = (status) =>
  POSITIVE_SELECTION_STATUSES.includes(status);

export function ApplicationStatusBadges({ status }) {
  if (!status) return null;

  const isSelected = isPositiveSelectionStatus(status);
  const isClosed = status === 'REJECTED' || status === 'WITHDRAWN';
  const stageLabel = formatApplicationStage(status);

  const stageStyle = isSelected
    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
    : isClosed
      ? 'bg-slate-600 text-white border-slate-600'
      : 'bg-amber-500 text-white border-amber-500 shadow-sm';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1 rounded-lg border border-blue-600 bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Applied</span>
      </span>
      {status !== 'APPLIED' && (
        <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${stageStyle}`}>
          {isSelected && <Award className="w-3.5 h-3.5 shrink-0" />}
          <span>{stageLabel}</span>
        </span>
      )}
    </div>
  );
}

export function AppliedStatusAction({ status, compact = false }) {
  if (!status) return null;

  const isSelected = isPositiveSelectionStatus(status);
  const isClosed = status === 'REJECTED' || status === 'WITHDRAWN';
  const stageLabel = formatApplicationStage(status);

  const toneClass = isSelected
    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-sm'
    : isClosed
      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700'
      : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:hover:bg-blue-900/70 dark:text-blue-200 dark:border-blue-700';

  return (
    <Link
      to="/student/applications"
      className={`inline-flex items-center gap-1.5 rounded-xl border font-bold transition ${
        compact ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2 text-xs'
      } ${toneClass}`}
    >
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      <span>
        {status === 'APPLIED' ? 'Applied' : `Applied · ${stageLabel}`}
      </span>
      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
    </Link>
  );
}
