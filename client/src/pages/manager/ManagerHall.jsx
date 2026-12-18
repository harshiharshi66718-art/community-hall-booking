import React, { useEffect, useState } from 'react';
import { Plus, Pencil, MapPin, Users } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import HallModal from '../../components/HallModal';
import { apiRequest } from '../../api/client';
import { formatINR } from '../../utils/currency';
import { useToast } from '../../context/ToastContext';

export default function ManagerHall() {
  const { addToast } = useToast();
  const [halls, setHalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHall, setEditingHall] = useState(null);

  const loadHalls = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/halls/manager/mine');
      setHalls(res.halls || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadHalls(); }, []);

  const handleAvailability = async (hallId, availability_status) => {
    try {
      await apiRequest(`/halls/${hallId}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ availability_status })
      });
      addToast(`Hall marked as ${availability_status}.`, 'success');
      loadHalls();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <Layout title="My Community Hall" subtitle="Manage your hall details, photos, pricing, amenities, and availability">
      <div className="mb-6 flex justify-end">
        <button
          onClick={() => { setEditingHall(null); setModalOpen(true); }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Community Hall
        </button>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : halls.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="font-bold text-navy-900">No Community Hall Linked Yet</p>
          <p className="text-xs text-slate-500 mt-1">Click "Add Community Hall" to submit your venue for listing.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {halls.map((hall) => (
            <div key={hall.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden flex flex-col">
              <div className="relative h-52 bg-navy-900">
                <img src={hall.images?.[0] || '/uploads/halls/grand-civic.svg'} alt={hall.name} className="w-full h-full object-cover" />
                <div className="absolute top-3 right-3 flex gap-2">
                  <StatusBadge status={hall.approval_status} />
                  <StatusBadge status={hall.availability_status} />
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="text-lg font-bold text-navy-900">{hall.name}</h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" /> {hall.location} — {hall.address}
                </p>
                <p className="mt-3 text-xs text-slate-600 leading-relaxed">{hall.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
                  <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {hall.capacity} Guests</span>
                  <span className="font-bold text-navy-900">{formatINR(hall.hourly_rate)}/hr • {formatINR(hall.daily_rate)}/day</span>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <select
                    value={hall.availability_status}
                    onChange={(e) => handleAvailability(hall.id, e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-slate-50"
                  >
                    <option value="Available">Available</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Unavailable">Temporarily Unavailable</option>
                  </select>
                  <button
                    onClick={() => { setEditingHall(hall); setModalOpen(true); }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit Details &amp; Photos
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <HallModal open={modalOpen} hall={editingHall} onClose={() => setModalOpen(false)} onSaved={loadHalls} />
    </Layout>
  );
}
