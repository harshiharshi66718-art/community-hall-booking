import React from 'react';
import { useLanguage } from '../context/LanguageContext';

const STATUS_CONFIG = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  Available: 'bg-teal-50 text-teal-700 border-teal-200',
  Maintenance: 'bg-amber-50 text-amber-700 border-amber-200',
  Unavailable: 'bg-rose-50 text-rose-700 border-rose-200'
};

export default function StatusBadge({ status }) {
  const { t } = useLanguage();
  const classes = STATUS_CONFIG[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${classes}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {t(`status.${status}`, status)}
    </span>
  );
}
