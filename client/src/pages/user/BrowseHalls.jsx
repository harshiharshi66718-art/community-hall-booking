import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Users, SlidersHorizontal, ArrowRight, Building2 } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { formatINR } from '../../utils/currency';

const FACILITY_OPTIONS = [
  'All',
  'Central AC',
  'Projector',
  'Sound System',
  'Wi-Fi',
  'Parking',
  'Stage',
  'Wheelchair Access',
  'Catering'
];

export default function BrowseHalls() {
  const [halls, setHalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('All');
  const [facility, setFacility] = useState('All');
  const [minCapacity, setMinCapacity] = useState('');

  const fetchHalls = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (availability !== 'All') params.set('availability', availability);
      if (facility !== 'All') params.set('facility', facility);
      if (minCapacity) params.set('minCapacity', minCapacity);

      const res = await apiRequest(`/halls?${params.toString()}`);
      setHalls(res.halls || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchHalls, 200);
    return () => clearTimeout(timer);
  }, [search, availability, facility, minCapacity]);

  const resetFilters = () => {
    setSearch('');
    setAvailability('All');
    setFacility('All');
    setMinCapacity('');
  };

  return (
    <Layout
      title="Browse Community Halls"
      subtitle="Search venues by name or location and filter by availability, capacity, and facilities"
    >
      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-card mb-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by hall name, district, or address..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            >
              <option value="All">All Statuses</option>
              <option value="Available">Available Only</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={facility}
              onChange={(e) => setFacility(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            >
              {FACILITY_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f === 'All' ? 'All Facilities' : `Facility: ${f}`}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="number"
              min="0"
              value={minCapacity}
              onChange={(e) => setMinCapacity(e.target.value)}
              placeholder="Min capacity"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
        </div>

        {(search || availability !== 'All' || facility !== 'All' || minCapacity) && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
              Showing {halls.length} matching venue{halls.length === 1 ? '' : 's'}
            </span>
            <button onClick={resetFilters} className="font-semibold text-teal-600 hover:text-teal-700">
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : halls.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-card">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-navy-900">No Community Halls Found</h3>
          <p className="text-sm text-slate-500 mt-1">Try adjusting your search keywords or facility filters.</p>
          <button
            onClick={resetFilters}
            className="mt-4 px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {halls.map((hall) => (
            <div
              key={hall.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card hover:shadow-card-hover transition-all duration-200 overflow-hidden flex flex-col"
            >
              <div className="relative h-48 bg-navy-900 overflow-hidden">
                <img
                  src={hall.images?.[0] || '/uploads/halls/grand-civic.svg'}
                  alt={hall.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3">
                  <StatusBadge status={hall.availability_status} />
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-navy-900 leading-snug">{hall.name}</h3>
                </div>
                <p className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  {hall.location}
                </p>

                <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">{hall.description}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {hall.facilities.slice(0, 4).map((fac) => (
                    <span
                      key={fac}
                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium"
                    >
                      {fac}
                    </span>
                  ))}
                  {hall.facilities.length > 4 && (
                    <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-semibold">
                      +{hall.facilities.length - 4} more
                    </span>
                  )}
                </div>

                <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {hall.capacity} Guests
                    </p>
                    <p className="text-sm font-bold text-navy-900 mt-0.5">
                      {formatINR(hall.hourly_rate)}
                      <span className="text-xs font-normal text-slate-500">/hr</span>
                      <span className="text-slate-300 mx-1.5">•</span>
                      {formatINR(hall.daily_rate)}
                      <span className="text-xs font-normal text-slate-500">/day</span>
                    </p>
                  </div>

                  <Link
                    to={`/halls/${hall.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-teal-600 text-white text-xs font-semibold transition-colors"
                  >
                    Details &amp; Book
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
