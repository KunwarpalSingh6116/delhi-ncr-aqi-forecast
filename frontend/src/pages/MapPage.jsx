import React, { useState, useEffect } from 'react';
import { MapPin, Filter, AlertTriangle, Search, Flame, Wind, Activity } from 'lucide-react';
import StationMap from '../components/StationMap';
import AqiBadge from '../components/AqiBadge';
import { fetchForecast, fetchSummary } from '../api/dataService';
import { getBandDetails } from '../utils/aqiUtils';

export default function MapPage({ onSelectStation }) {
  const [stations, setStations] = useState([]);
  const [summary, setSummary] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [fRes, sRes] = await Promise.all([
          fetchForecast(),
          fetchSummary()
        ]);
        setStations(fRes.data || []);
        setSummary(sRes.data || null);
      } catch (err) {
        console.error('Failed to load stations for map', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const searchedStations = stations.filter(s =>
    s.station.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const severeStations = stations.filter(s => s.band === 'Severe');
  const veryPoorStations = stations.filter(s => s.band === 'Very Poor');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Title & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-6 h-6 text-sky-600 dark:text-sky-400" />
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Delhi NCR Station Geospatial Map
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time geospatial layout of 15 CAAQMS monitoring stations with predicted next-day AQI
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search station or locality..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Main Map Component */}
      <div className="mb-8">
        <StationMap
          stations={searchedStations}
          onSelectStation={onSelectStation}
        />
      </div>

      {/* Hotspots & Stations Overview Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hotspots Card */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Flame className="w-5 h-5 text-rose-600" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Identified Pollution Hotspots
            </h3>
          </div>

          <div className="space-y-3">
            {severeStations.map(st => (
              <div
                key={st.station}
                onClick={() => onSelectStation && onSelectStation(st.station)}
                className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 cursor-pointer hover:shadow transition-all"
              >
                <div className="flex items-start justify-between">
                  <span className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                    {st.station}
                  </span>
                  <AqiBadge band={st.band} size="xs" />
                </div>
                <div className="flex items-center justify-between mt-2 text-xs">
                  <span className="text-rose-700 dark:text-rose-400 font-mono font-bold">
                    Predicted AQI: {st.predicted_aqi}
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    PM2.5: {st.pm25} µg/m³
                  </span>
                </div>
              </div>
            ))}

            {veryPoorStations.slice(0, 3).map(st => (
              <div
                key={st.station}
                onClick={() => onSelectStation && onSelectStation(st.station)}
                className="p-3.5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 cursor-pointer hover:shadow transition-all"
              >
                <div className="flex items-start justify-between">
                  <span className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                    {st.station}
                  </span>
                  <AqiBadge band={st.band} size="xs" />
                </div>
                <div className="flex items-center justify-between mt-2 text-xs">
                  <span className="text-amber-700 dark:text-amber-400 font-mono font-bold">
                    Predicted AQI: {st.predicted_aqi}
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    PM2.5: {st.pm25} µg/m³
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Complete Station List Table */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors overflow-hidden">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-sky-600" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                All CAAQMS Stations Telemetry
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Showing {searchedStations.length} of {stations.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3">Station</th>
                  <th className="py-2.5 px-3">Band</th>
                  <th className="py-2.5 px-3 text-right">Tomorrow AQI</th>
                  <th className="py-2.5 px-3 text-right">Today AQI</th>
                  <th className="py-2.5 px-3 text-right">PM2.5</th>
                  <th className="py-2.5 px-3 text-right">PM10</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {searchedStations.map((st) => (
                  <tr
                    key={st.station}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200 max-w-[180px] truncate" title={st.station}>
                      {st.station}
                    </td>
                    <td className="py-3 px-3">
                      <AqiBadge band={st.band} size="xs" />
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {st.predicted_aqi}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-500">
                      {st.today_aqi}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                      {st.pm25}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                      {st.pm10}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => onSelectStation && onSelectStation(st.station)}
                        className="px-2.5 py-1 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 hover:bg-sky-100 font-semibold text-[11px] transition-colors"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
