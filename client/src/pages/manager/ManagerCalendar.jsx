import React, { useEffect, useState } from 'react';
import { Calendar, Lock, Trash2 } from 'lucide-react';
import Layout from '../../components/Layout';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ManagerCalendar() {
  const { addToast } = useToast();
  const [halls, setHalls] = useState([]);
  const [selectedHallId, setSelectedHallId] = useState('');
  const [blockedDates, setBlockedDates] = useState([]);
  const [approvedSlots, setApprovedSlots] = useState([]);
  const [dateInput, setDateInput] = useState('');
  const [reason, setReason] = useState('Maintenance / Private Closure');

  useEffect(() => {
    apiRequest('/halls/manager/mine').then((res) => {
      const list = res.halls || [];
      setHalls(list);
      if (list.length > 0) setSelectedHallId(String(list[0].id));
    });
  }, []);

  const loadHallSchedule = async (hallId) => {
    if (!hallId) return;
    const res = await apiRequest(`/halls/${hallId}`);
    setBlockedDates(res.blockedDates || []);
    setApprovedSlots(res.upcomingApprovedSlots || []);
  };

  useEffect(() => {
    loadHallSchedule(selectedHallId);
  }, [selectedHallId]);

  const handleBlock = async (e) => {
    e.preventDefault();
    if (!dateInput || !selectedHallId) return;
    try {
      await apiRequest(`/halls/${selectedHallId}/blocked-dates`, {
        method: 'POST',
        body: JSON.stringify({ blocked_date: dateInput, reason })
      });
      addToast(`Blocked ${dateInput} successfully.`, 'success');
      setDateInput('');
      loadHallSchedule(selectedHallId);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleUnblock = async (dateId) => {
    try {
      await apiRequest(`/halls/${selectedHallId}/blocked-dates/${dateId}`, { method: 'DELETE' });
      addToast('Date unblocked.', 'info');
      loadHallSchedule(selectedHallId);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <Layout title="Availability Calendar" subtitle="View upcoming reservations and block dates manually for maintenance or special closures">
      {halls.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Add a community hall first to manage its availability calendar.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
            <h3 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
              <Lock className="w-4 h-4 text-teal-600" /> Block a Date Manually
            </h3>
            <form onSubmit={handleBlock} className="space-y-4">
              {halls.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Select Hall</label>
                  <select value={selectedHallId} onChange={(e) => setSelectedHallId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                    {halls.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date to Block *</label>
                <input type="date" min={new Date().toISOString().slice(0, 10)} value={dateInput} onChange={(e) => setDateInput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold">
                Block Date
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900 mb-3">Manually Blocked Dates</h3>
              {blockedDates.length === 0 ? (
                <p className="text-xs text-slate-500">No dates manually blocked.</p>
              ) : (
                <div className="space-y-2">
                  {blockedDates.map((d) => (
                    <div key={d.id} className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-100 text-xs">
                      <div>
                        <span className="font-bold text-navy-900">{d.blocked_date}</span>
                        <span className="text-slate-600 ml-2">— {d.reason}</span>
                      </div>
                      <button onClick={() => handleUnblock(d.id)} className="text-rose-600 hover:text-rose-800 p-1"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
              <h3 className="text-base font-bold text-navy-900 mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-teal-600" /> Upcoming Approved Reservations
              </h3>
              {approvedSlots.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming approved reservations.</p>
              ) : (
                <div className="space-y-2">
                  {approvedSlots.map((s) => (
                    <div key={s.id} className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-100 text-xs">
                      <span className="font-bold text-navy-900">{s.event_date} ({s.start_time}–{s.end_time})</span>
                      <span className="text-teal-800 font-medium">{s.event_title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
