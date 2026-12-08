import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend
} from 'recharts';
import { getAqiBand, getBandDetails } from '../utils/aqiUtils';

export default function ConfidenceLineChart({ historyRecords = [], forecastItem, stationName }) {
  // Take last 14 days of history
  const recent14 = historyRecords.slice(-14);

  // Build combined timeline: 14 days actual + 1 day forecast
  const chartData = recent14.map((rec) => {
    const d = new Date(rec.date);
    const dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return {
      date: dateLabel,
      fullDate: rec.date,
      actual: rec.aqi,
      predicted: null,
      confidenceRange: null,
      lower: null,
      upper: null,
      isForecast: false,
      band: rec.band || getAqiBand(rec.aqi)
    };
  });

  // Bridge the last actual point to forecast for continuous visual line
  if (chartData.length > 0 && forecastItem) {
    const lastActual = chartData[chartData.length - 1];
    
    // Set the starting prediction point on the last actual day so the dashed line connects seamlessly
    lastActual.predicted = lastActual.actual;
    lastActual.confidenceRange = [lastActual.actual, lastActual.actual];

    const d = new Date(forecastItem.date);
    const forecastLabel = `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} (Forecast)`;
    
    chartData.push({
      date: forecastLabel,
      fullDate: forecastItem.date,
      actual: null,
      predicted: forecastItem.predicted_aqi,
      confidenceRange: [forecastItem.lower, forecastItem.upper],
      lower: forecastItem.lower,
      upper: forecastItem.upper,
      isForecast: true,
      band: forecastItem.band || getAqiBand(forecastItem.predicted_aqi)
    });
  }

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    const data = payload[0]?.payload;
    if (!data) return null;

    const isForecast = data.isForecast;
    const aqiVal = isForecast ? data.predicted : data.actual;
    const bandInfo = getBandDetails(data.band || aqiVal);

    return (
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 text-xs">
        <p className="font-semibold text-slate-500 dark:text-slate-400 mb-1">
          {data.fullDate} {isForecast && '• Next-Day Model Output'}
        </p>

        <div className="flex items-center gap-2 mb-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: bandInfo.color }} />
          <span className="font-bold text-sm text-slate-800 dark:text-slate-100">
            {isForecast ? 'Predicted AQI: ' : 'Actual AQI: '}
            <span className="font-mono text-base">{aqiVal}</span>
          </span>
          <span
            className="px-2 py-0.5 rounded text-[11px] font-bold"
            style={{ backgroundColor: bandInfo.bgColor, color: bandInfo.textColor }}
          >
            {bandInfo.name}
          </span>
        </div>

        {isForecast && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-slate-600 dark:text-slate-300">
            <div className="flex justify-between">
              <span>95% Confidence Range:</span>
              <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                {data.lower} – {data.upper}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 italic">
              Estimated uncertainty bounds from LightGBM quantile regression
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800 gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            14-Day Actuals & Next-Day Prediction
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Station: <strong className="text-slate-700 dark:text-slate-300">{stationName || 'All Delhi NCR Average'}</strong> • Shaded area denotes predicted confidence interval
          </p>
        </div>

        {/* Legend Indicators */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-1 bg-sky-600 rounded"></span>
            <span className="text-slate-600 dark:text-slate-300">Actual AQI</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-1 bg-amber-500 border-dashed border-b-2 border-amber-500"></span>
            <span className="text-slate-600 dark:text-slate-300">Predicted (Tomorrow)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3 bg-sky-400/20 rounded border border-sky-400/40"></span>
            <span className="text-slate-600 dark:text-slate-300">Confidence Band</span>
          </div>
        </div>
      </div>

      <div className="h-72 sm:h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis
              domain={[0, (dataMax) => Math.min(500, Math.max(250, Math.ceil((dataMax + 35) / 50) * 50))]}
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <Tooltip content={<CustomTooltip />} />

            {/* CPCB Threshold Reference Lines */}
            <ReferenceLine y={200} stroke="#eab308" strokeDasharray="3 3" label={{ value: 'Moderate (200)', position: 'insideTopRight', fill: '#ca8a04', fontSize: 10 }} />
            <ReferenceLine y={300} stroke="#f97316" strokeDasharray="3 3" label={{ value: 'Poor (300)', position: 'insideTopRight', fill: '#ea580c', fontSize: 10 }} />
            <ReferenceLine y={400} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Very Poor (400)', position: 'insideTopRight', fill: '#dc2626', fontSize: 10 }} />

            {/* Shaded Confidence Range for forecast */}
            <Area
              type="monotone"
              dataKey="confidenceRange"
              fill="#38bdf8"
              fillOpacity={0.25}
              stroke="#0284c7"
              strokeDasharray="2 2"
              name="Confidence Range"
            />

            {/* Actual History Line */}
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#0284c7"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: '#0284c7', strokeWidth: 1.5, stroke: '#ffffff' }}
              activeDot={{ r: 6, fill: '#0284c7' }}
              name="Actual AQI"
            />

            {/* Forecast Line */}
            <Line
              type="monotone"
              dataKey="predicted"
              stroke="#f59e0b"
              strokeWidth={3}
              strokeDasharray="4 4"
              dot={{ r: 5, fill: '#f59e0b', strokeWidth: 2, stroke: '#ffffff' }}
              activeDot={{ r: 8, fill: '#d97706' }}
              name="Predicted AQI"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
        <span>Standard CPCB scale (0–500) • Daily 24-hr average</span>
        <span className="font-medium text-slate-600 dark:text-slate-300">
          Tomorrow's Date: <strong className="text-sky-600 dark:text-sky-400">{forecastItem?.date || '—'}</strong>
        </span>
      </div>
    </div>
  );
}
