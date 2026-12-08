import React from 'react';
import { Database, Clock, ShieldCheck, ExternalLink, Activity } from 'lucide-react';

export default function Footer({ summary }) {
  const lastUpdated = summary?.last_updated || 'Loading...';
  const targetDate = summary?.target_date || 'Tomorrow';
  const isLive = summary?.is_live;
  const sources = [
    { name: 'CPCB & DPCC', desc: 'Continuous Ambient Air Quality Monitoring (CAAQMS)', url: 'https://cpcb.nic.in' },
    { name: 'OpenAQ Platform', desc: 'Aggregated ground sensor telemetry', url: 'https://openaq.org' },
    { name: 'Open-Meteo & ECMWF ERA5', desc: 'Planetary boundary layer, wind vector & temperature inversion', url: 'https://open-meteo.com' },
    { name: 'NASA FIRMS', desc: 'VIIRS/MODIS active thermal fire hotspot detection (Punjab/Haryana stubble)', url: 'https://firms.modaps.eosdis.nasa.gov' },
  ];

  return (
    <footer className="mt-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* Status bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-8 border-b border-slate-200 dark:border-slate-800 gap-4">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Operational Cycle: Forecast generated for <strong className="text-slate-900 dark:text-slate-100">Tomorrow ({targetDate})</strong></span>
          </div>

          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
              isLive
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                : 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
            }`}>
              <span className={`w-2 h-2 rounded-full animate-pulse ${isLive ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
              {isLive ? 'API Status: Live Daily Feed' : 'API Status: Local Cache'}
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Last updated: <span className="font-mono font-medium">{lastUpdated}</span>
            </span>
          </div>
        </div>

        {/* Data Sources Grid */}
        <div className="pt-8">
          <div className="flex items-center gap-2 mb-4">
            <Database className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
              Authoritative Data Ingestion Sources
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {sources.map((src, idx) => (
              <a
                key={idx}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-sky-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700 transition-all text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-sky-400">
                    {src.name}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-500 transition-colors" />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {src.desc}
                </p>
              </a>
            ))}
          </div>
        </div>

        {/* Bottom Attribution */}
        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-600" />
            <span>
              Smart India Hackathon (SIH26082) • Prototype developed for the Ministry of Earth Sciences (MoES)
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span>AQI Scale compliant with CPCB National Standards</span>
            <span>•</span>
            <span className={`font-semibold ${isLive ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
              {isLive ? 'Live Open-Meteo Daily Feed' : 'Demo Evaluation Release'}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
