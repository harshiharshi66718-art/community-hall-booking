import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Upload, CheckCircle2, ArrowRight } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const FACILITY_LIST = ['Central AC', '4K Projector', 'Sound System', 'Wi-Fi', 'Parking', 'Stage Lighting', 'Wheelchair Access', 'Catering Pantry'];
const EVENT_LIST = ['Community Meeting', 'Cultural Program', 'Educational Seminar', 'Fundraiser / Banquet', 'Corporate / NGO Meeting', 'Social Gathering', 'Workshop / Training'];

export default function ManagerRegisterPage() {
  const { addToast } = useToast();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    hall_name: '',
    hall_address: '',
    hall_location: '',
    hall_description: '',
    hall_capacity: '200',
    daily_rate: '15000'
  });
  const [facilities, setFacilities] = useState(['Central AC', 'Wi-Fi', 'Parking']);
  const [eventTypes, setEventTypes] = useState(['Community Meeting', 'Cultural Program']);
  const [photos, setPhotos] = useState([]);
  const [verificationDoc, setVerificationDoc] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const toggleItem = (list, setList, item) => {
    setList((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match.');

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k !== 'confirmPassword') fd.append(k, v);
    });
    fd.append('facilities', JSON.stringify(facilities));
    fd.append('event_types', JSON.stringify(eventTypes));
    photos.forEach((p) => fd.append('photos', p));
    if (verificationDoc) fd.append('verification_doc', verificationDoc);

    setSubmitting(true);
    try {
      await apiRequest('/auth/manager/register', { method: 'POST', body: fd });
      setSubmitted(true);
      addToast('Manager registration submitted for admin approval!', 'success');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-emerald-200 shadow-card p-8 text-center animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold text-navy-900">Registration Submitted</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Your Community Hall Manager account and hall listing are currently <strong>Pending Administrator Approval</strong>. Once approved, you can sign in to access your Manager Dashboard.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link to="/login" className="py-2.5 px-4 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800">
              Go to Sign In
            </Link>
            <Link to="/" className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50">
              Back to Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-card p-6 sm:p-8 animate-fade-in">
        <div className="flex items-center gap-3 pb-5 border-b border-slate-100 mb-6">
          <div className="w-10 h-10 rounded-xl bg-navy-900 flex items-center justify-center text-teal-400">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Community Hall Manager Registration</h1>
            <p className="text-xs text-slate-500">Register your account &amp; community hall for administrator approval</p>
          </div>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-teal-600 mb-3">1. Manager Account Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input placeholder="Full Name *" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <input type="email" placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <input placeholder="Phone Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <div className="grid grid-cols-2 gap-2">
                <input type="password" placeholder="Password *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm" required />
                <input type="password" placeholder="Confirm *" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-teal-600 mb-3">2. Community Hall Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input placeholder="Community Hall Name *" value={form.hall_name} onChange={(e) => setForm({ ...form, hall_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <input placeholder="City &amp; Location *" value={form.hall_location} onChange={(e) => setForm({ ...form, hall_location: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <input placeholder="Full Street Address *" value={form.hall_address} onChange={(e) => setForm({ ...form, hall_address: e.target.value })} className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <input type="number" min="10" placeholder="Capacity (Guests) *" value={form.hall_capacity} onChange={(e) => setForm({ ...form, hall_capacity: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <input type="number" min="100" placeholder="Price Per Day (₹) *" value={form.daily_rate} onChange={(e) => setForm({ ...form, daily_rate: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
              <textarea rows="3" placeholder="Hall Description *" value={form.hall_description} onChange={(e) => setForm({ ...form, hall_description: e.target.value })} className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" required />
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-teal-600 mb-2">3. Facilities &amp; Event Types</h2>
            <div className="flex flex-wrap gap-2 mb-3">
              {FACILITY_LIST.map((f) => (
                <button type="button" key={f} onClick={() => toggleItem(facilities, setFacilities, f)} className={`px-3 py-1 rounded-xl text-xs font-semibold border ${facilities.includes(f) ? 'bg-teal-600 text-white border-teal-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                  {f}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {EVENT_LIST.map((ev) => (
                <button type="button" key={ev} onClick={() => toggleItem(eventTypes, setEventTypes, ev)} className={`px-3 py-1 rounded-xl text-xs font-semibold border ${eventTypes.includes(ev) ? 'bg-navy-900 text-white border-navy-900' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                  {ev}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50 cursor-pointer">
              <Upload className="w-5 h-5 text-teal-600 mb-1" />
              <span className="text-xs font-semibold text-slate-700">Upload Hall Images ({photos.length} selected)</span>
              <input type="file" multiple accept="image/*" onChange={(e) => setPhotos(Array.from(e.target.files || []).slice(0, 5))} className="hidden" />
            </label>
            <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50 cursor-pointer">
              <Upload className="w-5 h-5 text-navy-900 mb-1" />
              <span className="text-xs font-semibold text-slate-700">{verificationDoc ? verificationDoc.name : 'Ownership / ID Document (Optional)'}</span>
              <input type="file" accept="image/*,.pdf" onChange={(e) => setVerificationDoc(e.target.files?.[0] || null)} className="hidden" />
            </label>
          </div>

          <button type="submit" disabled={submitting} className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
            {submitting ? 'Submitting Registration...' : 'Submit Manager Registration'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Already approved? <Link to="/login" className="font-semibold text-navy-900 hover:text-teal-600">Sign in to Manager Portal</Link>
        </p>
      </div>
    </div>
  );
}
