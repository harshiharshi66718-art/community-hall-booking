import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ClipboardList,
  BarChart3,
  Bell
} from 'lucide-react';
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { formatINR } from '../../utils/currency';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [halls, setHalls] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest('/bookings/stats'),
      apiRequest('/halls'),
      apiRequest('/notifications')
    ])
      .then(([statsRes, hallsRes, notifRes]) => {
        setStats(statsRes);
        setHalls(hallsRes.halls || []);
        setNotifications((notifRes.notifications || []).slice(0, 4));
      })
      .finally(() => setLoading(false));
  }, []);

  const statusChartData = {
    labels: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
    datasets: [
      {
        data: [
          stats?.pendingBookings || 0,
          stats?.approvedBookings || 0,
          stats?.rejectedBookings || 0,
          stats?.cancelledBookings || 0
        ],
        backgroundColor: ['#F59E0B', '#0D9488', '#E11D48', '#94A3B8'],
        borderWidth: 0
      }
    ]
  };

  const hallChartData = {
    labels: (stats?.hallBookings || []).map((h) =>
      h.name.length > 18 ? `${h.name.slice(0, 16)}…` : h.name
    ),
    datasets: [
      {
        label: 'Total Requests',
        data: (stats?.hallBookings || []).map((h) => h.total_bookings),
        backgroundColor: '#1B3B5A',
        borderRadius: 6
      },
      {
        label: 'Approved',
        data: (stats?.hallBookings || []).map((h) => h.approved_count),
        backgroundColor: '#14B8A6',
        borderRadius: 6
      }
    ]
  };

  return (
    <Layout
      title="Administrator Dashboard"
      subtitle="Real-time governance overview across community halls, users, and booking requests"
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-navy-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-card">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                Operations Summary
              </span>
              <h2 className="text-xl font-bold mt-1">
                {stats?.pendingBookings || 0} Pending Request{stats?.pendingBookings === 1 ? '' : 's'} Awaiting Review
              </h2>
              <p className="text-sm text-slate-300 mt-0.5">
                Approved Booking Revenue: <strong className="text-teal-300">{formatINR(stats?.totalRevenue || 0)}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/admin/bookings"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors"
              >
                <ClipboardList className="w-4 h-4" />
                Review Requests
              </Link>
              <Link
                to="/admin/halls"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
              >
                <Building2 className="w-4 h-4" />
                Manage Halls
              </Link>
              <Link
                to="/admin/reports"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                Generate Report
              </Link>
            </div>
          </div>

          {/* 5 Required KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard title="Registered Users" value={stats?.totalUsers || 0} icon={Users} accent="navy" />
            <StatCard
              title="Community Halls"
              value={stats?.totalHalls || 0}
              subtitle={`${stats?.availableHalls || 0} Available`}
              icon={Building2}
              accent="teal"
            />
            <StatCard title="Pending Requests" value={stats?.pendingBookings || 0} icon={Clock} accent="amber" />
            <StatCard title="Approved Bookings" value={stats?.approvedBookings || 0} icon={CheckCircle2} accent="emerald" />
            <StatCard title="Rejected Bookings" value={stats?.rejectedBookings || 0} icon={XCircle} accent="rose" />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900">Booking Status Distribution</h3>
              <p className="text-xs text-slate-500 mt-0.5">All system-wide booking states</p>
              <div className="h-60 mt-4">
                <Doughnut
                  data={statusChartData}
                  options={{
                    maintainAspectRatio: false,
                    cutout: '64%',
                    plugins: {
                      legend: { position: 'bottom', labels: { boxWidth: 10, padding: 12, font: { size: 11 } } }
                    }
                  }}
                />
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900">Hall Utilization Overview</h3>
              <p className="text-xs text-slate-500 mt-0.5">Total requests vs approved events per venue</p>
              <div className="h-60 mt-4">
                <Bar
                  data={hallChartData}
                  options={{
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { position: 'top', align: 'end', labels: { boxWidth: 10, font: { size: 11 } } }
                    },
                    scales: {
                      y: { beginAtZero: true, ticks: { stepSize: 1 } },
                      x: { grid: { display: false } }
                    }
                  }}
                />
              </div>
            </div>
          </div>

          {/* Bottom Row: Recent Activity + Hall Status + Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-navy-900">Recent Booking Activity</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Latest submissions and status changes</p>
                </div>
                <Link to="/admin/bookings" className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                  Manage all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="pb-2.5 pr-4">Code</th>
                      <th className="pb-2.5 pr-4">Organizer &amp; Event</th>
                      <th className="pb-2.5 pr-4">Venue &amp; Date</th>
                      <th className="pb-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(stats?.recentActivity || []).map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-navy-900">{item.booking_code}</td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-navy-900 text-xs">{item.event_title}</p>
                          <p className="text-[11px] text-slate-500">{item.user_name}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          <p className="font-medium text-slate-700">{item.hall_name}</p>
                          <p className="text-[11px] text-slate-400">{item.event_date} • {item.start_time}–{item.end_time}</p>
                        </td>
                        <td className="py-3">
                          <StatusBadge status={item.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base font-bold text-navy-900">Hall Availability</h3>
                  <Link to="/admin/halls" className="text-xs font-semibold text-teal-600">Edit</Link>
                </div>
                <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                  {halls.map((h) => (
                    <div key={h.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 last:border-0">
                      <span className="font-medium text-navy-900 truncate">{h.name}</span>
                      <StatusBadge status={h.availability_status} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
                <div className="flex items-center gap-2 mb-3">
                  <Bell className="w-4 h-4 text-teal-600" />
                  <h3 className="text-base font-bold text-navy-900">Admin Alerts</h3>
                </div>
                <div className="space-y-2.5">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500">No recent alerts.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                        <p className="font-bold text-navy-900">{n.title}</p>
                        <p className="text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
