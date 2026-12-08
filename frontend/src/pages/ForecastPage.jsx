import React, { useState, useEffect } from 'react';
import {
  Wind,
  TrendingUp,
  TrendingDown,
  Minus,
  MapPin,
  Calendar,
  AlertTriangle,
  ChevronDown,
  Sparkles,
  Gauge,
  Activity,
  Droplets,
  Layers,
  RefreshCw
} from 'lucide-react';
import AqiBadge from '../components/AqiBadge';
import AlertBanner from '../components/AlertBanner';
import ConfidenceLineChart from '../components/ConfidenceLineChart';
import { getBandDetails } from '../utils/aqiUtils';
import { fetchForecast, fetchHistory, fetchSummary, refreshLiveData, HAS_LIVE_BACKEND } from '../api/dataService';

export default function ForecastPage({ initialStation, onNavigateAdvisory, onNavigateMap, onSummaryLoaded }) {
  const [forecasts, setForecasts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [historyDict, setHistoryDict] = useState({});
  const [selectedStation, setSelectedStation] = useState(initialStation || 'All Delhi NCR (City-Wide Average)');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialStation) {
      setSelectedStation(initialStation);
    }
  }, [initialStation]);

  async function loadData(showLoader = true) {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const [fRes, sRes, hRes] = await Promise.all([
        fetchForecast(),
        fetchSummary(),
        fetchHistory()
      ]);

      if (fRes.error) throw new Error(fRes.error);
      setForecasts(fRes.data || []);
      setSummary(sRes.data || null);
      if (onSummaryLoaded && sRes.data) {
        onSummaryLoaded(sRes.data);
      }
      setHistoryDict(hRes.data || {});
    } catch (err) {
      console.error('Failed to load forecast data', err);
      setError('Unable to fetch forecast data from the server. Showing offline estimates.');
    } finally {
      if (showLoader) setLoading(false);
    }
  }

  useEffect(() => {
    loadData(true);
  }, []);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setRefreshNote(null);
    try {
      const res = await refreshLiveData();
      await loadData(false);
      setRefreshNote({
        type: 'ok',
        text: `Updated: ${res?.last_updated || 'just now'}`
      });
    } catch (err) {
      console.error('Live refresh failed', err);
      const isRateLimit = String(err.message || '').includes('429');
      setRefreshNote({
        type: 'err',
        text: isRateLimit
          ? 'Open-Meteo rate limit on shared cloud IP. Try again in ~1 min.'
          : `Refresh failed: ${err.message}`
      });
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 flex flex-col items-center justify-center min-h-[500px]">
        <div className="w-12 h-12 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-600 dark:text-slate-300 font-semibold text-lg">
          Loading Delhi NCR Air Quality Forecasts...
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Ingesting ground sensor streams and weather model predictions
        </p>
      </div>
    );
  }

  if (error && forecasts.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center max-w-xl mx-auto">
          <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-red-800 dark:text-red-200">Unable to Load Forecasts</h3>
          <p className="text-sm text-red-600 dark:text-red-400 mt-1">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  // Determine current active item (selected station or city-wide average)
  const isCityWide = selectedStation === 'All Delhi NCR (City-Wide Average)';
  
  let currentItem = null;
  let currentHistory = [];

  if (isCityWide) {
    // Compute average item
    if (forecasts.length > 0) {
      const avgPred = Math.round(forecasts.reduce((a, b) => a + b.predicted_aqi, 0) / forecasts.length);
      const avgToday = Math.round(forecasts.reduce((a, b) => a + b.today_aqi, 0) / forecasts.length);
      const avgLower = Math.round(forecasts.reduce((a, b) => a + b.lower, 0) / forecasts.length);
      const avgUpper = Math.round(forecasts.reduce((a, b) => a + b.upper, 0) / forecasts.length);
      const avgPm25 = Number((forecasts.reduce((a, b) => a + b.pm25, 0) / forecasts.length).toFixed(1));
      const avgPm10 = Number((forecasts.reduce((a, b) => a + b.pm10, 0) / forecasts.length).toFixed(1));
      const avgNo2 = Number((forecasts.reduce((a, b) => a + b.no2, 0) / forecasts.length).toFixed(1));
      const avgO3 = Number((forecasts.reduce((a, b) => a + b.o3, 0) / forecasts.length).toFixed(1));
      const avgCo = Number((forecasts.reduce((a, b) => a + b.co, 0) / forecasts.length).toFixed(2));
      const avgSo2 = Number((forecasts.reduce((a, b) => a + b.so2, 0) / forecasts.length).toFixed(1));

      currentItem = {
        station: 'All Delhi NCR (City-Wide Average)',
        date: forecasts[0]?.date || '2026-12-01',
        predicted_aqi: avgPred,
        today_aqi: avgToday,
        lower: avgLower,
        upper: avgUpper,
        band: summary?.city_band || 'Very Poor',
        pm25: avgPm25,
        pm10: avgPm10,
        no2: avgNo2,
        o3: avgO3,
        co: avgCo,
        so2: avgSo2
      };

      // Aggregate history across all stations for city-wide line
      const stationNames = Object.keys(historyDict);
      if (stationNames.length > 0) {
        const firstHist = historyDict[stationNames[0]] || [];
        currentHistory = firstHist.map((h, i) => {
          let daySum = 0;
          let count = 0;
          stationNames.forEach(st => {
            if (historyDict[st] && historyDict[st][i]) {
              daySum += historyDict[st][i].aqi;
              count++;
            }
          });
          return {
            date: h.date,
            aqi: count > 0 ? Math.round(daySum / count) : h.aqi
          };
        });
      }
    }
  } else {
    currentItem = forecasts.find(f => f.station === selectedStation) || forecasts[0];
    currentHistory = historyDict[currentItem?.station] || [];
  }

  const bandDetails = getBandDetails(currentItem?.band || currentItem?.predicted_aqi);
  const aqiChange = (currentItem?.predicted_aqi || 0) - (currentItem?.today_aqi || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Alert Banner if high pollution exists */}
      <AlertBanner summary={summary} onNavigateAdvisory={onNavigateAdvisory} />

      {/* Main Forecast Top Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        {/* City-Wide / Station Tomorrow Card (Col 1-5) */}
        <div
          className="lg:col-span-5 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden transition-all flex flex-col justify-between"
          style={{
            background: `linear-gradient(135deg, ${bandDetails.color}ee, ${bandDetails.darkColor} 95%)`
          }}
        >
          {/* Subtle background graphic */}
          <div className="absolute -top-12 -right-12 opacity-15 pointer-events-none">
            <Gauge className="w-64 h-64" />
          </div>

          <div className="relative z-10">
            {/* Header: Date and Badge */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur text-xs font-semibold">
                <Calendar className="w-3.5 h-3.5" />
                <span>Tomorrow • {currentItem?.date || '—'}</span>
              </div>

              <span className="px-3 py-1 rounded-full bg-white text-slate-900 text-xs font-black tracking-wider uppercase shadow-sm">
                Next-Day Forecast
              </span>
            </div>

            {/* Station Title */}
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white line-clamp-1 mb-1">
              {currentItem?.station}
            </h1>
            <p className="text-xs text-white/80 font-medium">
              Continuous Ambient Air Quality Monitoring Station (CAAQMS)
            </p>

            {/* Big AQI Number & Band */}
            <div className="my-6">
              <span className="text-xs uppercase font-bold tracking-widest text-white/75 block mb-1">
                Predicted Air Quality Index (AQI)
              </span>
              <div className="flex items-baseline gap-3">
                <span className="text-6xl sm:text-7xl font-black font-mono tracking-tighter drop-shadow-sm">
                  {currentItem?.predicted_aqi}
                </span>
                <div className="flex flex-col">
                  <span className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    {bandDetails.name}
                  </span>
                  <span className="text-xs text-white/80 font-medium">
                    National CPCB Standard
                  </span>
                </div>
              </div>

              {/* Confidence Interval pill */}
              <div className="inline-flex items-center gap-2 mt-3 px-3 py-1 rounded-lg bg-black/20 text-xs backdrop-blur">
                <span className="text-white/70">95% Confidence Bounds:</span>
                <span className="font-mono font-bold text-white">
                  {currentItem?.lower} – {currentItem?.upper} AQI
                </span>
              </div>
            </div>
          </div>

          {/* Change vs Today Footer */}
          <div className="relative z-10 pt-5 border-t border-white/20 flex items-center justify-between text-xs">
            <div>
              <span className="text-white/70 block">Today's Observed AQI</span>
              <span className="text-lg font-bold font-mono text-white">
                {currentItem?.today_aqi}
              </span>
            </div>

            <div className="text-right">
              <span className="text-white/70 block">Change vs Today</span>
              <div className="flex items-center justify-end gap-1 text-base font-black">
                {aqiChange > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-amber-200">
                    <TrendingUp className="w-4 h-4" /> +{aqiChange} (Worsening)
                  </span>
                ) : aqiChange < 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-emerald-200">
                    <TrendingDown className="w-4 h-4" /> {aqiChange} (Improving)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 text-white/90">
                    <Minus className="w-4 h-4" /> 0 (Stable)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Station Selector & Summary Info (Col 6-12) */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          {/* Station Selector Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <label htmlFor="station-select" className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                  Select Air Quality Monitoring Station
                </label>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Switch between NCR stations or city-wide aggregate
                </p>
              </div>

              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-3">
                  {HAS_LIVE_BACKEND && (
                    <button
                      onClick={handleManualRefresh}
                      disabled={refreshing}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 text-xs font-semibold border border-sky-200 dark:border-sky-800 transition-colors disabled:opacity-60"
                      title="Fetch latest real-time data from Open-Meteo"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                      <span>{refreshing ? 'Updating...' : 'Refresh Live'}</span>
                    </button>
                  )}
                  <button
                    onClick={onNavigateMap}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-700 hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>View on Map</span>
                  </button>
                </div>
                {refreshNote && (
                  <span
                    className={`text-[11px] font-medium ${
                      refreshNote.type === 'ok'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {refreshNote.text}
                  </span>
                )}
              </div>
            </div>

            <div className="relative">
              <select
                id="station-select"
                value={selectedStation}
                onChange={(e) => setSelectedStation(e.target.value)}
                className="w-full appearance-none bg-slate-50 dark:bg-slate-800/80 border-2 border-slate-200 dark:border-slate-700 rounded-2xl py-3.5 px-4 pr-10 font-bold text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 transition-all cursor-pointer shadow-inner"
              >
                <option value="All Delhi NCR (City-Wide Average)">
                  📍 All Delhi NCR (City-Wide Average) — Predicted AQI {summary?.city_predicted_aqi || 340}
                </option>
                {forecasts.map((st) => (
                  <option key={st.station} value={st.station}>
                    {st.station} — Tomorrow AQI: {st.predicted_aqi} ({st.band})
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-500">
                <ChevronDown className="w-5 h-5" />
              </div>
            </div>

            {/* Quick Station Stats Pills */}
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[10px] text-slate-400 font-semibold block uppercase">Stations Monitored</span>
                <span className="text-base font-black text-slate-800 dark:text-slate-100 font-mono">15</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[10px] text-slate-400 font-semibold block uppercase">Severe Stations</span>
                <span className="text-base font-black text-rose-600 font-mono">
                  {summary?.severe_stations_count || 0}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[10px] text-slate-400 font-semibold block uppercase">Very Poor Stations</span>
                <span className="text-base font-black text-amber-600 font-mono">
                  {summary?.very_poor_stations_count || 0}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[10px] text-slate-400 font-semibold block uppercase">Peak Hotspot</span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block" title={summary?.worst_station?.name}>
                  {summary?.worst_station?.name?.split(',')[0] || 'Jahangirpuri'}
                </span>
              </div>
            </div>
          </div>

          {/* Key Pollutants Grid for Selected Station */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  Predicted Ambient Pollutants
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Units: µg/m³ (CO in mg/m³)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {[
                { label: 'PM2.5', value: currentItem?.pm25, safe: '60 µg/m³', isCritical: currentItem?.pm25 > 120 },
                { label: 'PM10', value: currentItem?.pm10, safe: '100 µg/m³', isCritical: currentItem?.pm10 > 250 },
                { label: 'NO2', value: currentItem?.no2, safe: '80 µg/m³', isCritical: false },
                { label: 'O3', value: currentItem?.o3, safe: '100 µg/m³', isCritical: false },
                { label: 'CO', value: currentItem?.co, safe: '2.0 mg/m³', isCritical: currentItem?.co > 2.0 },
                { label: 'SO2', value: currentItem?.so2, safe: '80 µg/m³', isCritical: false },
              ].map((p) => (
                <div
                  key={p.label}
                  className={`p-3 rounded-2xl border text-center transition-all ${
                    p.isCritical
                      ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">{p.label}</span>
                  <span className={`text-lg font-black font-mono block ${p.isCritical ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100'}`}>
                    {p.value}
                  </span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">Limit: {p.safe}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Line Chart Section */}
      <div className="mb-8">
        <ConfidenceLineChart
          historyRecords={currentHistory}
          forecastItem={currentItem}
          stationName={currentItem?.station}
        />
      </div>

      {/* 15 Stations Quick Comparison Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800 gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-sky-600" />
              <span>All 15 Delhi NCR Stations Tomorrow Forecast</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ranked from highest pollution to lowest • Click any station row to inspect its trend
            </p>
          </div>

          <span className="text-xs font-semibold text-slate-500">
            Sorted by Predicted Severity
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[...forecasts]
            .sort((a, b) => b.predicted_aqi - a.predicted_aqi)
            .map((st) => {
              const bInfo = getBandDetails(st.band);
              const isSelected = selectedStation === st.station;
              const diff = st.predicted_aqi - st.today_aqi;

              return (
                <div
                  key={st.station}
                  onClick={() => setSelectedStation(st.station)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all hover:shadow-md ${
                    isSelected
                      ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/40 ring-2 ring-sky-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                      {st.station}
                    </span>
                    <AqiBadge band={st.band} size="xs" />
                  </div>

                  <div className="flex items-baseline justify-between mt-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                        {st.predicted_aqi}
                      </span>
                      <span className="text-xs text-slate-400">AQI</span>
                    </div>

                    <div className="text-right text-xs">
                      {diff > 0 ? (
                        <span className="text-rose-600 font-semibold flex items-center gap-0.5">
                          <TrendingUp className="w-3 h-3" /> +{diff}
                        </span>
                      ) : diff < 0 ? (
                        <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                          <TrendingDown className="w-3 h-3" /> {diff}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-semibold flex items-center gap-0.5">
                          <Minus className="w-3 h-3" /> 0
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    <span>PM2.5: <strong className="text-slate-700 dark:text-slate-200">{st.pm25}</strong></span>
                    <span>PM10: <strong className="text-slate-700 dark:text-slate-200">{st.pm10}</strong></span>
                    <span>NO2: <strong className="text-slate-700 dark:text-slate-200">{st.no2}</strong></span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
