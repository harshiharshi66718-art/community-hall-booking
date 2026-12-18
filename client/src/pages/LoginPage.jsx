import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Mail, Lock, ArrowRight, ShieldCheck, UserCheck, CalendarCheck2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSelector from '../components/LanguageSelector';
import { DEMO_ENABLED } from '../utils/demo';

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [portal, setPortal] = useState('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fillDemo = (type) => {
    setError('');
    if (type === 'admin') {
      setPortal('admin');
      setEmail('admin@example.com');
      setPassword('Admin@123');
    } else if (type === 'manager') {
      setPortal('manager');
      setEmail('manager@civicspace.org');
      setPassword('Manager@123');
    } else {
      setPortal('user');
      setEmail('aarav.sharma@example.com');
      setPassword('User@123');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password, portal);
      addToast(`Welcome back, ${user.full_name}`, 'success');
      navigate(user.role === 'admin' ? '/admin' : user.role === 'manager' ? '/manager' : '/dashboard');
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left Brand Panel */}
      <div className="lg:w-5/12 bg-navy-950 text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-teal-500/10 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-teal-500/10 blur-2xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight block leading-none">CivicSpace</span>
              <span className="text-xs text-teal-300 font-medium">Community Hall Management</span>
            </div>
          </div>

          <h2 className="mt-10 text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
            Streamlined Venues for Every Community Gathering.
          </h2>
          <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed max-w-md">
            Discover municipal and neighborhood halls, verify real-time slot availability, submit event requests, and manage approvals in one unified platform.
          </p>

          <div className="mt-10 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-lg bg-white/8 text-teal-400 shrink-0">
                <CalendarCheck2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Conflict-Free Scheduling</h4>
                <p className="text-xs text-slate-400 mt-0.5">Automatic overlap detection prevents double-booked approved slots.</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-lg bg-white/8 text-teal-400 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Role-Based Governance</h4>
                <p className="text-xs text-slate-400 mt-0.5">Dedicated portals for community organizers and hall administrators.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 mt-12 text-xs text-slate-400">
          CivicSpace Enterprise Platform • Community Hall Booking &amp; Management System
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-card p-6 sm:p-8 animate-fade-in">
          <div className="mb-6 flex items-start justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-navy-900">{t('auth.signInTitle')}</h1>
              <p className="text-sm text-slate-500 mt-1">{t('auth.signInSub')}</p>
            </div>
            <LanguageSelector />
          </div>

          {/* Portal Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => { setPortal('user'); setError(''); }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                portal === 'user'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              User
            </button>
            <button
              type="button"
              onClick={() => { setPortal('manager'); setError(''); }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                portal === 'manager'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              Manager
            </button>
            <button
              type="button"
              onClick={() => { setPortal('admin'); setError(''); }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                portal === 'admin'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              Admin
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={portal === 'admin' ? 'admin@example.com' : 'you@example.com'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition-all"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition-all"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : `Sign in as ${portal === 'admin' ? 'Administrator' : 'User'}`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {DEMO_ENABLED && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              Quick Demo Access
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('user')}
                className="px-2.5 py-2 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 text-xs font-semibold text-slate-700 transition-colors text-left"
              >
                <span className="block text-navy-900">User</span>
                <span className="text-[10px] text-slate-500 font-normal truncate block">aarav.sharma...</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('manager')}
                className="px-2.5 py-2 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 text-xs font-semibold text-slate-700 transition-colors text-left"
              >
                <span className="block text-navy-900">Manager</span>
                <span className="text-[10px] text-slate-500 font-normal truncate block">manager@...</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="px-2.5 py-2 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 text-xs font-semibold text-slate-700 transition-colors text-left"
              >
                <span className="block text-navy-900">Admin</span>
                <span className="text-[10px] text-slate-500 font-normal truncate block">admin@exam...</span>
              </button>
            </div>
          </div>
          )}

          <div className="mt-6 text-center text-xs text-slate-500 space-y-1.5">
            <p>
              New to CivicSpace?{' '}
              <Link to="/register" className="font-semibold text-teal-600 hover:text-teal-700">
                Create a user account
              </Link>
            </p>
            <p>
              Own a community hall?{' '}
              <Link to="/manager/register" className="font-semibold text-navy-900 hover:text-teal-600">
                Register as Hall Manager
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
