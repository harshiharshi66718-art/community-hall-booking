import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, User, Mail, Phone, Building } from 'lucide-react';
import Layout from '../../components/Layout';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ManageUsers() {
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    apiRequest('/users')
      .then((res) => setUsers(res.users || []))
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = users.filter((u) => {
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
      title="Registered Users"
      subtitle="Directory of community organizers and system administrators"
    >
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name, email, or organization..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
        </div>
        <span className="text-xs font-semibold text-slate-500">
          Total Accounts: <strong className="text-navy-900">{filtered.length}</strong>
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">User</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Organization</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Bookings</th>
                <th className="py-3.5 px-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-slate-400">Loading users...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-slate-500">No users match your search.</td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-navy-900/10 text-navy-900 font-bold text-xs flex items-center justify-center shrink-0">
                          {u.full_name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-semibold text-navy-900 text-xs sm:text-sm">{u.full_name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-400" />{u.email}</p>
                      <p className="flex items-center gap-1.5 mt-0.5"><Phone className="w-3.5 h-3.5 text-slate-400" />{u.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {u.organization ? (
                        <span className="flex items-center gap-1.5"><Building className="w-3.5 h-3.5 text-teal-600" />{u.organization}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-navy-900 text-white text-xs font-semibold">
                          <ShieldCheck className="w-3 h-3 text-teal-400" /> Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-xs font-semibold">
                          <User className="w-3 h-3" /> User
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-bold text-navy-900">{u.total_bookings}</span>
                      <span className="text-slate-400"> ({u.approved_bookings || 0} approved)</span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(u.created_at).toLocaleDateString()}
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
