import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck2, Clock, CheckCircle2, XCircle, IndianRupee, MessageSquare, Building2, ArrowRight } from 'lucide-react';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { formatINR } from '../../utils/currency';
import { useAuth } from '../../context/AuthContext';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/bookings/stats')
      .then((res) => setStats(res))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout
      title={`Manager Dashboard — ${user?.full_name}`}
      subtitle="Monitor your community hall bookings, availability, enquiries, and revenue"
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Bookings" value={stats?.totalBookings || 0} icon={CalendarCheck2} accent="navy" />
            <StatCard title="Pending Requests" value={stats?.pendingBookings || 0} icon={Clock} accent="amber" />
            <StatCard title="Approved Events" value={stats?.approvedBookings || 0} subtitle={`${stats?.upcomingEvents || 0} upcoming`} icon={CheckCircle2} accent="teal" />
            <StatCard title="Total Revenue" value={formatINR(stats?.totalRevenue || 0)} subtitle="From approved bookings" icon={IndianRupee} accent="emerald" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Rejected Bookings" value={stats?.rejectedBookings || 0} icon={XCircle} accent="rose" />
            <StatCard title="Open Enquiries" value={stats?.openEnquiries || 0} icon={MessageSquare} accent="navy" />
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-card flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">My Hall Status</span>
                <Building2 className="w-5 h-5 text-teal-600" />
              </div>
              <div className="mt-2 space-y-1.5">
                {(stats?.myHalls || []).length === 0 ? (
                  <Link to="/manager/hall" className="text-xs font-semibold text-teal-600">+ Add your community hall</Link>
                ) : (
                  stats.myHalls.map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-xs">
                      <span className="font-bold text-navy-900 truncate">{h.name}</span>
                      <StatusBadge status={h.availability_status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-navy-900">Recent Booking Requests</h3>
                <p className="text-xs text-slate-500">Latest reservations for your community hall</p>
              </div>
              <Link to="/manager/bookings" className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                Manage all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              {(stats?.recentActivity || []).length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No bookings received yet.</p>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="pb-2.5 pr-4">Code</th>
                      <th className="pb-2.5 pr-4">Customer &amp; Event</th>
                      <th className="pb-2.5 pr-4">Date &amp; Time</th>
                      <th className="pb-2.5 pr-4">Amount</th>
                      <th className="pb-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {stats.recentActivity.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-4 font-mono text-xs font-bold text-navy-900">{item.booking_code}</td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-navy-900 text-xs">{item.event_title}</p>
                          <p className="text-[11px] text-slate-500">{item.user_name} • {item.user_phone}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{item.event_date} • {item.start_time}–{item.end_time}</td>
                        <td className="py-3 pr-4 text-xs font-bold text-navy-900">{formatINR(item.total_amount)}</td>
                        <td className="py-3"><StatusBadge status={item.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
