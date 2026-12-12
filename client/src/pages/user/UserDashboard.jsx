import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  Clock,
  CheckCircle2,
  Building2,
  Search,
  ArrowRight,
  Bell,
  MapPin,
  Users
} from 'lucide-react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../utils/currency';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function UserDashboard() {
  const { user } = useAuth();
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
        setHalls((hallsRes.halls || []).slice(0, 4));
        setNotifications((notifRes.notifications || []).slice(0, 4));
      })
      .finally(() => setLoading(false));
  }, []);

  const chartData = {
    labels: ['Approved', 'Pending', 'Rejected', 'Cancelled'],
    datasets: [
      {
        data: [
          stats?.approvedBookings || 0,
          stats?.pendingBookings || 0,
          stats?.rejectedBookings || 0,
          stats?.cancelledBookings || 0
        ],
        backgroundColor: ['#0D9488', '#F59E0B', '#E11D48', '#94A3B8'],
        borderWidth: 0,
        hoverOffset: 4
      }
    ]
  };

  return (
    <Layout
      title={`Welcome back, ${user?.full_name?.split(' ')[0] || 'Organizer'}`}
      subtitle="Overview of your community hall bookings, availability, and notifications"
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quick Actions Banner */}
          <div className="bg-navy-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-card">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 uppercase tracking-wider">
                Community Booking Portal
              </span>
              <h2 className="text-xl font-bold mt-1">Plan Your Next Community Event</h2>
              <p className="text-sm text-slate-300 mt-1">
                Explore {stats?.availableHalls || 0} active community venues with real-time slot availability.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/halls"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors"
              >
                <Search className="w-4 h-4" />
                Browse Halls
              </Link>
              <Link
                to="/bookings"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
              >
                <CalendarCheck2 className="w-4 h-4" />
                My Bookings
              </Link>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Total Bookings"
              value={stats?.totalBookings || 0}
              subtitle="All submitted requests"
              icon={CalendarCheck2}
              accent="navy"
            />
            <StatCard
              title="Approved Events"
              value={stats?.approvedBookings || 0}
              subtitle="Confirmed hall reservations"
              icon={CheckCircle2}
              accent="teal"
            />
            <StatCard
              title="Pending Review"
              value={stats?.pendingBookings || 0}
              subtitle="Awaiting admin decision"
              icon={Clock}
              accent="amber"
            />
            <StatCard
              title="Available Halls"
              value={stats?.availableHalls || 0}
              subtitle="Ready for booking"
              icon={Building2}
              accent="emerald"
            />
          </div>

          {/* Middle Grid: Chart + Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900">Booking Status Breakdown</h3>
              <p className="text-xs text-slate-500 mt-0.5">Distribution of your submitted requests</p>
              <div className="h-56 mt-4 flex items-center justify-center">
                {(stats?.totalBookings || 0) === 0 ? (
                  <p className="text-sm text-slate-400">No bookings yet to chart.</p>
                ) : (
                  <Doughnut
                    data={chartData}
                    options={{
                      maintainAspectRatio: false,
                      cutout: '66%',
                      plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 10, padding: 14, font: { size: 11 } } }
                      }
                    }}
                  />
                )}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-navy-900">Recent Booking Activity</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Latest updates on your reservations</p>
                </div>
                <Link to="/bookings" className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto flex-1">
                {(stats?.recentActivity || []).length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    You have not submitted any booking requests yet.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="pb-2.5 pr-4">Reference</th>
                        <th className="pb-2.5 pr-4">Hall &amp; Event</th>
                        <th className="pb-2.5 pr-4">Date &amp; Time</th>
                        <th className="pb-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {stats.recentActivity.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-navy-900">{item.booking_code}</td>
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-navy-900 text-xs sm:text-sm">{item.event_title}</p>
                            <p className="text-xs text-slate-500">{item.hall_name}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                            {item.event_date} • {item.start_time}–{item.end_time}
                          </td>
                          <td className="py-3">
                            <StatusBadge status={item.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Grid: Hall Availability Overview + Recent Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-navy-900">Hall Availability Overview</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Featured municipal and neighborhood halls</p>
                </div>
                <Link to="/halls" className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                  Explore all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {halls.map((hall) => (
                  <Link
                    key={hall.id}
                    to={`/halls/${hall.id}`}
                    className="group p-4 rounded-xl border border-slate-200 hover:border-teal-500 hover:shadow-sm transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-sm text-navy-900 group-hover:text-teal-700 transition-colors">
                          {hall.name}
                        </h4>
                        <StatusBadge status={hall.availability_status} />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        {hall.location}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-600 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        Up to {hall.capacity}
                      </span>
                      <span className="font-bold text-navy-900">{formatINR(hall.hourly_rate)}/hr</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <div className="flex items-center gap-2 mb-4">
                <Bell className="w-4 h-4 text-teal-600" />
                <h3 className="text-base font-bold text-navy-900">Recent Notifications</h3>
              </div>
              <div className="space-y-3">
                {notifications.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">No recent notifications.</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-xs font-bold text-navy-900">{n.title}</p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
