import React, { useEffect, useState } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';

const DEFAULT_FACILITIES = [
  'Central AC',
  '4K Projector',
  'Sound System',
  'Wi-Fi',
  'Parking',
  'Stage Lighting',
  'Wheelchair Access',
  'Catering Pantry',
  'Green Rooms'
];

export default function HallModal({ open, hall, onClose, onSaved }) {
  const { addToast } = useToast();
  const isEdit = Boolean(hall);

  const [form, setForm] = useState({
    name: '',
    location: '',
    address: '',
    capacity: '150',
    hourly_rate: '2000',
    daily_rate: '14000',
    availability_status: 'Available',
    description: ''
  });
  const [facilities, setFacilities] = useState(['Central AC', 'Wi-Fi', 'Parking']);
  const [existingImages, setExistingImages] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setNewFiles([]);
    if (hall) {
      setForm({
        name: hall.name || '',
        location: hall.location || '',
        address: hall.address || '',
        capacity: String(hall.capacity || 100),
        hourly_rate: String(hall.hourly_rate || 1500),
        daily_rate: String(hall.daily_rate || 10000),
        availability_status: hall.availability_status || 'Available',
        description: hall.description || ''
      });
      setFacilities(hall.facilities || []);
      setExistingImages(hall.images || []);
    } else {
      setForm({
        name: '',
        location: '',
        address: '',
        capacity: '150',
        hourly_rate: '2000',
        daily_rate: '14000',
        availability_status: 'Available',
        description: ''
      });
      setFacilities(['Central AC', 'Wi-Fi', 'Parking']);
      setExistingImages([]);
    }
  }, [open, hall]);

  if (!open) return null;

  const toggleFacility = (fac) => {
    setFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    setNewFiles((prev) => [...prev, ...files].slice(0, 5));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.location.trim() || !form.address.trim() || !form.description.trim()) {
      return setError('Please fill in all required venue fields.');
    }

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    fd.append('facilities', JSON.stringify(facilities));
    if (isEdit) {
      fd.append('existing_images', JSON.stringify(existingImages));
    }
    newFiles.forEach((file) => fd.append('photos', file));

    setSubmitting(true);
    try {
      if (isEdit) {
        await apiRequest(`/halls/${hall.id}`, { method: 'PUT', body: fd });
        addToast('Hall updated successfully.', 'success');
      } else {
        await apiRequest('/halls', { method: 'POST', body: fd });
        addToast('New community hall added.', 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save community hall.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-xs p-4 sm:p-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden animate-fade-in">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy-900">
            {isEdit ? `Edit Hall: ${hall.name}` : 'Add New Community Hall'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hall Name *</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Oakwood Civic Hall"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location / District *</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g., Central District"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Street Address *</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="120 Civic Plaza, Central District"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity *</label>
              <input
                type="number"
                min="1"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hourly (₹)*</label>
              <input
                type="number"
                min="1"
                value={form.hourly_rate}
                onChange={(e) => setForm({ ...form, hourly_rate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Daily (₹)*</label>
              <input
                type="number"
                min="1"
                value={form.daily_rate}
                onChange={(e) => setForm({ ...form, daily_rate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Availability</label>
              <select
                value={form.availability_status}
                onChange={(e) => setForm({ ...form, availability_status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Available">Available</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
            <textarea
              rows="3"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the hall layout, acoustics, and ideal event types..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Facilities</label>
            <div className="flex flex-wrap gap-2">
              {DEFAULT_FACILITIES.map((fac) => {
                const selected = facilities.includes(fac);
                return (
                  <button
                    type="button"
                    key={fac}
                    onClick={() => toggleFacility(fac)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                      selected
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {fac}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Hall Photographs (JPG, PNG, WEBP, SVG)
            </label>
            <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50 cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-teal-600 mb-1" />
              <span className="text-xs font-semibold text-slate-700">Click to upload hall photos</span>
              <span className="text-[11px] text-slate-400">Up to 5 images, max 5MB each</span>
              <input type="file" multiple accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>

            {(existingImages.length > 0 || newFiles.length > 0) && (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {existingImages.map((img, i) => (
                  <div key={`ex-${i}`} className="relative w-20 h-16 rounded-lg overflow-hidden border border-slate-200">
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setExistingImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 p-0.5 rounded bg-rose-600 text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {newFiles.map((file, i) => (
                  <div key={`new-${i}`} className="relative w-20 h-16 rounded-lg overflow-hidden border border-teal-300">
                    <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setNewFiles((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 p-0.5 rounded bg-rose-600 text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-white"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Hall'}
          </button>
        </div>
      </div>
    </div>
  );
}
