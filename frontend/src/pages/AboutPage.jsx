import React from 'react';
import {
  Info,
  Database,
  Cpu,
  AlertTriangle,
  Award,
  Layers,
  ArrowRight,
  Code2,
  CheckCircle,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';

export default function AboutPage() {
  const sources = [
    {
      title: 'Central Pollution Control Board (CPCB) & DPCC',
      role: 'Ground Truth Air Quality Telemetry',
      desc: 'Hourly ambient pollutant concentrations (PM2.5, PM10, NO2, SO2, CO, O3) collected across continuous automated stations (CAAQMS) deployed throughout Delhi, Noida, Gurugram, Ghaziabad, and Faridabad.',
      link: 'https://cpcb.nic.in'
    },
    {
      title: 'OpenAQ Community Platform',
      role: 'Cross-Validation & Open Ground Sensors',
      desc: 'Harmonized real-time open environmental sensor feeds, providing secondary validation against CAAQMS calibration drift and sensor downtime.',
      link: 'https://openaq.org'
    },
    {
      title: 'ECMWF ERA5 & Open-Meteo API',
      role: 'Planetary Boundary Layer & Meteorology',
      desc: 'Surface and pressure-level meteorological features including Boundary Layer Height (BLH), 10m U/V wind vectors, 2m temperature, relative humidity, surface pressure, and atmospheric thermal inversion indices.',
      link: 'https://open-meteo.com'
    },
    {
      title: 'NASA FIRMS (VIIRS & MODIS)',
      role: 'Agricultural Upwind Biomass Fire Hotspots',
      desc: 'Near-real-time satellite thermal anomaly detections in Punjab and Haryana upwind corridors, filtered by fire radiative power (FRP) and trajectory smoke dispersion vectors.',
      link: 'https://firms.modaps.eosdis.nasa.gov'
    }
  ];

  const methodologySteps = [
    {
      step: '01',
      title: 'Data Ingestion & Feature Engineering',
      desc: 'Aggregates rolling 24-hr pollution lags (AQI_t-1, AQI_t-2), boundary layer compression rates, wind ventilation indices (wind speed × boundary layer height), and upstream fire counts.'
    },
    {
      step: '02',
      title: 'LightGBM Gradient Boosting',
      desc: 'Trained gradient boosted decision tree (GBDT) optimized for asymmetric loss to minimize severe pollution false-negatives, generating point predictions 24 hours in advance.'
    },
    {
      step: '03',
      title: 'Quantile Confidence Bounds',
      desc: 'Quantile regression models (alpha = 0.05 and 0.95) establish uncertainty bounds (lower and upper) capturing atmospheric turbulence and unpredictable micro-climates.'
    },
    {
      step: '04',
      title: 'Actionable Public Health Translation',
      desc: 'Automatic mapping into statutory CPCB AQI bands and Graded Response Action Plan (GRAP) tiers, issuing domain-specific advisories for schools, hospitals, and outdoor labor.'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Hero Header */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 rounded-3xl p-6 sm:p-10 text-white shadow-xl mb-10 border border-slate-800">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="px-3 py-1 rounded-full text-xs font-black bg-sky-500/20 text-sky-300 border border-sky-400/30 uppercase tracking-wider">
            Smart India Hackathon • SIH26082
          </span>
          <span className="text-slate-400 text-xs">•</span>
          <span className="text-xs text-slate-300">Ministry of Earth Sciences (MoES)</span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white mb-3">
          Delhi NCR AQI Forecast & Advisory System
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
          An operational next-day air quality predictive dashboard developed to give municipal administrators, healthcare facilities, schools, and vulnerable communities a critical <strong>24-hour head start</strong> before severe pollution strikes Delhi NCR.
        </p>
      </div>

      {/* Data Sources Grid */}
      <div className="mb-12">
        <div className="flex items-center gap-2 mb-2">
          <Database className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Primary Ingestion Data Sources
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-6">
          Multi-modal sensor, satellite, and meteorological integration driving the predictive pipeline
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sources.map((s, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {s.title}
                  </h3>
                  <a
                    href={s.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1 text-slate-400 hover:text-sky-600 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 mb-3">
                  {s.role}
                </span>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {s.desc}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-400 font-mono">
                <span>Ingestion Frequency: Hourly</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">Standardized API</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Methodology Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm mb-12 transition-colors">
        <div className="flex items-center gap-2 mb-2">
          <Cpu className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Forecasting Methodology
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-8">
          Hybrid meteorological-machine learning approach tailored for the Indo-Gangetic Plain
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {methodologySteps.map((m) => (
            <div
              key={m.step}
              className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 relative"
            >
              <span className="text-3xl font-black font-mono text-sky-600 dark:text-sky-400 block mb-2">
                {m.step}
              </span>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
                {m.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {m.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Model Limitations Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-5 h-5 text-amber-500" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            System Assumptions & Operational Limitations
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-6">
          Clear scientific transparency regarding uncertainty factors
        </p>

        <div className="space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <strong className="text-slate-900 dark:text-white block mb-1">
              1. Unforecasted Anthropogenic Emission Spikes:
            </strong>
            Localized episodic events such as illegal night-time municipal solid waste (MSW) fires or festival firecracker releases cannot be anticipated by numerical weather features alone and require near-instantaneous telemetry feedback.
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <strong className="text-slate-900 dark:text-white block mb-1">
              2. Planetary Boundary Layer (PBL) Resolution:
            </strong>
            Global meteorological models (ERA5/GFS) operate at ~25–31 km spatial resolution. Localized micro-climate micro-topography (such as the Yamuna riverbed or ridge thermal inversions) can lead to sub-regional deviations.
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <strong className="text-slate-900 dark:text-white block mb-1">
              3. CAAQMS Ground Sensor Maintenance Downtime:
            </strong>
            Occasional sensor laser degradation or beta-attenuation recalibration outages can cause temporary missing values in raw CPCB data, for which our pipeline utilizes regional spatial interpolation.
          </div>
        </div>
      </div>
    </div>
  );
}
