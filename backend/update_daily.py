"""
Real-Time Daily Data Fetcher & LightGBM Inference for Delhi NCR AQI Forecast & Advisory.

Fetches real-time air quality observations (past 30 days + today) and weather
forecasts (today + tomorrow) for all 15 Delhi NCR stations using Open-Meteo APIs
(free & no API key required).

If a trained LightGBM bundle exists at backend/models/aqi_lgbm_bundle.joblib,
it runs the trained LightGBM point + quantile models to predict tomorrow's AQI
and 90% confidence interval [lower, upper]. Otherwise it falls back cleanly to
the Open-Meteo CAMS forecast values.
"""

import json
import math
import time
import datetime
import urllib.request
import urllib.error
import urllib.parse
from pathlib import Path
from typing import Dict, Any, List, Optional

# 15 Delhi NCR Stations
STATIONS = [
    {"station": "Anand Vihar, Delhi", "lat": 28.6469, "lon": 77.3160},
    {"station": "RK Puram, Delhi", "lat": 28.5638, "lon": 77.1868},
    {"station": "Dwarka Sector 8, Delhi", "lat": 28.5710, "lon": 77.0719},
    {"station": "Rohini, Delhi", "lat": 28.7325, "lon": 77.1199},
    {"station": "Noida Sector 62, UP", "lat": 28.6245, "lon": 77.3639},
    {"station": "Gurugram Vikas Sadan, Haryana", "lat": 28.4501, "lon": 77.0263},
    {"station": "Ghaziabad Sanjay Nagar, UP", "lat": 28.6865, "lon": 77.4542},
    {"station": "Faridabad New Industrial Town, Haryana", "lat": 28.3904, "lon": 77.3005},
    {"station": "Jahangirpuri, Delhi", "lat": 28.7328, "lon": 77.1706},
    {"station": "ITO, Delhi", "lat": 28.6289, "lon": 77.2410},
    {"station": "Bawana, Delhi", "lat": 28.7762, "lon": 77.0511},
    {"station": "Major Dhyan Chand National Stadium, Delhi", "lat": 28.6119, "lon": 77.2377},
    {"station": "Noida Sector 125, UP", "lat": 28.5447, "lon": 77.3331},
    {"station": "Greater Noida Knowledge Park III, UP", "lat": 28.4720, "lon": 77.4890},
    {"station": "Manesar, Haryana", "lat": 28.3515, "lon": 76.9428},
]

# Official CPCB IND-AQI Breakpoints: (Conc_Low, Conc_High, AQI_Low, AQI_High)
CPCB_BREAKPOINTS = {
    "pm25": [
        (0, 30, 0, 50),
        (30, 60, 51, 100),
        (60, 90, 101, 200),
        (90, 120, 201, 300),
        (120, 250, 301, 400),
        (250, 500, 401, 500),
    ],
    "pm10": [
        (0, 50, 0, 50),
        (50, 100, 51, 100),
        (100, 250, 101, 200),
        (250, 350, 201, 300),
        (350, 430, 301, 400),
        (430, 600, 401, 500),
    ],
    "no2": [
        (0, 40, 0, 50),
        (40, 80, 51, 100),
        (80, 180, 101, 200),
        (180, 280, 201, 300),
        (280, 400, 301, 400),
        (400, 600, 401, 500),
    ],
    "o3": [
        (0, 50, 0, 50),
        (50, 100, 51, 100),
        (100, 168, 101, 200),
        (168, 208, 201, 300),
        (208, 748, 301, 400),
        (748, 1000, 401, 500),
    ],
    "co": [
        (0.0, 1.0, 0, 50),
        (1.0, 2.0, 51, 100),
        (2.0, 10.0, 101, 200),
        (10.0, 17.0, 201, 300),
        (17.0, 34.0, 301, 400),
        (34.0, 50.0, 401, 500),
    ],
    "so2": [
        (0, 40, 0, 50),
        (40, 80, 51, 100),
        (80, 380, 101, 200),
        (380, 800, 201, 300),
        (800, 1600, 301, 400),
        (1600, 2500, 401, 500),
    ],
}


def _sub_index(conc: float, pollutant: str) -> int:
    """Compute CPCB sub-index for a single pollutant concentration."""
    if conc is None or conc < 0:
        return 0
    bps = CPCB_BREAKPOINTS.get(pollutant, [])
    for c_low, c_high, i_low, i_high in bps:
        if conc <= c_high:
            if c_high == c_low:
                return i_high
            val = ((i_high - i_low) / (c_high - c_low)) * (conc - c_low) + i_low
            return int(round(val))
    return 500


