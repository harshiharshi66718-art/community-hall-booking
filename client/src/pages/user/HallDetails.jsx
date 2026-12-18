import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Users,
  IndianRupee,
  CheckCircle2,
  Calendar,
  Clock,
  AlertCircle,
  Printer,
  Sparkles,
  Building2
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/currency';
import { DEMO_ENABLED } from '../../utils/demo';

const EVENT_PURPOSES = [
  'Community Meeting',
  'Cultural Program',
  'Educational Seminar',
  'Fundraiser / Banquet',
  'Corporate / NGO Meeting',
  'Social Gathering',
  'Workshop / Training'
];

export default function HallDetails() {
  const { id } = useParams();
  const { user, login } = useAuth();
  const { addToast } = useToast();

  const [hall, setHall] = useState(null);
  const [upcomingSlots, setUpcomingSlots] = useState([]);
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);

  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }, []);

  const [form, setForm] = useState({
    event_title: '',
    event_purpose: EVENT_PURPOSES[0],
    event_date: tomorrowStr,
    start_time: '10:00',
    end_time: '14:00',
    expected_guests: '50',
    special_requirements: ''
  });

  const [availabilityInfo, setAvailabilityInfo] = useState(null);
  const [checkingSlot, setCheckingSlot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/halls/${id}`)
      .then((res) => {
        setHall(res.hall);
        setUpcomingSlots(res.upcomingApprovedSlots || []);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!hall || !form.event_date || !form.start_time || !form.end_time) return;
    setCheckingSlot(true);
    const params = new URLSearchParams({
      hallId: hall.id,
      date: form.event_date,
      startTime: form.start_time,
      endTime: form.end_time
    });
    apiRequest(`/bookings/availability?${params.toString()}`)
      .then((res) => setAvailabilityInfo(res))
      .catch(() => setAvailabilityInfo(null))
      .finally(() => setCheckingSlot(false));
  }, [hall, form.event_date, form.start_time, form.end_time]);

  const estimatedCost = useMemo(() => {
    if (!hall || !form.start_time || !form.end_time) return 0;
    const [sh, sm] = form.start_time.split(':').map(Number);
    const [eh, em] = form.end_time.split(':').map(Number);
    const diffHours = (eh * 60 + em - (sh * 60 + sm)) / 60;
    if (diffHours <= 0) return 0;
    return Number(Math.min(diffHours * hall.hourly_rate, hall.daily_rate).toFixed(2));
  }, [hall, form.start_time, form.end_time]);

  const handleChange = (e) => {
    setFormError('');
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.event_title.trim()) return setFormError('Please enter an event title.');
    if (Number(form.expected_guests) < 1) return setFormError('Expected guests must be at least 1.');
    if (Number(form.expected_guests) > hall.capacity) {
      return setFormError(`Expected guests cannot exceed hall capacity (${hall.capacity}).`);
    }
    if (form.end_time <= form.start_time) return setFormError('End time must be after start time.');
    if (availabilityInfo?.hasConflict) {
      return setFormError('Selected time slot overlaps with an existing approved booking. Please choose another time.');
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          hall_id: hall.id,
          ...form,
          expected_guests: Number(form.expected_guests)
        })
      });
      setConfirmedBooking(res.booking);
      addToast('Booking request submitted successfully!', 'success');
    } catch (err) {
      setFormError(err.message || 'Could not submit booking request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Layout title="Hall Details" subtitle="Loading venue specifications...">
        <div className="h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </Layout>
    );
  }

  if (!hall) {
    return (
      <Layout title="Hall Not Found">
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-slate-600">The requested community hall could not be found.</p>
          <Link to="/halls" className="mt-4 inline-block text-sm font-semibold text-teal-600">
            &larr; Back to Browse Halls
          </Link>
        </div>
      </Layout>
    );
  }

  const PageShell = ({ children }) => {
    if (user) {
      return <Layout title={hall.name} subtitle={hall.address}>{children}</Layout>;
    }
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 no-print">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-navy-900 flex items-center justify-center text-teal-400">
                <Building2 className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg text-navy-900">CivicSpace</span>
            </Link>
            <div className="flex items-center gap-2.5">
              <Link to="/login" className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-navy-900 hover:bg-slate-50">
                Sign In
              </Link>
              <Link to="/register" className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700">
                Register
              </Link>
            </div>
          </div>
        </header>
        <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    );
  };

  return (
    <PageShell>
      <div className="mb-5 no-print">
        <Link
          to={user ? '/halls' : '/'}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all community halls
        </Link>
      </div>

      {confirmedBooking ? (
        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-emerald-200 shadow-card p-6 sm:p-8 animate-fade-in">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                Booking Request Confirmed
              </span>
              <h2 className="text-xl font-bold text-navy-900">Reference: {confirmedBooking.booking_code}</h2>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Your booking request has been recorded and sent to the CivicSpace administration team for approval. You can track its real-time status from your bookings dashboard.
          </p>

          <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Venue</p>
              <p className="font-semibold text-navy-900">{confirmedBooking.hall_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Current Status</p>
              <div className="mt-0.5"><StatusBadge status={confirmedBooking.status} /></div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Event Title</p>
              <p className="font-semibold text-navy-900">{confirmedBooking.event_title}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Date &amp; Time</p>
              <p className="font-semibold text-navy-900">
                {confirmedBooking.event_date} ({confirmedBooking.start_time}–{confirmedBooking.end_time})
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Expected Guests</p>
              <p className="font-semibold text-navy-900">{confirmedBooking.expected_guests} Attendees</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Estimated Charges</p>
              <p className="font-bold text-teal-700">{formatINR(confirmedBooking.total_amount)}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" />
              Print Confirmation
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Book Another Slot
              </button>
              <Link
                to="/bookings"
                className="px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
              >
                Track in My Bookings
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Gallery & Specifications */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-card">
              <div className="relative h-72 sm:h-80 bg-navy-900">
                <img
                  src={hall.images?.[activeImage] || '/uploads/halls/grand-civic.svg'}
                  alt={hall.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 right-4">
                  <StatusBadge status={hall.availability_status} />
                </div>
              </div>
              {hall.images?.length > 1 && (
                <div className="p-3 bg-slate-50 border-t border-slate-100 flex gap-2 overflow-x-auto">
                  {hall.images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImage(idx)}
                      className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 ${
                        activeImage === idx ? 'border-teal-600' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              <div className="p-6">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pb-4 border-b border-slate-100">
                  <span className="flex items-center gap-1.5 font-medium">
                    <MapPin className="w-4 h-4 text-teal-600" />
                    {hall.location} — {hall.address}
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <Users className="w-4 h-4 text-teal-600" />
                    Max Capacity: <strong className="text-navy-900">{hall.capacity} Guests</strong>
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <IndianRupee className="w-4 h-4 text-teal-600" />
                    <strong className="text-navy-900">{formatINR(hall.hourly_rate)}/hr</strong> (Capped at {formatINR(hall.daily_rate)}/day)
                  </span>
                </div>

                <h3 className="text-base font-bold text-navy-900 mt-5">About This Venue</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{hall.description}</p>

                <h3 className="text-base font-bold text-navy-900 mt-6 mb-3">Included Facilities &amp; Amenities</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {hall.facilities.map((fac) => (
                    <div
                      key={fac}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 text-xs font-medium text-slate-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      {fac}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Upcoming Approved Reservations */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900">Upcoming Approved Bookings for This Hall</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                These time slots are already reserved and cannot be double-booked.
              </p>
              {upcomingSlots.length === 0 ? (
                <p className="mt-4 text-sm text-teal-700 bg-teal-50 border border-teal-100 rounded-xl p-3.5">
                  No upcoming approved reservations yet — full schedule is currently open!
                </p>
              ) : (
                <div className="mt-4 space-y-2 max-h-48 overflow-y-auto pr-1">
                  {upcomingSlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                    >
                      <span className="font-semibold text-navy-900">{slot.event_date}</span>
                      <span className="text-slate-600">{slot.start_time} – {slot.end_time}</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold">Reserved</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Booking Request Form */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card sticky top-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">Request a Booking</h2>
                  <p className="text-xs text-slate-500">Real-time slot validation before submission</p>
                </div>
                <Sparkles className="w-5 h-5 text-teal-600" />
              </div>

              {hall.availability_status !== 'Available' ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                  <p className="font-bold">Hall Currently Unavailable</p>
                  <p className="text-xs mt-1">
                    This venue is marked as <strong>{hall.availability_status}</strong> by the administrator and is not accepting new booking requests right now.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Event Title *</label>
                    <input
                      name="event_title"
                      value={form.event_title}
                      onChange={handleChange}
                      placeholder="e.g., Annual Community General Meeting"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Event Purpose *</label>
                      <select
                        name="event_purpose"
                        value={form.event_purpose}
                        onChange={handleChange}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                      >
                        {EVENT_PURPOSES.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Expected Guests * (Max {hall.capacity})
                      </label>
                      <input
                        type="number"
                        name="expected_guests"
                        min="1"
                        max={hall.capacity}
                        value={form.expected_guests}
                        onChange={handleChange}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Event Date *</label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="date"
                        name="event_date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={form.event_date}
                        onChange={handleChange}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time *</label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="time"
                          name="start_time"
                          value={form.start_time}
                          onChange={handleChange}
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">End Time *</label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="time"
                          name="end_time"
                          value={form.end_time}
                          onChange={handleChange}
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Slot Availability Banner */}
                  {!checkingSlot && availabilityInfo && (
                    <div
                      className={`p-3 rounded-xl border text-xs ${
                        availabilityInfo.hasConflict
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-teal-50 border-teal-200 text-teal-800'
                      }`}
                    >
                      {availabilityInfo.hasConflict ? (
                        <p className="font-semibold">
                          Slot Conflict: Overlaps with approved booking ({availabilityInfo.conflictBooking?.start_time}–{availabilityInfo.conflictBooking?.end_time}).
                        </p>
                      ) : (
                        <p className="font-semibold">
                          Slot Available: No overlapping approved bookings on {form.event_date}.
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Special Requirements (Optional)
                    </label>
                    <textarea
                      name="special_requirements"
                      rows="2"
                      value={form.special_requirements}
                      onChange={handleChange}
                      placeholder="Audio setup, seating arrangement, projector, etc."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600">Estimated Venue Fee</span>
                    <span className="text-lg font-bold text-navy-900">{formatINR(estimatedCost)}</span>
                  </div>

                  {user ? (
                    <button
                      type="submit"
                      disabled={submitting || availabilityInfo?.hasConflict}
                      className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      {submitting ? 'Submitting Request...' : 'Submit Booking Request'}
                    </button>
                  ) : (
                    <div className="space-y-2 pt-1">
                      {DEMO_ENABLED && (
                      <button
                        type="button"
                        onClick={async () => {
                          await login('aarav.sharma@example.com', 'User@123', 'user');
                          addToast('Signed in as Demo User. You can now submit your booking!', 'success');
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors"
                      >
                        1-Click Demo Sign-In to Submit
                      </button>
                      )}
                      <Link
                        to="/login"
                        className="block w-full text-center py-2.5 px-4 rounded-xl border border-slate-200 text-navy-900 text-xs font-semibold hover:bg-slate-50"
                      >
                        Or Sign In / Register Account
                      </Link>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
