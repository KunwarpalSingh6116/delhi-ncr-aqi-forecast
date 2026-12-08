"""
Data Access Layer for Delhi NCR AQI Forecast & Advisory.

IMPORTANT ARCHITECTURE NOTE:
All data reading and real-time fetching operations are isolated in this file.
It automatically keeps /data/forecast.json and /data/history.json up to date
using the real-time Open-Meteo daily fetcher (update_daily.py), and falls back
gracefully to cached JSON files if offline.

To plug in your own trained LightGBM model or live CPCB feed later,
modify ONLY this module (and/or update_daily.py).
"""

import json
import datetime
import threading
import time
from pathlib import Path
from typing import Dict, Any, List, Optional

import update_daily

# Locate data directory (works whether running from backend directory or project root)
BASE_DIR = Path(__file__).resolve().parent
POSSIBLE_DATA_DIRS = [
    BASE_DIR / "data",
    BASE_DIR.parent / "data",
    Path("data"),
]

DATA_DIR = next((d for d in POSSIBLE_DATA_DIRS if d.exists()), BASE_DIR / "data")

_refresh_lock = threading.Lock()
_last_attempt_ts: float = 0.0
_RETRY_COOLDOWN_SECONDS = 300  # Avoid repeated network retries if offline


def _read_json(filename: str) -> Any:
    """Helper to read JSON safely from the data directory."""
    file_path = DATA_DIR / filename
    if not file_path.exists():
        alt_path = BASE_DIR.parent / "data" / filename
        if alt_path.exists():
            file_path = alt_path
        else:
            raise FileNotFoundError(
                f"Data file not found: {filename} in {DATA_DIR} or {BASE_DIR.parent / 'data'}"
            )

    with open(file_path, "r", encoding="utf-8") as f:
        return json.load(f)


def _tomorrow_ist_str() -> str:
    ist_tz = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    return (datetime.datetime.now(ist_tz).date() + datetime.timedelta(days=1)).isoformat()


def ensure_fresh_data(force: bool = False) -> Dict[str, Any]:
    """
    Checks if cached forecast data matches tomorrow's date in IST.
    If stale or forced, fetches fresh real-time data from Open-Meteo.
    Falls back cleanly to existing cached JSON if network is unavailable.
    """
    global _last_attempt_ts
    tomorrow_str = _tomorrow_ist_str()

    needs_refresh = force
    if not needs_refresh:
        try:
            current_forecast = _read_json("forecast.json")
            if not current_forecast or current_forecast[0].get("date") != tomorrow_str:
                needs_refresh = True
        except Exception:
            needs_refresh = True

    if needs_refresh:
        with _refresh_lock:
            now_ts = time.time()
            if force or (now_ts - _last_attempt_ts) > _RETRY_COOLDOWN_SECONDS:
                _last_attempt_ts = now_ts
                try:
                    return update_daily.fetch_and_update()
                except Exception as exc:
                    print(f"[data_loader] Live fetch failed ({exc}); using cached JSON data.")

    return get_status()


def refresh_live_data() -> Dict[str, Any]:
    """Force an immediate real-time fetch from Open-Meteo."""
    return update_daily.fetch_and_update()


def get_status() -> Dict[str, Any]:
    """Return freshness and source metadata."""
    try:
        return _read_json("status.json")
    except Exception:
        ist_tz = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
        now_ist = datetime.datetime.now(ist_tz)
        return {
            "last_updated": now_ist.strftime("%b %d, %Y %H:%M IST"),
            "today_date": now_ist.date().isoformat(),
            "target_date": _tomorrow_ist_str(),
            "is_live": False,
            "data_source": "Cached Local JSON",
        }


def get_forecast() -> List[Dict[str, Any]]:
    """Returns next-day forecast predictions for all 15 stations."""
    ensure_fresh_data(force=False)
    return _read_json("forecast.json")


def get_history(station: Optional[str] = None) -> Any:
    """
    Returns historical 30-day actual AQI data.
    If station is provided, returns dict with station name and records.
    If station is None, returns dictionary of all stations with their records.
    """
    ensure_fresh_data(force=False)
    history_dict = _read_json("history.json")
    if station:
        station_clean = station.strip().lower()
        for s_name, records in history_dict.items():
            if station_clean == s_name.strip().lower() or station_clean in s_name.lower():
                return {
                    "station": s_name,
                    "records": records,
                }
        return None
    return history_dict


def get_metrics() -> Dict[str, Any]:
    """
    Returns model validation benchmarks comparing Persistence baseline with LightGBM,
    along with seasonal breakdowns and severe-pollution classification scores.
    """
    return _read_json("metrics.json")


def get_stations() -> List[Dict[str, Any]]:
    """Returns metadata list of all monitored Delhi NCR monitoring stations."""
    forecasts = get_forecast()
    return [
        {
            "station": f["station"],
            "lat": f["lat"],
            "lon": f["lon"],
            "today_aqi": f.get("today_aqi"),
            "predicted_aqi": f.get("predicted_aqi"),
            "band": f.get("band"),
        }
        for f in forecasts
    ]
