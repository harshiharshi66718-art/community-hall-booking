import React, { useEffect, useState } from 'react';
import { Download, Printer, Filter, BarChart3 } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import StatCard from '../../components/StatCard';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/currency';

export default function ReportsPage() {
  const { addToast } = useToast();
  const [halls, setHalls] = useState([]);
  const [filters, setFilters] = useState({
    fromDate: '',
    toDate: '',
    status: 'All',
    hallId: 'All'
  });
  const [report, setReport] = useState({ summary: null, records: [] });
  const [loading, setLoading] = useState(true);

  const loadReport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.fromDate) params.set('fromDate', filters.fromDate);
      if (filters.toDate) params.set('toDate', filters.toDate);
      if (filters.status !== 'All') params.set('status', filters.status);
      if (filters.hallId !== 'All') params.set('hallId', filters.hallId);

      const res = await apiRequest(`/bookings/reports?${params.toString()}`);
      setReport(res);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiRequest('/halls').then((res) => setHalls(res.halls || []));
  }, []);

  useEffect(() => {
    loadReport();
  }, [filters]);

  const exportCsv = () => {
    if (!report.records.length) {
      addToast('No records to export.', 'info');
      return;
    }
    const headers = [
      'Booking Code',
      'Event Title',
      'Purpose',
      'Hall Name',
      'Organizer',
      'Email',
      'Date',
      'Start Time',
      'End Time',
      'Guests',
      'Amount (INR)',
      'Status'
    ];
    const rows = report.records.map((r) => [
      r.booking_code,
      `"${(r.event_title || '').replace(/"/g, '""')}"`,
      `"${(r.event_purpose || '').replace(/"/g, '""')}"`,
      `"${(r.hall_name || '').replace(/"/g, '""')}"`,
      `"${(r.user_name || '').replace(/"/g, '""')}"`,
      r.user_email,
      r.event_date,
      r.start_time,
      r.end_time,
      r.expected_guests,
      r.total_amount,
      r.status
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `civicspace-booking-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('CSV report downloaded.', 'success');
  };

  return (
    <Layout
      title="Booking Reports & Analytics"
      subtitle="Filter reservations by date range, hall, and status, then export CSV or print"
    >
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-card mb-6 no-print">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          <Filter className="w-3.5 h-3.5 text-teal-600" />
          Report Filters
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">From Date</label>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">To Date</label>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="Approved">Approved</option>
              <option value="Pending">Pending</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Community Hall</label>
            <select
              value={filters.hallId}
              onChange={(e) => setFilters({ ...filters, hallId: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="All">All Halls</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              onClick={exportCsv}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
            <button
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      {report.summary && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <StatCard title="Total Records" value={report.summary.totalRecords} icon={BarChart3} accent="navy" />
          <StatCard title="Approved" value={report.summary.approvedCount} accent="teal" />
          <StatCard title="Pending" value={report.summary.pendingCount} accent="amber" />
          <StatCard title="Rejected" value={report.summary.rejectedCount} accent="rose" />
          <StatCard title="Approved Revenue" value={formatINR(report.summary.approvedRevenue)} accent="emerald" />
        </div>
      )}

      {/* Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4">Hall</th>
                <th className="py-3 px-4">Organizer</th>
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400">Generating report...</td>
                </tr>
              ) : report.records.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-500">No booking records match these filters.</td>
                </tr>
              ) : (
                report.records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-mono font-bold text-navy-900">{r.booking_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-navy-900">{r.event_title}</p>
                      <p className="text-slate-500">{r.event_purpose}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{r.hall_name}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-navy-900">{r.user_name}</p>
                      <p className="text-slate-500">{r.user_email}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      {r.event_date} ({r.start_time}–{r.end_time})
                    </td>
                    <td className="py-3 px-4 font-bold text-navy-900">{formatINR(r.total_amount)}</td>
                    <td className="py-3 px-4"><StatusBadge status={r.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
