import React, { useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { AQI_BANDS, getBandDetails } from '../utils/aqiUtils';
import AqiBadge from './AqiBadge';
import { MapPin, Navigation, Info, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

export default function StationMap({ stations = [], onSelectStation }) {
  // Delhi NCR geographical centroid
  const center = [28.6250, 77.2300];
  const [filterBand, setFilterBand] = useState('All');

  const filteredStations = filterBand === 'All' 
    ? stations 
    : stations.filter(s => s.band === filterBand);

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
      {/* Header and Filter Controls */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Delhi NCR CAAQMS Geospatial Map
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            15 Monitored Stations • Click any circle marker to view local pollutant telemetry
          </p>
        </div>

        {/* Filter buttons */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-medium mr-1">Filter Band:</span>
          <button
            onClick={() => setFilterBand('All')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
              filterBand === 'All'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            All ({stations.length})
          </button>
          {AQI_BANDS.map(b => {
            const count = stations.filter(s => s.band === b.name).length;
            if (count === 0) return null;
            return (
              <button
                key={b.name}
                onClick={() => setFilterBand(b.name)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1 ${
                  filterBand === b.name
                    ? 'ring-2 ring-sky-500 text-white font-bold'
                    : 'opacity-85 hover:opacity-100 text-slate-700 dark:text-slate-200'
                }`}
                style={{
                  backgroundColor: filterBand === b.name ? b.color : undefined,
                  border: `1px solid ${b.color}40`
                }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.color }}></span>
                <span>{b.name}</span>
                <span className="text-[10px] opacity-80 font-mono">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Map Display */}
      <div className="relative h-[500px] w-full z-0">
        <MapContainer
          center={center}
          zoom={10}
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {filteredStations.map((st) => {
            const details = getBandDetails(st.band || st.predicted_aqi);
            const aqiDiff = (st.predicted_aqi || 0) - (st.today_aqi || 0);

            return (
              <CircleMarker
                key={st.station}
                center={[st.lat, st.lon]}
                radius={13}
                pathOptions={{
                  fillColor: details.color,
                  fillOpacity: 0.85,
                  color: '#ffffff',
                  weight: 2.5,
                }}
              >
                <Popup>
                  <div className="p-4 min-w-[240px] text-slate-800 dark:text-slate-100">
                    <div className="border-b border-slate-200 dark:border-slate-800 pb-2 mb-2">
                      <div className="flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-400 font-semibold mb-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Continuous Air Station</span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-tight">
                        {st.station}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono">
                        Coords: {st.lat.toFixed(4)}°N, {st.lon.toFixed(4)}°E
                      </p>
                    </div>

                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Tomorrow AQI</span>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                            {st.predicted_aqi}
                          </span>
                          <span className="text-xs text-slate-400">
                            (95% CI: {st.lower}–{st.upper})
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <AqiBadge band={st.band} size="sm" />
                        <div className="flex items-center justify-end gap-0.5 mt-1 text-[11px] font-semibold">
                          {aqiDiff > 0 ? (
                            <span className="text-rose-600 flex items-center">
                              <ArrowUpRight className="w-3 h-3" /> +{aqiDiff} vs today
                            </span>
                          ) : aqiDiff < 0 ? (
                            <span className="text-emerald-600 flex items-center">
                              <ArrowDownRight className="w-3 h-3" /> {aqiDiff} vs today
                            </span>
                          ) : (
                            <span className="text-slate-500 flex items-center">
                              <Minus className="w-3 h-3" /> No change
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Pollutants mini grid */}
                    <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/60 mb-3 text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                        Forecasted Pollutants (µg/m³)
                      </span>
                      <div className="grid grid-cols-3 gap-2 text-center font-mono">
                        <div className="bg-white dark:bg-slate-900 p-1 rounded border border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500 block">PM2.5</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{st.pm25}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-1 rounded border border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500 block">PM10</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{st.pm10}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-1 rounded border border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500 block">NO2</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{st.no2}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-1 rounded border border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500 block">O3</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{st.o3}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-1 rounded border border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500 block">CO</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{st.co}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-1 rounded border border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500 block">SO2</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{st.so2}</span>
                        </div>
                      </div>
                    </div>

                    {onSelectStation && (
                      <button
                        onClick={() => onSelectStation(st.station)}
                        className="w-full py-1.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                      >
                        <span>Inspect Station Forecast</span>
                        <Navigation className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        {/* Floating Legend */}
        <div className="absolute bottom-4 right-4 z-[1000] bg-white/95 dark:bg-slate-900/95 backdrop-blur p-3 rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 max-w-xs text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white mb-2">
            <Info className="w-3.5 h-3.5 text-sky-600" />
            <span>CPCB AQI Category Legend</span>
          </div>

          <div className="space-y-1">
            {AQI_BANDS.map(b => (
              <div key={b.name} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: b.color }} />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">{b.name}</span>
                </div>
                <span className="font-mono text-slate-400 text-[11px]">{b.min}–{b.max}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
