import React, { useEffect, useState } from 'react';
import { Search, CheckCircle2, XCircle, AlertCircle, X } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/currency';

const STATUS_FILTERS = ['All', 'Pending', 'Approved', 'Rejected', 'Cancelled'];

export default function ManageBookings() {
  const { addToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [halls, setHalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [hallFilter, setHallFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [decisionModal, setDecisionModal] = useState(null); // { booking, targetStatus }
  const [adminNotes, setAdminNotes] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (hallFilter !== 'All') params.set('hallId', hallFilter);
      if (search.trim()) params.set('search', search.trim());

      const [bookingsRes, hallsRes] = await Promise.all([
        apiRequest(`/bookings?${params.toString()}`),
        apiRequest('/halls')
      ]);
      setBookings(bookingsRes.bookings || []);
      setHalls(hallsRes.halls || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadData, 180);
    return () => clearTimeout(timer);
  }, [statusFilter, hallFilter, search]);

  const openDecision = (booking, targetStatus) => {
    setDecisionError('');
    setAdminNotes(booking.admin_notes || '');
    setDecisionModal({ booking, targetStatus });
  };

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    setDecisionError('');
    setSubmitting(true);
    try {
      await apiRequest(`/bookings/${decisionModal.booking.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: decisionModal.targetStatus,
          admin_notes: adminNotes
        })
      });
      addToast(
        `Booking ${decisionModal.booking.booking_code} marked as ${decisionModal.targetStatus}.`,
        decisionModal.targetStatus === 'Approved' ? 'success' : 'info'
      );
      setDecisionModal(null);
      loadData();
    } catch (err) {
      setDecisionError(err.message || 'Could not update booking status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout
      title="Booking Requests & Approvals"
      subtitle="Review community hall requests, prevent overlapping slots, and update booking statuses"
    >
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  statusFilter === s
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={hallFilter}
              onChange={(e) => setHallFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="All">All Halls</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code, user, event..."
                className="w-full sm:w-64 pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Organizer</th>
                <th className="py-3.5 px-4">Venue &amp; Event</th>
                <th className="py-3.5 px-4">Schedule</th>
                <th className="py-3.5 px-4">Fee</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400">Loading booking requests...</td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-500">No matching booking requests found.</td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900 whitespace-nowrap">
                      {b.booking_code}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-navy-900 text-xs">{b.user_name}</p>
                      <p className="text-[11px] text-slate-500">{b.user_email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-navy-900 text-xs">{b.event_title}</p>
                      <p className="text-[11px] text-slate-500">{b.hall_name} • {b.expected_guests} guests</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      <p className="font-medium text-navy-900">{b.event_date}</p>
                      <p className="text-[11px] text-slate-500">{b.start_time} – {b.end_time}</p>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-navy-900 text-xs whitespace-nowrap">
                      {formatINR(b.total_amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {b.status === 'Cancelled' ? (
                        <span className="text-xs text-slate-400 italic">Cancelled</span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          {b.status !== 'Approved' && (
                            <button
                              onClick={() => openDecision(b, 'Approved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white text-xs font-semibold border border-emerald-200 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          {b.status !== 'Rejected' && (
                            <button
                              onClick={() => openDecision(b, 'Rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-semibold border border-rose-200 transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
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

      {/* Decision Modal */}
      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-navy-900">
                {decisionModal.targetStatus === 'Approved' ? 'Approve Booking Request' : 'Reject Booking Request'}
              </h3>
              <button onClick={() => setDecisionModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 mb-4">
              <p><strong className="text-navy-900">Reference:</strong> {decisionModal.booking.booking_code}</p>
              <p><strong className="text-navy-900">Hall:</strong> {decisionModal.booking.hall_name}</p>
              <p><strong className="text-navy-900">Schedule:</strong> {decisionModal.booking.event_date} ({decisionModal.booking.start_time}–{decisionModal.booking.end_time})</p>
            </div>

            {decisionError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{decisionError}</span>
              </div>
            )}

            <form onSubmit={handleDecisionSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Administrator Note {decisionModal.targetStatus === 'Rejected' ? '(Recommended)' : '(Optional)'}
                </label>
                <textarea
                  rows="3"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Provide instructions, confirmation details, or reason for rejection..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-4 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-60 ${
                    decisionModal.targetStatus === 'Approved'
                      ? 'bg-teal-600 hover:bg-teal-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting ? 'Updating...' : `Confirm ${decisionModal.targetStatus}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
