import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, User, Mail, Phone, Building, CheckCircle2, XCircle } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ManageUsers() {
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('All');

  const loadUsers = () => {
    setLoading(true);
    apiRequest('/users')
      .then((res) => setUsers(res.users || []))
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadUsers(); }, []);

  const handleStatusChange = async (userId, account_status) => {
    try {
      await apiRequest(`/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ account_status })
      });
      addToast(`Account status updated to ${account_status}.`, 'success');
      loadUsers();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const filtered = users.filter((u) => {
    if (tab === 'Customers' && u.role !== 'user') return false;
    if (tab === 'Managers' && u.role !== 'manager') return false;
    if (tab === 'Pending Managers' && !(u.role === 'manager' && u.account_status === 'Pending')) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.organization || '').toLowerCase().includes(q)
    );
  });

  return (
    <Layout
      title="Users & Hall Managers"
      subtitle="Manage registered customers, approve pending hall managers, and control account access"
    >
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Customers', 'Managers', 'Pending Managers'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === t ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or hall..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">User</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Activity</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr><td colSpan="6" className="py-10 text-center text-slate-400">Loading accounts...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan="6" className="py-10 text-center text-slate-500">No accounts match your filter.</td></tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-navy-900 text-xs sm:text-sm">{u.full_name}</p>
                      {u.organization && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building className="w-3 h-3 text-teal-600" /> {u.organization}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-400" />{u.email}</p>
                      <p className="flex items-center gap-1.5 mt-0.5"><Phone className="w-3.5 h-3.5 text-slate-400" />{u.phone}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-navy-900 text-white text-xs font-semibold">
                          <ShieldCheck className="w-3 h-3 text-teal-400" /> Admin
                        </span>
                      ) : u.role === 'manager' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-xs font-semibold">
                          <Building className="w-3 h-3" /> Manager
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-xs font-semibold">
                          <User className="w-3 h-3" /> User
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={u.account_status === 'Active' ? 'Approved' : u.account_status === 'Deactivated' ? 'Cancelled' : u.account_status} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {u.role === 'manager' ? `${u.managed_halls_count || 0} hall(s)` : `${u.total_bookings || 0} bookings`}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {u.role === 'manager' && u.account_status === 'Pending' && (
                        <div className="inline-flex gap-1.5">
                          <button onClick={() => handleStatusChange(u.id, 'Active')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white text-xs font-semibold border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button onClick={() => handleStatusChange(u.id, 'Rejected')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-semibold border border-rose-200">
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                      {u.role === 'manager' && u.account_status === 'Active' && (
                        <button onClick={() => handleStatusChange(u.id, 'Deactivated')} className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold">
                          Deactivate
                        </button>
                      )}
                      {u.role === 'manager' && u.account_status === 'Deactivated' && (
                        <button onClick={() => handleStatusChange(u.id, 'Active')} className="px-2.5 py-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold">
                          Activate
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
