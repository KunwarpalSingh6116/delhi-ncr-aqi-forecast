/**
 * Frontend Data Access Layer for Delhi NCR AQI Forecast & Advisory.
 * 
 * IMPORTANT ARCHITECTURE NOTE:
 * All API data access is centralized in this single file.
 * To integrate live model APIs or third-party web services in the future,
 * update the endpoints and parsing logic exclusively in this module.
 */

import fallbackForecast from '../data/forecast.json';
import fallbackHistory from '../data/history.json';
import fallbackMetrics from '../data/metrics.json';
import fallbackStatus from '../data/status.json';

// Target base URL (empty string = same origin in Docker/HF Spaces or Vite proxy locally)
const API_BASE_URL = import.meta.env.VITE_API_URL || '';
export const HAS_LIVE_BACKEND = import.meta.env.VITE_STATIC_ONLY !== 'true';

/**
 * Generic fetch wrapper with graceful fallback to bundled JSON data.
 */
async function apiFetch(endpoint, fallbackData) {
  if (!HAS_LIVE_BACKEND) {
    return { data: fallbackData, isFallback: true, error: null };
  }
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`);
    if (!res.ok) {
      throw new Error(`Server responded with HTTP ${res.status}`);
    }
    const data = await res.json();
    return { data, isFallback: false, error: null };
  } catch (err) {
    console.warn(`[dataService] API call to ${endpoint} failed (${err.message}). Using local fallback dataset.`);
    return { data: fallbackData, isFallback: true, error: null };
  }
}

/**
 * Fetch 15-station forecast predictions for tomorrow.
 * Returns array of station records.
 */
export async function fetchForecast() {
  return apiFetch('/api/forecast', fallbackForecast);
}

/**
 * Fetch 30-day historical actual AQI for a given station or all stations.
 * @param {string} [station] - Station name to filter
 */
export async function fetchHistory(station) {
  const query = station ? `?station=${encodeURIComponent(station)}` : '';
  let fallback = fallbackHistory;
  
  if (station) {
    // Find station records in fallback if needed
    const clean = station.trim().toLowerCase();
    for (const [sName, records] of Object.entries(fallbackHistory)) {
      if (sName.toLowerCase().includes(clean)) {
        fallback = { station: sName, records };
        break;
      }
    }
  }

  return apiFetch(`/api/history${query}`, fallback);
}

/**
 * Fetch model validation metrics (Persistence baseline vs LightGBM, seasonal stats).
 */
export async function fetchMetrics() {
  return apiFetch('/api/metrics', fallbackMetrics);
}

/**
 * Fetch station geographic coordinates and latest metadata.
 */
export async function fetchStations() {
  const fallbackList = fallbackForecast.map(f => ({
    station: f.station,
    lat: f.lat,
    lon: f.lon,
    today_aqi: f.today_aqi,
    predicted_aqi: f.predicted_aqi,
    band: f.band
  }));
  return apiFetch('/api/stations', fallbackList);
}

/**
 * Fetch aggregated city-wide summary.
 */
export async function fetchSummary() {
  if (HAS_LIVE_BACKEND) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/summary`);
      if (res.ok) {
        const data = await res.json();
        return { data, isFallback: false, error: null };
      }
    } catch (e) {
      // proceed to compute from bundled JSON below
    }
  }

  // Compute summary from bundled forecast.json + status.json (used on Netlify static deploys)
  const forecasts = fallbackForecast;
  const todayValues = forecasts.map(f => f.today_aqi);
  const predValues = forecasts.map(f => f.predicted_aqi);
  const cityToday = Math.round(todayValues.reduce((a, b) => a + b, 0) / todayValues.length);
  const cityPred = Math.round(predValues.reduce((a, b) => a + b, 0) / predValues.length);
  const worst = forecasts.reduce((max, f) => f.predicted_aqi > max.predicted_aqi ? f : max, forecasts[0]);
  
  const severeCount = forecasts.filter(f => f.band === 'Severe').length;
  const veryPoorCount = forecasts.filter(f => f.band === 'Very Poor').length;

  const band = cityPred <= 50 ? 'Good' :
               cityPred <= 100 ? 'Satisfactory' :
               cityPred <= 200 ? 'Moderate' :
               cityPred <= 300 ? 'Poor' :
               cityPred <= 400 ? 'Very Poor' : 'Severe';

  const summary = {
    target_date: fallbackStatus?.target_date || forecasts[0]?.date || '',
    today_date: fallbackStatus?.today_date || '',
    last_updated: fallbackStatus?.last_updated || 'Offline Cache',
    is_live: Boolean(fallbackStatus?.is_live),
    data_source: fallbackStatus?.data_source || 'Cached Local JSON',
    city_today_aqi: cityToday,
    city_predicted_aqi: cityPred,
    aqi_change: cityPred - cityToday,
    city_band: band,
    total_stations: forecasts.length,
    severe_stations_count: severeCount,
    very_poor_stations_count: veryPoorCount,
    has_high_pollution_alert: (severeCount + veryPoorCount) > 0,
    worst_station: {
      name: worst.station,
      predicted_aqi: worst.predicted_aqi,
      band: worst.band
    },
    demo_data: !fallbackStatus?.is_live
  };

  return { data: summary, isFallback: true, error: null };
}

/**
 * Trigger an immediate real-time fetch from Open-Meteo on the backend.
 */
export async function refreshLiveData() {
  const res = await fetch(`${API_BASE_URL}/api/refresh`, { method: 'POST' });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = errBody.detail;
    } catch (_) {}
    throw new Error(detail);
  }
  return res.json();
}
