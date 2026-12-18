import React, { useEffect, useState } from 'react';
import { Search, CheckCircle2, XCircle, AlertCircle, X } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { formatINR } from '../../utils/currency';
import { useToast } from '../../context/ToastContext';

const STATUS_FILTERS = ['All', 'Pending', 'Approved', 'Rejected', 'Cancelled'];

export default function ManagerBookings() {
  const { addToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [decisionModal, setDecisionModal] = useState(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest(`/bookings?${params.toString()}`);
      setBookings(res.bookings || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadBookings, 180);
    return () => clearTimeout(t);
  }, [statusFilter, search]);

  const handleDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    setDecisionError('');
    setSubmitting(true);
    try {
      await apiRequest(`/bookings/${decisionModal.booking.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: decisionModal.targetStatus, admin_notes: adminNotes })
      });
      addToast(`Booking ${decisionModal.booking.booking_code} marked as ${decisionModal.targetStatus}.`, 'success');
      setDecisionModal(null);
      loadBookings();
    } catch (err) {
      setDecisionError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout title="Manage Bookings" subtitle="Review, approve, or reject booking requests for your community hall">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)} className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${statusFilter === s ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, customer, event..." className="w-full sm:w-64 pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Event &amp; Guests</th>
                <th className="py-3.5 px-4">Date &amp; Time</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr><td colSpan="7" className="py-10 text-center text-slate-400">Loading bookings...</td></tr>
              ) : bookings.length === 0 ? (
                <tr><td colSpan="7" className="py-10 text-center text-slate-500">No bookings found.</td></tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono font-bold text-navy-900">{b.booking_code}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-navy-900">{b.user_name}</p>
                      <p className="text-slate-500">{b.user_phone} • {b.user_email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-navy-900">{b.event_title}</p>
                      <p className="text-slate-500">{b.event_purpose} • {b.expected_guests} guests</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{b.event_date} ({b.start_time}–{b.end_time})</td>
                    <td className="py-3.5 px-4 font-bold text-navy-900">{formatINR(b.total_amount)}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={b.status} /></td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {b.status !== 'Cancelled' && (
                        <div className="inline-flex gap-1.5">
                          {b.status !== 'Approved' && (
                            <button onClick={() => { setDecisionError(''); setAdminNotes(''); setDecisionModal({ booking: b, targetStatus: 'Approved' }); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white font-semibold border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                            </button>
                          )}
                          {b.status !== 'Rejected' && (
                            <button onClick={() => { setDecisionError(''); setAdminNotes(''); setDecisionModal({ booking: b, targetStatus: 'Rejected' }); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white font-semibold border border-rose-200">
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-navy-900">{decisionModal.targetStatus === 'Approved' ? 'Accept Booking' : 'Reject Booking'}</h3>
              <button onClick={() => setDecisionModal(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            {decisionError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{decisionError}</span>
              </div>
            )}
            <form onSubmit={handleDecision} className="space-y-4">
              <textarea rows="3" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Optional note to customer..." className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDecisionModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={submitting} className={`px-4 py-2 rounded-xl text-white text-xs font-semibold ${decisionModal.targetStatus === 'Approved' ? 'bg-teal-600' : 'bg-rose-600'}`}>
                  {submitting ? 'Saving...' : `Confirm ${decisionModal.targetStatus}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