def compute_cpcb_aqi(pm25: float, pm10: float, no2: float, o3: float, co: float, so2: float) -> int:
    """Compute overall CPCB AQI as the maximum sub-index across monitored pollutants."""
    sub_indices = [
        _sub_index(pm25, "pm25"),
        _sub_index(pm10, "pm10"),
        _sub_index(no2, "no2"),
        _sub_index(o3, "o3"),
        _sub_index(co, "co"),
        _sub_index(so2, "so2"),
    ]
    return max(0, min(500, max(sub_indices)))


def get_band(aqi: int) -> str:
    if aqi <= 50:
        return "Good"
    if aqi <= 100:
        return "Satisfactory"
    if aqi <= 200:
        return "Moderate"
    if aqi <= 300:
        return "Poor"
    if aqi <= 400:
        return "Very Poor"
    return "Severe"


def _mean(values: List[Optional[float]]) -> float:
    clean = [v for v in values if v is not None]
    return sum(clean) / len(clean) if clean else 0.0


def _min_val(values: List[Optional[float]]) -> float:
    clean = [v for v in values if v is not None]
    return min(clean) if clean else 0.0


def _max_8h_rolling(values: List[Optional[float]]) -> float:
    """CPCB uses max 8-hour rolling average for O3 and CO."""
    clean = [v if v is not None else 0.0 for v in values]
    if not clean:
        return 0.0
    if len(clean) < 8:
        return sum(clean) / len(clean)
    return max(sum(clean[i : i + 8]) / 8.0 for i in range(len(clean) - 7))


def _fetch_json(url: str, retries: int = 2) -> List[Dict[str, Any]]:
    last_err = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Delhi-NCR-AQI-Forecast/1.2"})
            with urllib.request.urlopen(req, timeout=45) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            if isinstance(payload, dict):
                payload = [payload]
            return payload
        except urllib.error.HTTPError as exc:
            last_err = exc
            if exc.code == 429 and attempt < retries:
                time.sleep(3 * (attempt + 1))
                continue
            raise
        except Exception as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(1.5)
    raise last_err


def _load_existing_history() -> Dict[str, List[Dict[str, Any]]]:
    base_dir = Path(__file__).resolve().parent
    for candidate in [base_dir / "data" / "history.json", base_dir.parent / "data" / "history.json"]:
        if candidate.exists():
            try:
                with open(candidate, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, dict) and data:
                    return data
            except Exception:
                pass
    return {}


def fetch_open_meteo_batches(past_days: int = 2) -> tuple:
    """
    Fetch AQ and Weather sequentially (2 lightweight calls total) for all 15 NCR stations
    to avoid concurrent burst rate limits (HTTP 429) on shared cloud IPs.
    """
    lats = ",".join(str(s["lat"]) for s in STATIONS)
    lons = ",".join(str(s["lon"]) for s in STATIONS)

    aq_params = urllib.parse.urlencode({
        "latitude": lats,
        "longitude": lons,
        "hourly": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
        "past_days": past_days,
        "forecast_days": 3,
        "timezone": "Asia/Kolkata",
    })
    wx_params = urllib.parse.urlencode({
        "latitude": lats,
        "longitude": lons,
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,boundary_layer_height",
        "past_days": 1,
        "forecast_days": 3,
        "timezone": "Asia/Kolkata",
    })

    aq_url = f"https://air-quality-api.open-meteo.com/v1/air-quality?{aq_params}"
    wx_url = f"https://api.open-meteo.com/v1/forecast?{wx_params}"

    aq_list = _fetch_json(aq_url)
    time.sleep(0.5)
    wx_list = _fetch_json(wx_url)
    return aq_list, wx_list


def _load_trained_bundle() -> Optional[Dict[str, Any]]:
    bundle_path = Path(__file__).resolve().parent / "models" / "aqi_lgbm_bundle.joblib"
    if not bundle_path.exists():
        return None
    try:
        import joblib
        return joblib.load(bundle_path)
    except Exception as exc:
        print(f"[update_daily] Could not load LightGBM bundle ({exc}); falling back to CAMS forecast.")
        return None


