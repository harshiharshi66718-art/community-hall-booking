import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Calendar, MapPin, Users, XCircle, PlusCircle } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import ConfirmDialog from '../../components/ConfirmDialog';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/currency';

const STATUS_TABS = ['All', 'Pending', 'Approved', 'Rejected', 'Cancelled'];

export default function MyBookings() {
  const { addToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState('All');
  const [search, setSearch] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusTab !== 'All') params.set('status', statusTab);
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
    const timer = setTimeout(loadBookings, 180);
    return () => clearTimeout(timer);
  }, [statusTab, search]);

  const canCancel = (booking) => {
    if (booking.status === 'Pending') return true;
    if (booking.status === 'Approved') {
      const today = new Date().toISOString().slice(0, 10);
      return booking.event_date >= today;
    }
    return false;
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await apiRequest(`/bookings/${cancelTarget.id}/cancel`, { method: 'PATCH' });
      addToast(`Booking ${cancelTarget.booking_code} cancelled.`, 'info');
      setCancelTarget(null);
      loadBookings();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Layout
      title="My Bookings & History"
      subtitle="Track approval status, review administrator notes, and manage your reservations"
    >
      {/* Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusTab(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                statusTab === tab
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, hall, event..."
              className="w-full sm:w-64 pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
          <Link
            to="/halls"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            New Booking
          </Link>
        </div>
      </div>

      {/* Bookings List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-card">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-navy-900">No Bookings Found</h3>
          <p className="text-sm text-slate-500 mt-1">
            {statusTab === 'All'
              ? 'You have not made any community hall bookings yet.'
              : `No bookings with status "${statusTab}".`}
          </p>
          <Link
            to="/halls"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
          >
            Browse Available Halls
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-card hover:shadow-card-hover transition-all"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-slate-100 text-navy-900">
                      {b.booking_code}
                    </span>
                    <StatusBadge status={b.status} />
                    <span className="text-xs text-slate-400">• {b.event_purpose}</span>
                  </div>
                  <h3 className="text-base font-bold text-navy-900">{b.event_title}</h3>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-600" />
                      {b.hall_name} ({b.hall_location})
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-teal-600" />
                      {b.event_date} • {b.start_time}–{b.end_time}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-teal-600" />
                      {b.expected_guests} Guests
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <div className="text-left lg:text-right">
                    <p className="text-xs text-slate-500">Total Fee</p>
                    <p className="text-lg font-bold text-navy-900">{formatINR(b.total_amount)}</p>
                  </div>

                  {canCancel(b) && (
                    <button
                      onClick={() => setCancelTarget(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {(b.special_requirements || b.admin_notes) && (
                <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {b.special_requirements && (
                    <div className="bg-slate-50 rounded-xl p-3">
                      <span className="font-semibold text-slate-700 block">Your Requirements:</span>
                      <span className="text-slate-600">{b.special_requirements}</span>
                    </div>
                  )}
                  {b.admin_notes && (
                    <div className="bg-teal-50/60 border border-teal-100 rounded-xl p-3">
                      <span className="font-semibold text-navy-900 block">Administrator Note:</span>
                      <span className="text-slate-700">{b.admin_notes}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Booking Request"
        message={`Are you sure you want to cancel booking ${cancelTarget?.booking_code} for ${cancelTarget?.hall_name} on ${cancelTarget?.event_date}?`}
        confirmLabel="Yes, Cancel Booking"
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
        loading={cancelling}
      />
    </Layout>
  );
}
