import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Hospital,
  HeartHandshake,
  HardHat,
  ShieldAlert,
  AlertTriangle,
  Info,
  CheckCircle2,
  FileText,
  Printer,
  Calendar,
  Share2
} from 'lucide-react';
import { AQI_BANDS, ADVISORIES, getBandDetails } from '../utils/aqiUtils';
import { fetchSummary } from '../api/dataService';
import AqiBadge from '../components/AqiBadge';

export default function AdvisoryPage() {
  const [summary, setSummary] = useState(null);
  const [activeBand, setActiveBand] = useState('Very Poor');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSummary() {
      try {
        const res = await fetchSummary();
        if (res.data) {
          setSummary(res.data);
          if (res.data.city_band) {
            setActiveBand(res.data.city_band);
          }
        }
      } catch (err) {
        console.error('Failed to load summary in advisory', err);
      } finally {
        setLoading(false);
      }
    }
    loadSummary();
  }, []);

  const bandInfo = getBandDetails(activeBand);
  const advisories = ADVISORIES[activeBand] || ADVISORIES['Very Poor'];

  const grapStages = [
    { stage: 'Stage I: Poor (AQI 201–300)', actions: 'Anti-smog guns at construction sites, ban on diesel generator sets (non-essential), mechanical road sweeping.' },
    { stage: 'Stage II: Very Poor (AQI 301–400)', actions: 'Targeted school sports restrictions, enhanced parking fees to discourage private vehicles, synchronized traffic lights.' },
    { stage: 'Stage III: Severe (AQI 401–450)', actions: 'Closure of primary schools (Nursery–Class 5), complete ban on non-BS VI diesel vehicles, stoppage of non-critical construction work.' },
    { stage: 'Stage IV: Severe+ (AQI >450)', actions: 'Transition of all schools to online mode, ban on diesel commercial trucks entry, work-from-home mandate for 50% staff.' }
  ];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Prominent High Pollution Alert Banner */}
      {summary?.has_high_pollution_alert && (
        <div className="rounded-3xl bg-gradient-to-r from-red-950 via-rose-900 to-red-900 text-white p-6 sm:p-8 shadow-xl border-2 border-red-500/40 mb-8 relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3.5 bg-red-600/30 rounded-2xl border border-red-400/40 text-amber-300 animate-pulse">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white uppercase tracking-wider">
                    GRAP Preemptive Enforcement Notice
                  </span>
                  <span className="text-xs text-rose-200">Applicable Date: Tomorrow ({summary?.target_date || 'Next Day'})</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  High Air Pollution Advisory: {summary.severe_stations_count} Stations in Severe, {summary.very_poor_stations_count} in Very Poor
                </h1>
                <p className="mt-2 text-sm text-rose-100/90 leading-relaxed max-w-3xl">
                  Atmospheric dispersal capacity will decline significantly over Delhi NCR overnight due to calm surface winds (&lt; 4 km/h) and low inversion height. 
                  All institutional stakeholders must enact the recommended precautionary guidelines 24 hours in advance to protect vulnerable populations.
                </p>
              </div>
            </div>

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-rose-50 text-rose-950 font-bold text-sm shadow-md transition-all flex-shrink-0"
            >
              <Printer className="w-4 h-4 text-rose-800" />
              <span>Print Bulletin</span>
            </button>
          </div>
        </div>
      )}

      {/* Page Title & Band Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-sky-600 dark:text-sky-400" />
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Preemptive Public Health Advisory
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Actionable protocol for schools, hospitals, vulnerable citizens, and municipal outdoor workers
          </p>
        </div>

        {/* Band switcher pills */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700">
          <span className="text-xs font-bold text-slate-400 px-2 hidden sm:inline">Inspect Band:</span>
          {AQI_BANDS.map((b) => {
            const isSelected = activeBand.toLowerCase() === b.name.toLowerCase();
            return (
              <button
                key={b.name}
                onClick={() => setActiveBand(b.name)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? 'shadow-md text-white scale-105'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
                style={{
                  backgroundColor: isSelected ? b.color : 'transparent',
                }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.color }} />
                <span>{b.name}</span>
                {summary?.city_band === b.name && (
                  <span className="text-[10px] bg-black/20 px-1.5 py-0.2 rounded font-mono">Forecast</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Band Health Guidance Banner */}
      <div
        className="rounded-3xl p-6 sm:p-7 text-white shadow-lg mb-8 transition-all"
        style={{
          background: `linear-gradient(135deg, ${bandInfo.color}ee, ${bandInfo.darkColor})`
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs uppercase font-extrabold tracking-widest text-white/80">
                Advisory Protocol Level
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-white/20 backdrop-blur text-xs font-bold font-mono">
                CPCB {bandInfo.min}–{bandInfo.max}
              </span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-black">
              {bandInfo.name} Air Quality Protocol
            </h3>
            <p className="mt-2 text-sm text-white/90 max-w-3xl leading-relaxed">
              {bandInfo.impact}
            </p>
          </div>

          <div className="flex flex-col items-end flex-shrink-0">
            <span className="text-xs text-white/70">Regulatory GRAP Trigger:</span>
            <span className="text-lg font-black text-white mt-0.5">{bandInfo.grapStage}</span>
          </div>
        </div>
      </div>

      {/* 4 Dedicated Audience Sections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        {/* 1. Schools & Educational Institutions */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="p-3 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Schools & Educational Institutes
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Physical training, sports, commute, and classroom air safety
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {advisories.schools.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-800/40 -mx-6 -mb-6 p-4 rounded-b-3xl text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Primary Focus: Children's lung capacity & developing airways</span>
            <span className="font-semibold text-sky-600 dark:text-sky-400">Standard Rule #ED-04</span>
          </div>
        </div>

        {/* 2. Hospitals & Healthcare Facilities */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <Hospital className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Hospitals & Medical Infrastructure
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Emergency triage, oxygen pipelines, nebulizers & ICU surge capacity
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {advisories.hospitals.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-800/40 -mx-6 -mb-6 p-4 rounded-b-3xl text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Primary Focus: COPD, Asthma exacerbations, ARDS readiness</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">Standard Rule #MED-09</span>
          </div>
        </div>

        {/* 3. Elderly, Children & Vulnerable Groups */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="p-3 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Elderly, Children & Chronic Patients
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Residential air hygiene, walking hours, mask protocols
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {advisories.vulnerable.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-800/40 -mx-6 -mb-6 p-4 rounded-b-3xl text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Primary Focus: Preventing acute cardiovascular & pulmonary strain</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">Citizen Guide #PUB-01</span>
          </div>
        </div>

        {/* 4. Outdoor Workers & Municipal Personnel */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="p-3 rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400">
                <HardHat className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Outdoor Workers & Traffic Personnel
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Traffic police, sanitation sweepers, delivery workers & construction
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {advisories.outdoorWorkers.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-800/40 -mx-6 -mb-6 p-4 rounded-b-3xl text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Primary Focus: Occupational exposure mitigation & shift rotations</span>
            <span className="font-semibold text-teal-600 dark:text-teal-400">Labor Welfare #LAB-12</span>
          </div>
        </div>
      </div>

      {/* Graded Response Action Plan (GRAP) Reference Matrix */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Commission for Air Quality Management (CAQM) — GRAP Statutory Stages
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          Official Graded Response Action Plan enforced across Delhi-NCR pursuant to Section 12 of the CAQM Act, 2021.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {grapStages.map((g, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800"
            >
              <span className="font-bold text-sm text-slate-900 dark:text-white block mb-1">
                {g.stage}
              </span>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {g.actions}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