def _group_weather_by_day(wx_raw: Dict[str, Any]) -> Dict[str, Dict[str, float]]:
    hourly = wx_raw.get("hourly", {})
    times = hourly.get("time", [])
    buckets: Dict[str, Dict[str, List[Optional[float]]]] = {}

    for idx, t in enumerate(times):
        day = t.split("T")[0]
        b = buckets.setdefault(day, {
            "temp": [], "rh": [], "wind": [], "dir": [], "pressure": [], "blh": []
        })
        b["temp"].append(hourly.get("temperature_2m", [None])[idx])
        b["rh"].append(hourly.get("relative_humidity_2m", [None])[idx])
        b["wind"].append(hourly.get("wind_speed_10m", [None])[idx])
        b["dir"].append(hourly.get("wind_direction_10m", [None])[idx])
        b["pressure"].append(hourly.get("surface_pressure", [None])[idx])
        blh_list = hourly.get("boundary_layer_height")
        b["blh"].append(blh_list[idx] if blh_list else None)

    summary: Dict[str, Dict[str, float]] = {}
    for d, b in buckets.items():
        dirs = [v for v in b["dir"] if v is not None]
        wind_sin = sum(math.sin(math.radians(v)) for v in dirs) / len(dirs) if dirs else 0.0
        wind_cos = sum(math.cos(math.radians(v)) for v in dirs) / len(dirs) if dirs else 1.0
        blh_clean = [v for v in b["blh"] if v is not None]
        blh_mean = sum(blh_clean) / len(blh_clean) if blh_clean else 500.0
        blh_min = min(blh_clean) if blh_clean else 100.0

        summary[d] = {
            "temp_mean": _mean(b["temp"]),
            "temp_min": _min_val(b["temp"]),
            "rh_mean": _mean(b["rh"]),
            "wind_mean": _mean(b["wind"]),
            "wind_min": _min_val(b["wind"]),
            "wind_sin": wind_sin,
            "wind_cos": wind_cos,
            "pressure_mean": _mean(b["pressure"]) or 1013.0,
            "blh_mean": blh_mean,
            "blh_min": blh_min,
        }
    return summary


