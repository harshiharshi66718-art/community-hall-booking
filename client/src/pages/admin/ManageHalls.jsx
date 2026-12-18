import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, MapPin, Users, Search } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import HallModal from '../../components/HallModal';
import ConfirmDialog from '../../components/ConfirmDialog';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/currency';

export default function ManageHalls() {
  const { addToast } = useToast();
  const [halls, setHalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHall, setEditingHall] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadHalls = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ includeAll: 'true' });
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest(`/halls?${params.toString()}`);
      setHalls(res.halls || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleApproval = async (hallId, approval_status) => {
    try {
      await apiRequest(`/halls/${hallId}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ approval_status })
      });
      addToast(`Hall listing ${approval_status.toLowerCase()}.`, 'success');
      loadHalls();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadHalls, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const handleAvailabilityChange = async (hallId, newStatus) => {
    try {
      await apiRequest(`/halls/${hallId}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ availability_status: newStatus })
      });
      addToast(`Availability updated to ${newStatus}.`, 'success');
      loadHalls();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/halls/${deleteTarget.id}`, { method: 'DELETE' });
      addToast(`${deleteTarget.name} deleted.`, 'info');
      setDeleteTarget(null);
      loadHalls();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout
      title="Manage Community Halls"
      subtitle="Add new venues, upload photographs, edit details, and control availability"
    >
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search halls by name or location..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
        </div>
        <button
          onClick={() => { setEditingHall(null); setModalOpen(true); }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add New Hall
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {halls.map((hall) => (
            <div
              key={hall.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden flex flex-col"
            >
              <div className="relative h-44 bg-navy-900">
                <img
                  src={hall.images?.[0] || '/uploads/halls/grand-civic.svg'}
                  alt={hall.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3 flex gap-1.5">
                  {hall.approval_status !== 'Approved' && <StatusBadge status={hall.approval_status} />}
                  <StatusBadge status={hall.availability_status} />
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col">
                <h3 className="text-base font-bold text-navy-900">{hall.name}</h3>
                {hall.manager_name && (
                  <p className="text-[11px] text-teal-700 font-semibold mt-0.5">Managed by: {hall.manager_name}</p>
                )}
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" />
                  {hall.location}
                </p>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {hall.capacity} Guests
                  </span>
                  <span className="font-bold text-navy-900">
                    {formatINR(hall.hourly_rate)}/hr • {formatINR(hall.daily_rate)}/day
                  </span>
                </div>

                {hall.approval_status === 'Pending' && (
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => handleApproval(hall.id, 'Approved')} className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
                      Approve Listing
                    </button>
                    <button onClick={() => handleApproval(hall.id, 'Rejected')} className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
                      Reject
                    </button>
                  </div>
                )}

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <select
                    value={hall.availability_status}
                    onChange={(e) => handleAvailabilityChange(hall.id, e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-slate-50 text-navy-900"
                    aria-label="Availability status"
                  >
                    <option value="Available">Available</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Unavailable">Unavailable</option>
                  </select>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => { setEditingHall(hall); setModalOpen(true); }}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-navy-900 hover:bg-slate-50"
                      title="Edit hall"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(hall)}
                      className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Delete hall"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <HallModal
        open={modalOpen}
        hall={editingHall}
        onClose={() => setModalOpen(false)}
        onSaved={loadHalls}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Community Hall"
        message={`Deleting "${deleteTarget?.name}" will permanently remove the venue and its associated booking records. Continue?`}
        confirmLabel="Delete Hall"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </Layout>
  );
}
