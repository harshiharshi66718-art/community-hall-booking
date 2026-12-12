import { DEMO_ENABLED } from '../utils/demo';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Search,
  MapPin,
  Users,
  CheckCircle2,
  ShieldCheck,
  CalendarCheck2,
  ArrowRight,
  SlidersHorizontal,
  UserCheck,
  BarChart3,
  Clock
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';
import { formatINR } from '../utils/currency';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FACILITY_OPTIONS = [
  'All',
  'Central AC',
  'Projector',
  'Sound System',
  'Wi-Fi',
  'Parking',
  'Stage',
  'Wheelchair Access'
];

export default function LandingPage() {
  const { user, login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [halls, setHalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('All');
  const [facility, setFacility] = useState('All');
  const [demoLoading, setDemoLoading] = useState('');

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (availability !== 'All') params.set('availability', availability);
        if (facility !== 'All') params.set('facility', facility);
        const res = await apiRequest(`/halls?${params.toString()}`);
        setHalls(res.halls || []);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [search, availability, facility]);

  const handleQuickDemo = async (role) => {
    setDemoLoading(role);
    try {
      if (role === 'admin') {
        await login('admin@example.com', 'Admin@123', 'admin');
        addToast('Signed in to Admin Console', 'success');
        navigate('/admin');
      } else {
        await login('aarav.sharma@example.com', 'User@123', 'user');
        addToast('Signed in as Aarav Sharma (Community User)', 'success');
        navigate('/dashboard');
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDemoLoading('');
    }
  };

  const availableCount = halls.filter((h) => h.availability_status === 'Available').length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-navy-900 flex items-center justify-center text-teal-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg text-navy-900 tracking-tight block leading-none">CivicSpace</span>
              <span className="text-[11px] text-teal-600 font-semibold">Community Hall System</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#venues" className="hover:text-navy-900 transition-colors">Community Halls</a>
            <a href="#workflow" className="hover:text-navy-900 transition-colors">How It Works</a>
            <a href="#portals" className="hover:text-navy-900 transition-colors">Portals</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={user.role === 'admin' ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors"
              >
                Open {user.role === 'admin' ? 'Admin Console' : 'My Dashboard'}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-navy-950 text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-semibold">
                <CalendarCheck2 className="w-3.5 h-3.5" />
                All-in-One Community Hall Booking &amp; Management
              </span>
              <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                Book &amp; Manage Community Halls With Zero Scheduling Conflicts.
              </h1>
              <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
                Explore municipal auditoriums, neighborhood pavilions, and executive seminar rooms. Check real-time slot availability, submit event requests, and manage approvals from one unified platform.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#venues"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors"
                >
                  <Search className="w-4 h-4" />
                  Explore All Halls
                </a>
                {DEMO_ENABLED && (
                <button
                  onClick={() => handleQuickDemo('user')}
                  disabled={demoLoading !== ''}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
                >
                  <UserCheck className="w-4 h-4 text-teal-300" />
                  {demoLoading === 'user' ? 'Opening...' : 'Open User Dashboard (Demo)'}
                </button>
                )}
                {DEMO_ENABLED && (
                <button
                  onClick={() => handleQuickDemo('admin')}
                  disabled={demoLoading !== ''}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-teal-300" />
                  {demoLoading === 'admin' ? 'Opening...' : 'Open Admin Console (Demo)'}
                </button>
                )}
              </div>
            </div>

            {/* Live Summary Panel */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
              <div className="p-5 rounded-2xl bg-white/8 border border-white/10">
                <Building2 className="w-5 h-5 text-teal-400 mb-2" />
                <p className="text-2xl font-bold">{halls.length}</p>
                <p className="text-xs text-slate-300 mt-0.5">Community Venues</p>
              </div>
              <div className="p-5 rounded-2xl bg-white/8 border border-white/10">
                <CheckCircle2 className="w-5 h-5 text-teal-400 mb-2" />
                <p className="text-2xl font-bold">{availableCount}</p>
                <p className="text-xs text-slate-300 mt-0.5">Available Right Now</p>
              </div>
              <div className="p-5 rounded-2xl bg-white/8 border border-white/10">
                <Clock className="w-5 h-5 text-teal-400 mb-2" />
                <p className="text-2xl font-bold">Real-Time</p>
                <p className="text-xs text-slate-300 mt-0.5">Overlap Slot Guard</p>
              </div>
              <div className="p-5 rounded-2xl bg-white/8 border border-white/10">
                <BarChart3 className="w-5 h-5 text-teal-400 mb-2" />
                <p className="text-2xl font-bold">CSV &amp; Print</p>
                <p className="text-xs text-slate-300 mt-0.5">Admin Booking Reports</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* All Halls Explorer */}
      <section id="venues" className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Venue Directory</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mt-1">Browse Available Community Halls</h2>
          </div>
          <p className="text-xs text-slate-500">Click any hall to inspect facilities, capacity, and live slot availability</p>
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card mb-6 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search halls by name, district, or address..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="Available">Available Only</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={facility}
              onChange={(e) => setFacility(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {FACILITY_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f === 'All' ? 'All Facilities' : `Facility: ${f}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-88 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : halls.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <SlidersHorizontal className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="font-bold text-navy-900">No matching halls found</p>
            <button
              onClick={() => { setSearch(''); setAvailability('All'); setFacility('All'); }}
              className="mt-3 text-xs font-semibold text-teal-600 hover:text-teal-700"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {halls.map((hall) => (
              <div
                key={hall.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-card hover:shadow-card-hover transition-all overflow-hidden flex flex-col"
              >
                <div className="relative h-48 bg-navy-900">
                  <img
                    src={hall.images?.[0] || '/uploads/halls/grand-civic.svg'}
                    alt={hall.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 right-3">
                    <StatusBadge status={hall.availability_status} />
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="text-base font-bold text-navy-900">{hall.name}</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-600" />
                    {hall.location}
                  </p>
                  <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">{hall.description}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {hall.facilities.slice(0, 3).map((fac) => (
                      <span key={fac} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                        {fac}
                      </span>
                    ))}
                    {hall.facilities.length > 3 && (
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-semibold">
                        +{hall.facilities.length - 3} more
                      </span>
                    )}
                  </div>

                  <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {hall.capacity} Guests
                      </p>
                      <p className="text-sm font-bold text-navy-900 mt-0.5">
                        {formatINR(hall.hourly_rate)}/hr <span className="text-slate-300">•</span> {formatINR(hall.daily_rate)}/day
                      </p>
                    </div>
                    <Link
                      to={`/halls/${hall.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-teal-600 text-white text-xs font-semibold transition-colors"
                    >
                      Details &amp; Book
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Workflow & Portals Overview */}
      <section id="workflow" className="bg-white border-y border-slate-200/80 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600">Booking Workflow</span>
            <h2 className="text-2xl font-bold text-navy-900 mt-1">How CivicSpace Works</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="w-8 h-8 rounded-lg bg-navy-900 text-white text-sm font-bold flex items-center justify-center mb-4">1</span>
              <h3 className="font-bold text-navy-900">Select Venue &amp; Check Slot</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Filter halls by location, capacity, and facilities. Pick your event date and time to verify zero conflict with approved bookings.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="w-8 h-8 rounded-lg bg-teal-600 text-white text-sm font-bold flex items-center justify-center mb-4">2</span>
              <h3 className="font-bold text-navy-900">Submit &amp; Receive Confirmation</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Enter event purpose, guest count, and requirements. Receive an instant booking reference code (`BK-...`) and printable summary.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="w-8 h-8 rounded-lg bg-navy-900 text-white text-sm font-bold flex items-center justify-center mb-4">3</span>
              <h3 className="font-bold text-navy-900">Admin Review &amp; Real-Time Updates</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Administrators approve or reject requests with atomic overlap protection. Statuses and notifications update immediately.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Role Portals */}
      <section id="portals" className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 uppercase tracking-wider">
                <UserCheck className="w-4 h-4" /> Community User Portal
              </span>
              <h3 className="text-xl font-bold text-navy-900 mt-2">For Event Organizers &amp; Residents</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Access your personal dashboard, view booking status charts, browse halls, submit requests, view confirmations, and cancel upcoming bookings.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              {DEMO_ENABLED && (
              <button
                onClick={() => handleQuickDemo('user')}
                className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
              >
                Launch User Dashboard (Demo)
              </button>
              )}
              <Link
                to="/register"
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-navy-900 text-xs font-semibold transition-colors"
              >
                Register New Account
              </Link>
            </div>
          </div>

          <div className="bg-navy-900 text-white rounded-2xl p-6 shadow-card flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300 uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" /> Administrator Console
              </span>
              <h3 className="text-xl font-bold mt-2">For Hall Managers &amp; Staff</h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                Monitor system KPIs and charts, add/edit/delete halls with photo uploads, approve or reject bookings without overlaps, view users, and export CSV reports.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              {DEMO_ENABLED && (
              <button
                onClick={() => handleQuickDemo('admin')}
                className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors"
              >
                Launch Admin Console (Demo)
              </button>
              )}
              <Link
                to="/login"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
              >
                Admin Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="mt-auto bg-navy-950 text-slate-400 py-6 text-center text-xs">
        CivicSpace — Community Hall Booking &amp; Management System
      </footer>
    </div>
  );
}
