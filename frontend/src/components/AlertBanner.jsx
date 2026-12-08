import React from 'react';
import { AlertTriangle, ArrowRight, ShieldAlert, Users, Bell } from 'lucide-react';

export default function AlertBanner({ summary, onNavigateAdvisory }) {
  if (!summary || !summary.has_high_pollution_alert) {
    return null;
  }

  const { severe_stations_count, very_poor_stations_count, worst_station } = summary;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-rose-900 via-red-800 to-rose-950 text-white shadow-xl shadow-red-950/20 border-2 border-red-500/40 mb-8 p-5 sm:p-6 transition-all animate-in fade-in slide-in-from-top-4">
      {/* Background visual motif */}
      <div className="absolute -right-8 -bottom-8 opacity-10 pointer-events-none">
        <ShieldAlert className="w-56 h-56" />
      </div>

      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-red-500/30 rounded-xl border border-red-400/40 text-red-200 flex-shrink-0 animate-pulse">
            <AlertTriangle className="w-7 h-7 text-amber-300" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-red-600 text-white uppercase tracking-wider shadow">
                Preemptive Air Quality Alert
              </span>
              <span className="text-xs font-semibold text-rose-200">
                Action Required Tomorrow
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
              Elevated Pollution Alert: {severe_stations_count > 0 ? `${severe_stations_count} Station(s) Forecasted in SEVERE Band` : `${very_poor_stations_count} Station(s) Forecasted in VERY POOR Band`}
            </h2>

            <p className="mt-1 text-sm text-rose-100/90 max-w-2xl leading-relaxed">
              Ground sensor models forecast severe atmospheric inversion across Delhi NCR. 
              Hotspot peak: <strong className="text-white underline">{worst_station?.name || 'Jahangirpuri'}</strong> is predicted at AQI <strong className="text-amber-300 font-mono text-base">{worst_station?.predicted_aqi}</strong> ({worst_station?.band}). 
              Schools, elderly individuals, and outdoor personnel must enact preemptive safeguards.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-end flex-shrink-0">
          <button
            onClick={onNavigateAdvisory}
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-rose-50 text-rose-900 font-bold text-sm shadow-lg hover:shadow-xl transition-all hover:scale-105 active:scale-95"
          >
            <span>Read Preemptive Advisory</span>
            <ArrowRight className="w-4 h-4 text-rose-700" />
          </button>
        </div>
      </div>
    </div>
  );
}
