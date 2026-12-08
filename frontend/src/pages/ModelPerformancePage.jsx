import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import {
  BarChart3,
  CheckCircle,
  HelpCircle,
  Cpu,
  Clock,
  Layers,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { fetchMetrics } from '../api/dataService';

export default function ModelPerformancePage() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMetrics() {
      try {
        const res = await fetchMetrics();
        setMetrics(res.data || null);
      } catch (err) {
        console.error('Failed to load metrics', err);
      } finally {
        setLoading(false);
      }
    }
    loadMetrics();
  }, []);

  const models = metrics?.models || [];
  const seasonal = metrics?.seasonal || [];
  const isTrained = Boolean(metrics?.is_trained);

  // Chart data comparing MAE & RMSE
  const chartData = models.map(m => ({
    name: m.name,
    MAE: m.mae,
    RMSE: m.rmse,
    SeverePrecision: Math.round(m.severe_precision * 100),
    SevereRecall: Math.round(m.severe_recall * 100),
  }));

  // Seasonal chart data
  const seasonalChartData = seasonal.map(s => ({
    season: s.season.split('(')[0].trim(),
    PersistenceMAE: s.persistence_mae,
    LightGBM_MAE: s.lightgbm_mae,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  Model Validation & Benchmark Performance
                </h2>
                {isTrained ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    Trained Model ({metrics?.trained_at})
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    Demo Data
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Comparative statistical benchmarks for next-day 24-hr average AQI prediction
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Validation Status Banner */}
      {isTrained ? (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-4 sm:p-5 mb-8 flex items-start gap-3.5">
          <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
              Out-of-Sample LightGBM Validation Active ({metrics?.training_samples?.toLocaleString()} Station-Days)
            </h4>
            <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90 mt-1 leading-relaxed">
              {metrics?.note} {metrics?.threshold_note}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-2xl p-4 sm:p-5 mb-8 flex items-start gap-3.5">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Placeholder Values Notice (Pre-Training Phase)
            </h4>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-1 leading-relaxed">
              <strong>Placeholder values, to be replaced after model training.</strong> The evaluation scores and error distributions shown below reflect simulated validation schemas designed to test backend ingestion, UI telemetry, and confidence interval bounds prior to final training runs on complete multi-year CPCB / ERA5 datasets.
            </p>
          </div>
        </div>
      )}

      {/* Baseline Explanation Box */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800 shadow-sm mb-8 transition-colors">
        <div className="flex items-center gap-2 mb-2">
          <HelpCircle className="w-5 h-5 text-sky-600" />
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Why Persistence is the Baseline Model
          </h3>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          In atmospheric science and air quality forecasting, the <strong>Persistence baseline</strong> represents the naive hypothesis that <em>tomorrow's AQI will be identical to today's AQI</em> (<code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono text-xs">AQI_(t+1) = AQI_t</code>). Because meteorological patterns in the Indo-Gangetic Plain often exhibit multi-day stagnation, high autocorrelation gives persistence a deceptively low raw error during stable weather. However, persistence catastrophically fails during sudden dispersion events, cold fronts, and stubble burning surge days. Therefore, any machine learning system (such as our <strong>LightGBM</strong> regressor) must decisively beat persistence across all seasons, especially in predicting rapid transitions into the <strong>Severe</strong> band.
        </p>
      </div>

      {/* Model Benchmark Comparison Table & Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
        {/* Comparison Table (Col 1-6) */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Cpu className="w-5 h-5 text-sky-600" />
                <span>Overall Benchmark Metrics</span>
              </h3>
              <span className="text-xs text-slate-400 font-mono">{metrics?.test_window || 'Simulated Test Split'}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-3 px-3">Model</th>
                    <th className="py-3 px-3 text-right">MAE</th>
                    <th className="py-3 px-3 text-right">RMSE</th>
                    <th className="py-3 px-3 text-right">Severe Precision</th>
                    <th className="py-3 px-3 text-right">Severe Recall</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {models.map(m => {
                    const isLightGBM = m.name === 'LightGBM';
                    return (
                      <tr
                        key={m.name}
                        className={isLightGBM ? 'bg-sky-50/50 dark:bg-sky-950/20 font-bold' : ''}
                      >
                        <td className="py-3.5 px-3 font-sans font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {isLightGBM && <Sparkles className="w-3.5 h-3.5 text-sky-500" />}
                          <span>{m.name}</span>
                          {isLightGBM && (
                            <span className="ml-1 text-[10px] bg-sky-600 text-white px-1.5 py-0.2 rounded font-sans uppercase">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right text-slate-800 dark:text-slate-100 text-sm">
                          {m.mae}
                        </td>
                        <td className="py-3.5 px-3 text-right text-slate-800 dark:text-slate-100 text-sm">
                          {m.rmse}
                        </td>
                        <td className="py-3.5 px-3 text-right text-emerald-600 dark:text-emerald-400">
                          {Math.round(m.severe_precision * 100)}%
                        </td>
                        <td className="py-3.5 px-3 text-right text-emerald-600 dark:text-emerald-400">
                          {Math.round(m.severe_recall * 100)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
            <p>• <strong>MAE</strong>: Mean Absolute Error in AQI points (lower is better).</p>
            <p>• <strong>Severe Recall</strong>: Percentage of actual Severe air quality events correctly flagged 24h in advance.</p>
          </div>
        </div>

        {/* Error Comparison Bar Chart (Col 7-12) */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Error Comparison (MAE vs RMSE)
            </h3>
            <span className="text-xs text-slate-400">Lower indicates higher precision</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} stroke="#94a3b8" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderRadius: '0.75rem',
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px'
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="MAE" fill="#0284c7" radius={[6, 6, 0, 0]} name="MAE (AQI pts)" />
                <Bar dataKey="RMSE" fill="#f97316" radius={[6, 6, 0, 0]} name="RMSE (AQI pts)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Seasonal Breakdown Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-6 border-b border-slate-100 dark:border-slate-800 gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-sky-600" />
              <span>Seasonal Performance Breakdown</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evaluation across Delhi NCR meteorology cycles (Winter inversion, Summer dust, Monsoon washout, Post-monsoon stubble)
            </p>
          </div>

          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            4 Climatic Regimes
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Table */}
          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3">Season</th>
                  <th className="py-2.5 px-3 text-right">Avg AQI</th>
                  <th className="py-2.5 px-3 text-right">Persistence MAE</th>
                  <th className="py-2.5 px-3 text-right">LightGBM MAE</th>
                  <th className="py-2.5 px-3 text-right">Severe Recall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {seasonal.map(s => (
                  <tr key={s.season} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-3 font-sans font-semibold text-slate-900 dark:text-white">
                      {s.season}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-500">
                      {s.avg_aqi}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-700 dark:text-slate-300">
                      {s.persistence_mae}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-sky-600 dark:text-sky-400">
                      {s.lightgbm_mae}
                    </td>
                    <td className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 font-bold">
                      {Math.round(s.severe_recall * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Seasonal Bar Chart */}
          <div className="lg:col-span-5 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seasonalChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} stroke="#94a3b8" />
                <XAxis dataKey="season" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderRadius: '0.75rem',
                    border: 'none',
                    color: '#fff',
                    fontSize: '11px'
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="PersistenceMAE" fill="#94a3b8" radius={[4, 4, 0, 0]} name="Persistence MAE" />
                <Bar dataKey="LightGBM_MAE" fill="#0284c7" radius={[4, 4, 0, 0]} name="LightGBM MAE" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