def fetch_and_update() -> Dict[str, Any]:
    """
    Fetch real-time Open-Meteo AQ + Weather data, compute last 30 days CPCB AQI,
    run trained LightGBM + quantile models (if available) for tomorrow's forecast,
    and update forecast.json, history.json, and status.json.
    """
    ist_tz = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    now_ist = datetime.datetime.now(ist_tz)
    today_str = now_ist.date().isoformat()
    tomorrow_dt = now_ist.date() + datetime.timedelta(days=1)
    tomorrow_str = tomorrow_dt.isoformat()

    existing_history = _load_existing_history()
    has_full_history = (
        len(existing_history) == len(STATIONS)
        and all(len(v) >= 28 for v in existing_history.values())
    )
    past_days = 2 if has_full_history else 30

    raw_aq_list, raw_wx_list = fetch_open_meteo_batches(past_days=past_days)
    if len(raw_aq_list) != len(STATIONS):
        raise RuntimeError(f"Expected {len(STATIONS)} station AQ responses, got {len(raw_aq_list)}")

    bundle = _load_trained_bundle()
    using_trained_model = bundle is not None

    forecast_out: List[Dict[str, Any]] = []
    history_out: Dict[str, List[Dict[str, Any]]] = {}

    for st_meta, raw_aq, raw_wx in zip(STATIONS, raw_aq_list, raw_wx_list):
        st_name = st_meta["station"]
        hourly = raw_aq.get("hourly", {})
        times = hourly.get("time", [])

        by_day: Dict[str, Dict[str, List[Optional[float]]]] = {}
        for idx, t in enumerate(times):
            day = t.split("T")[0]
            bucket = by_day.setdefault(day, {
                "pm25": [], "pm10": [], "no2": [], "o3": [], "co": [], "so2": []
            })
            bucket["pm25"].append(hourly["pm2_5"][idx])
            bucket["pm10"].append(hourly["pm10"][idx])
            bucket["no2"].append(hourly["nitrogen_dioxide"][idx])
            bucket["o3"].append(hourly["ozone"][idx])
            co_ug = hourly["carbon_monoxide"][idx]
            bucket["co"].append((co_ug / 1000.0) if co_ug is not None else None)
            bucket["so2"].append(hourly["sulphur_dioxide"][idx])

        sorted_days = sorted(by_day.keys())

        # History: last 30 days up to today
        hist_days = [d for d in sorted_days if d <= today_str][-30:]
        st_history = []
        today_pollutants = {"pm25": 0.0, "pm10": 0.0, "no2": 0.0, "o3": 0.0, "co": 0.0, "so2": 0.0}

        for d in hist_days:
            vals = by_day[d]
            pm25 = round(_mean(vals["pm25"]), 1)
            pm10 = round(_mean(vals["pm10"]), 1)
            no2 = round(_mean(vals["no2"]), 1)
            o3 = round(_max_8h_rolling(vals["o3"]), 1)
            co = round(_max_8h_rolling(vals["co"]), 2)
            so2 = round(_mean(vals["so2"]), 1)
            aqi_val = compute_cpcb_aqi(pm25, pm10, no2, o3, co, so2)

            st_history.append({
                "date": d,
                "aqi": aqi_val,
                "pm25": pm25,
                "pm10": pm10,
                "band": get_band(aqi_val),
            })
            if d == today_str or d == hist_days[-1]:
                today_pollutants = {"pm25": pm25, "pm10": pm10, "no2": no2, "o3": o3, "co": co, "so2": so2}

        today_aqi_val = st_history[-1]["aqi"] if st_history else 0

        # Merge newly fetched days with existing 30-day history if using incremental fetch
        prev_records = existing_history.get(st_name, [])
        if prev_records:
            by_date_map = {rec["date"]: rec for rec in prev_records if rec.get("date", "") <= today_str}
            for rec in st_history:
                by_date_map[rec["date"]] = rec
            merged_hist = [by_date_map[d] for d in sorted(by_date_map.keys())][-30:]
        else:
            merged_hist = st_history[-30:]

        history_out[st_name] = merged_hist

        # Tomorrow's pollutant forecast from Open-Meteo CAMS
        target_day = tomorrow_str if tomorrow_str in by_day else sorted_days[-1]
        t_vals = by_day[target_day]
        pm25_f = round(_mean(t_vals["pm25"]), 1)
        pm10_f = round(_mean(t_vals["pm10"]), 1)
        no2_f = round(_mean(t_vals["no2"]), 1)
        o3_f = round(_max_8h_rolling(t_vals["o3"]), 1)
        co_f = round(_max_8h_rolling(t_vals["co"]), 2)
        so2_f = round(_mean(t_vals["so2"]), 1)

        if using_trained_model:
            import pandas as pd
            wx_days = _group_weather_by_day(raw_wx)
            wx_today = wx_days.get(today_str) or list(wx_days.values())[0]
            wx_next = wx_days.get(target_day) or list(wx_days.values())[-1]

            aqis_hist = [r["aqi"] for r in merged_hist]
            aqi_t = aqis_hist[-1] if len(aqis_hist) >= 1 else 100
            aqi_lag1 = aqis_hist[-2] if len(aqis_hist) >= 2 else aqi_t
            aqi_lag2 = aqis_hist[-3] if len(aqis_hist) >= 3 else aqi_lag1
            aqi_roll3 = sum(aqis_hist[-3:]) / len(aqis_hist[-3:]) if aqis_hist else aqi_t
            aqi_roll7 = sum(aqis_hist[-7:]) / len(aqis_hist[-7:]) if aqis_hist else aqi_t

            t_dt = datetime.date.fromisoformat(target_day)
            row_feat = {
                "station_idx": bundle["station_map"].get(st_name, 0),
                "month": t_dt.month,
                "day_of_year": t_dt.timetuple().tm_yday,
                "dayofweek": t_dt.weekday(),
                "is_weekend": 1 if t_dt.weekday() >= 5 else 0,
                "aqi_t": aqi_t,
                "aqi_lag1": aqi_lag1,
                "aqi_lag2": aqi_lag2,
                "aqi_diff1": aqi_t - aqi_lag1,
                "aqi_roll3": aqi_roll3,
                "aqi_roll7": aqi_roll7,
                "pm25_t": today_pollutants["pm25"],
                "pm10_t": today_pollutants["pm10"],
                "no2_t": today_pollutants["no2"],
                "o3_t": today_pollutants["o3"],
                "co_t": today_pollutants["co"],
                "so2_t": today_pollutants["so2"],
                "temp_t": wx_today["temp_mean"],
                "rh_t": wx_today["rh_mean"],
                "wind_t": wx_today["wind_mean"],
                "blh_t": wx_today["blh_mean"],
                "next_temp_mean": wx_next["temp_mean"],
                "next_temp_min": wx_next["temp_min"],
                "next_rh_mean": wx_next["rh_mean"],
                "next_wind_mean": wx_next["wind_mean"],
                "next_wind_min": wx_next["wind_min"],
                "next_wind_sin": wx_next["wind_sin"],
                "next_wind_cos": wx_next["wind_cos"],
                "next_pressure": wx_next["pressure_mean"],
                "next_blh_mean": wx_next["blh_mean"],
                "next_blh_min": wx_next["blh_min"],
                "next_ventilation": wx_next["wind_mean"] * wx_next["blh_mean"],
            }
            X_pred = pd.DataFrame([row_feat])[bundle["feature_cols"]]
            pred_raw = float(bundle["model_mid"].predict(X_pred)[0])
            low_raw = float(bundle["model_low"].predict(X_pred)[0])
            high_raw = float(bundle["model_high"].predict(X_pred)[0])

            pred_aqi = int(max(0, min(500, round(pred_raw))))
            lower = int(max(0, min(pred_aqi, round(min(low_raw, pred_aqi - 10)))))
            upper = int(min(500, max(pred_aqi, round(max(high_raw, pred_aqi + 10)))))
        else:
            pred_aqi = compute_cpcb_aqi(pm25_f, pm10_f, no2_f, o3_f, co_f, so2_f)
            hourly_aqis = [
                compute_cpcb_aqi(
                    t_vals["pm25"][i] or pm25_f,
                    t_vals["pm10"][i] or pm10_f,
                    t_vals["no2"][i] or no2_f,
                    t_vals["o3"][i] or o3_f,
                    t_vals["co"][i] or co_f,
                    t_vals["so2"][i] or so2_f,
                )
                for i in range(len(t_vals["pm25"]))
            ]
            if len(hourly_aqis) > 1:
                mean_h = sum(hourly_aqis) / len(hourly_aqis)
                std_h = math.sqrt(sum((x - mean_h) ** 2 for x in hourly_aqis) / len(hourly_aqis))
                margin = max(12, min(45, int(round(std_h * 0.9))))
            else:
                margin = 20
            lower = max(0, pred_aqi - margin)
            upper = min(500, pred_aqi + margin)

        forecast_out.append({
            "station": st_name,
            "lat": st_meta["lat"],
            "lon": st_meta["lon"],
            "date": target_day,
            "predicted_aqi": pred_aqi,
            "lower": lower,
            "upper": upper,
            "band": get_band(pred_aqi),
            "today_aqi": today_aqi_val,
            "pm25": pm25_f,
            "pm10": pm10_f,
            "no2": no2_f,
            "o3": o3_f,
            "co": co_f,
            "so2": so2_f,
        })

    status_meta = {
        "last_updated": now_ist.strftime("%b %d, %Y %H:%M IST"),
        "last_updated_iso": now_ist.isoformat(),
        "today_date": today_str,
        "target_date": tomorrow_str,
        "is_live": True,
        "model_active": "Trained LightGBM + Quantile Bounds" if using_trained_model else "Open-Meteo CAMS",
        "data_source": (
            "Trained LightGBM Model • Open-Meteo Live AQ & Weather"
            if using_trained_model
            else "Open-Meteo Air Quality API (CAMS) • CPCB IND-AQI"
        ),
    }

    base_dir = Path(__file__).resolve().parent
    project_root = base_dir.parent
    target_dirs = [
        base_dir / "data",
        project_root / "data",
        project_root / "frontend" / "src" / "data",
    ]

    for d_path in target_dirs:
        if d_path.exists():
            with open(d_path / "forecast.json", "w", encoding="utf-8") as f:
                json.dump(forecast_out, f, indent=2)
            with open(d_path / "history.json", "w", encoding="utf-8") as f:
                json.dump(history_out, f, indent=2)
            with open(d_path / "status.json", "w", encoding="utf-8") as f:
                json.dump(status_meta, f, indent=2)

    return status_meta


if __name__ == "__main__":
    meta = fetch_and_update()
    print("Successfully updated Delhi NCR AQI forecasts:")
    print(json.dumps(meta, indent=2))
