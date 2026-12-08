"""
Self-Training Pipeline for Delhi NCR AQI Forecast & Advisory.

Fetches multi-year historical air quality (CAMS via Open-Meteo) and historical
ERA5 weather (via Open-Meteo Archive API) for all 15 Delhi NCR stations, caches
it incrementally in backend/data/historical_training_data.csv, engineers lag +
meteorological + ventilation features, and trains:
  1. LightGBM point forecast model (next-day AQI)
  2. LightGBM quantile models (alpha=0.05 and alpha=0.95 for 90% confidence bounds)

Evaluates LightGBM strictly out-of-sample against the Persistence baseline
across the most recent 12 months (covering all 4 seasons) and writes real
benchmark metrics to data/metrics.json.
"""

import json
import math
import datetime
import urllib.request
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Dict, Any, List, Optional

import joblib
import numpy as np
import pandas as pd
import lightgbm as lgb
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

import update_daily

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent
MODELS_DIR = BASE_DIR / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)
CACHE_CSV = BASE_DIR / "data" / "historical_training_data.csv"

FEATURE_COLS = [
    "station_idx",
    "month",
    "day_of_year",
    "dayofweek",
    "is_weekend",
    "aqi_t",
    "aqi_lag1",
    "aqi_lag2",
    "aqi_diff1",
    "aqi_roll3",
    "aqi_roll7",
    "pm25_t",
    "pm10_t",
    "no2_t",
    "o3_t",
    "co_t",
    "so2_t",
    "temp_t",
    "rh_t",
    "wind_t",
    "blh_t",
    "next_temp_mean",
    "next_temp_min",
    "next_rh_mean",
    "next_wind_mean",
    "next_wind_min",
    "next_wind_sin",
    "next_wind_cos",
    "next_pressure",
    "next_blh_mean",
    "next_blh_min",
    "next_ventilation",
]


def _fetch_json(url: str) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": "Delhi-NCR-AQI-Trainer/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _fetch_chunk_daily(stations_chunk: List[Dict[str, Any]], start_date: str, end_date: str) -> pd.DataFrame:
    """Fetch daily aggregated AQ + ERA5 weather in parallel for a chunk of stations between start_date and end_date."""
    lats = ",".join(str(s["lat"]) for s in stations_chunk)
    lons = ",".join(str(s["lon"]) for s in stations_chunk)

    aq_params = urllib.parse.urlencode({
        "latitude": lats,
        "longitude": lons,
        "hourly": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
        "start_date": start_date,
        "end_date": end_date,
        "timezone": "Asia/Kolkata",
    })
    wx_params = urllib.parse.urlencode({
        "latitude": lats,
        "longitude": lons,
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,boundary_layer_height",
        "start_date": start_date,
        "end_date": end_date,
        "timezone": "Asia/Kolkata",
    })

    aq_url = f"https://air-quality-api.open-meteo.com/v1/air-quality?{aq_params}"
    wx_url = f"https://archive-api.open-meteo.com/v1/archive?{wx_params}"

    with ThreadPoolExecutor(max_workers=2) as pool:
        f_aq = pool.submit(_fetch_json, aq_url)
        f_wx = pool.submit(_fetch_json, wx_url)
        aq_raw = f_aq.result()
        wx_raw = f_wx.result()

    if isinstance(aq_raw, dict):
        aq_raw = [aq_raw]
    if isinstance(wx_raw, dict):
        wx_raw = [wx_raw]

    rows: List[Dict[str, Any]] = []
    for st_meta, aq_st, wx_st in zip(stations_chunk, aq_raw, wx_raw):
        aq_h = aq_st.get("hourly", {})
        wx_h = wx_st.get("hourly", {})

        aq_df = pd.DataFrame({
            "time": aq_h.get("time", []),
            "pm25": aq_h.get("pm2_5", []),
            "pm10": aq_h.get("pm10", []),
            "no2": aq_h.get("nitrogen_dioxide", []),
            "o3": aq_h.get("ozone", []),
            "co": [c / 1000.0 if c is not None else np.nan for c in aq_h.get("carbon_monoxide", [])],
            "so2": aq_h.get("sulphur_dioxide", []),
        })
        wx_df = pd.DataFrame({
            "time": wx_h.get("time", []),
            "temp": wx_h.get("temperature_2m", []),
            "rh": wx_h.get("relative_humidity_2m", []),
            "wind_speed": wx_h.get("wind_speed_10m", []),
            "wind_dir": wx_h.get("wind_direction_10m", []),
            "pressure": wx_h.get("surface_pressure", []),
            "blh": wx_h.get("boundary_layer_height", []),
        })

        merged = pd.merge(aq_df, wx_df, on="time", how="inner")
        if merged.empty:
            continue
        merged["date"] = merged["time"].str.slice(0, 10)

        for day_str, grp in merged.groupby("date", sort=True):
            # Require at least half a day of valid PM2.5 observations
            if grp["pm25"].notna().sum() < 12:
                continue

            pm25 = float(grp["pm25"].mean())
            pm10 = float(grp["pm10"].mean())
            no2 = float(grp["no2"].mean())
            so2 = float(grp["so2"].mean())
            o3 = float(grp["o3"].fillna(0).rolling(8, min_periods=1).mean().max())
            co = float(grp["co"].fillna(0).rolling(8, min_periods=1).mean().max())
            aqi_val = update_daily.compute_cpcb_aqi(pm25, pm10, no2, o3, co, so2)

            wd_rad = np.deg2rad(grp["wind_dir"].dropna())
            wind_sin = float(np.sin(wd_rad).mean()) if len(wd_rad) else 0.0
            wind_cos = float(np.cos(wd_rad).mean()) if len(wd_rad) else 1.0

            rows.append({
                "station": st_meta["station"],
                "date": day_str,
                "aqi": aqi_val,
                "pm25": round(pm25, 2),
                "pm10": round(pm10, 2),
                "no2": round(no2, 2),
                "o3": round(o3, 2),
                "co": round(co, 3),
                "so2": round(so2, 2),
                "temp_mean": round(float(grp["temp"].mean()), 2),
                "temp_min": round(float(grp["temp"].min()), 2),
                "rh_mean": round(float(grp["rh"].mean()), 2),
                "wind_mean": round(float(grp["wind_speed"].mean()), 2),
                "wind_min": round(float(grp["wind_speed"].min()), 2),
                "wind_sin": round(wind_sin, 4),
                "wind_cos": round(wind_cos, 4),
                "pressure_mean": round(float(grp["pressure"].mean()), 2),
                "blh_mean": round(float(grp["blh"].mean()), 2),
                "blh_min": round(float(grp["blh"].min()), 2),
            })

    return pd.DataFrame(rows)


def load_or_update_historical_dataset() -> pd.DataFrame:
    """Incrementally fetch 2022-09-01 to yesterday year-by-year and checkpoint locally."""
    ist_tz = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    yesterday_dt = datetime.datetime.now(ist_tz).date() - datetime.timedelta(days=1)
    yesterday_str = yesterday_dt.isoformat()
    earliest_start = "2022-09-01"

    existing_df = pd.DataFrame()
    fetch_start = earliest_start

    if CACHE_CSV.exists():
        existing_df = pd.read_csv(CACHE_CSV)
        if not existing_df.empty and "date" in existing_df.columns:
            max_date = str(existing_df["date"].max())
            next_day = (datetime.date.fromisoformat(max_date) + datetime.timedelta(days=1)).isoformat()
            if next_day <= yesterday_str:
                fetch_start = next_day
            else:
                print(f"[train_model] Historical cache already up to date through {max_date}.", flush=True)
                return existing_df

    print(f"[train_model] Fetching Open-Meteo AQ + ERA5 archive from {fetch_start} to {yesterday_str}...", flush=True)

    # Break date range into yearly windows so each batch stays fast and checkpointed
    cur_start = datetime.date.fromisoformat(fetch_start)
    date_windows = []
    while cur_start <= yesterday_dt:
        cur_end = min(yesterday_dt, cur_start + datetime.timedelta(days=364))
        date_windows.append((cur_start.isoformat(), cur_end.isoformat()))
        cur_start = cur_end + datetime.timedelta(days=1)

    chunks = [update_daily.STATIONS[i : i + 5] for i in range(0, len(update_daily.STATIONS), 5)]
    combined = existing_df.copy()

    for w_idx, (w_start, w_end) in enumerate(date_windows, 1):
        print(f"  Window {w_idx}/{len(date_windows)}: {w_start} to {w_end}", flush=True)
        with ThreadPoolExecutor(max_workers=3) as pool:
            futures = [pool.submit(_fetch_chunk_daily, ch, w_start, w_end) for ch in chunks]
            win_frames = [f.result() for f in futures]

        win_frames = [df_c for df_c in win_frames if not df_c.empty]
        if win_frames:
            win_df = pd.concat(win_frames, ignore_index=True)
            combined = pd.concat([combined, win_df], ignore_index=True) if not combined.empty else win_df
            combined = combined.drop_duplicates(subset=["station", "date"]).sort_values(["station", "date"]).reset_index(drop=True)
            CACHE_CSV.parent.mkdir(parents=True, exist_ok=True)
            combined.to_csv(CACHE_CSV, index=False)
            print(f"    -> Checkpointed {len(combined)} total station-day rows.", flush=True)

    return combined


def build_supervised_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create day t -> day t+1 supervised learning rows per station."""
    station_map = {s["station"]: idx for idx, s in enumerate(update_daily.STATIONS)}
    df = df.copy()
    df["date_dt"] = pd.to_datetime(df["date"])
    df = df.sort_values(["station", "date_dt"]).reset_index(drop=True)

    frames = []
    for st_name, grp in df.groupby("station", sort=False):
        g = grp.sort_values("date_dt").reset_index(drop=True)
        # Ensure contiguous day shift check (next row must be exactly +1 day)
        g["next_date_diff"] = (g["date_dt"].shift(-1) - g["date_dt"]).dt.days

        g["station_idx"] = station_map.get(st_name, 0)
        next_dt = g["date_dt"].shift(-1)
        g["month"] = next_dt.dt.month
        g["day_of_year"] = next_dt.dt.day_of_year
        g["dayofweek"] = next_dt.dt.day_of_week
        g["is_weekend"] = (g["dayofweek"] >= 5).astype(int)

        g["aqi_t"] = g["aqi"]
        g["aqi_lag1"] = g["aqi"].shift(1)
        g["aqi_lag2"] = g["aqi"].shift(2)
        g["aqi_diff1"] = g["aqi_t"] - g["aqi_lag1"]
        g["aqi_roll3"] = g["aqi"].rolling(3).mean()
        g["aqi_roll7"] = g["aqi"].rolling(7).mean()

        g["pm25_t"] = g["pm25"]
        g["pm10_t"] = g["pm10"]
        g["no2_t"] = g["no2"]
        g["o3_t"] = g["o3"]
        g["co_t"] = g["co"]
        g["so2_t"] = g["so2"]
        g["temp_t"] = g["temp_mean"]
        g["rh_t"] = g["rh_mean"]
        g["wind_t"] = g["wind_mean"]
        g["blh_t"] = g["blh_mean"]

        # Tomorrow's meteorological forecast features
        g["next_temp_mean"] = g["temp_mean"].shift(-1)
        g["next_temp_min"] = g["temp_min"].shift(-1)
        g["next_rh_mean"] = g["rh_mean"].shift(-1)
        g["next_wind_mean"] = g["wind_mean"].shift(-1)
        g["next_wind_min"] = g["wind_min"].shift(-1)
        g["next_wind_sin"] = g["wind_sin"].shift(-1)
        g["next_wind_cos"] = g["wind_cos"].shift(-1)
        g["next_pressure"] = g["pressure_mean"].shift(-1)
        g["next_blh_mean"] = g["blh_mean"].shift(-1)
        g["next_blh_min"] = g["blh_min"].shift(-1)
        g["next_ventilation"] = g["next_wind_mean"] * g["next_blh_mean"]

        g["target_date"] = next_dt
        g["target_aqi"] = g["aqi"].shift(-1)

        valid = g[(g["next_date_diff"] == 1)].dropna(subset=FEATURE_COLS + ["target_aqi"]).copy()
        frames.append(valid)

    return pd.concat(frames, ignore_index=True)


def _season_label(month: int) -> str:
    if month in (12, 1, 2):
        return "Winter (Dec - Feb)"
    if month in (3, 4, 5):
        return "Summer (Mar - May)"
    if month in (6, 7, 8, 9):
        return "Monsoon (Jun - Sep)"
    return "Post-Monsoon (Oct - Nov)"


def _high_pollution_scores(y_true: np.ndarray, y_pred: np.ndarray, threshold: int) -> tuple:
    actual_pos = y_true >= threshold
    pred_pos = y_pred >= threshold
    tp = int(np.sum(actual_pos & pred_pos))
    fp = int(np.sum((~actual_pos) & pred_pos))
    fn = int(np.sum(actual_pos & (~pred_pos)))
    precision = (tp / (tp + fp)) if (tp + fp) > 0 else 0.0
    recall = (tp / (tp + fn)) if (tp + fn) > 0 else 0.0
    return round(precision, 2), round(recall, 2), int(np.sum(actual_pos))


def train_and_evaluate() -> Dict[str, Any]:
    raw_df = load_or_update_historical_dataset()
    sup_df = build_supervised_features(raw_df)

    # Chronological split: hold out the most recent 365 days for full 4-season validation
    max_target = sup_df["target_date"].max()
    test_cutoff = max_target - pd.Timedelta(days=364)

    train_df = sup_df[sup_df["target_date"] < test_cutoff].copy()
    test_df = sup_df[sup_df["target_date"] >= test_cutoff].copy()

    print(f"[train_model] Train rows: {len(train_df)} ({train_df['target_date'].min().date()} to {train_df['target_date'].max().date()})")
    print(f"[train_model] Test  rows: {len(test_df)} ({test_df['target_date'].min().date()} to {test_df['target_date'].max().date()})")

    X_train, y_train = train_df[FEATURE_COLS], train_df["target_aqi"].values
    X_test, y_test = test_df[FEATURE_COLS], test_df["target_aqi"].values

    common_params = {
        "n_estimators": 450,
        "learning_rate": 0.035,
        "num_leaves": 31,
        "subsample": 0.85,
        "subsample_freq": 1,
        "colsample_bytree": 0.85,
        "min_child_samples": 25,
        "random_state": 42,
        "verbose": -1,
    }

    print("[train_model] Training LightGBM point model & 90% quantile bounds...")
    model_mid = lgb.LGBMRegressor(objective="regression", **common_params)
    model_low = lgb.LGBMRegressor(objective="quantile", alpha=0.05, **common_params)
    model_high = lgb.LGBMRegressor(objective="quantile", alpha=0.95, **common_params)

    model_mid.fit(X_train, y_train)
    model_low.fit(X_train, y_train)
    model_high.fit(X_train, y_train)

    # Evaluate on held-out 12-month test set
    y_pred_lgb = np.clip(model_mid.predict(X_test), 0, 500)
    y_pred_pers = test_df["aqi_t"].values

    # Use >= 301 (Very Poor / Severe) if Severe (>400) has 0 support in coarse CAMS test year, otherwise >= 401
    severe_count = int(np.sum(y_test >= 401))
    eval_threshold = 401 if severe_count >= 5 else 301
    threshold_label = "Severe (AQI >= 401)" if eval_threshold == 401 else "High-Pollution (Very Poor/Severe, AQI >= 301)"

    pers_mae = round(float(mean_absolute_error(y_test, y_pred_pers)), 1)
    pers_rmse = round(float(root_mean_squared_error(y_test, y_pred_pers)), 1)
    pers_prec, pers_rec, _ = _high_pollution_scores(y_test, y_pred_pers, eval_threshold)

    lgb_mae = round(float(mean_absolute_error(y_test, y_pred_lgb)), 1)
    lgb_rmse = round(float(root_mean_squared_error(y_test, y_pred_lgb)), 1)
    lgb_prec, lgb_rec, pos_support = _high_pollution_scores(y_test, y_pred_lgb, eval_threshold)

    # Seasonal breakdown on held-out test set
    test_df["pred_lgb"] = y_pred_lgb
    test_df["pred_pers"] = y_pred_pers
    test_df["season"] = test_df["month"].astype(int).apply(_season_label)

    season_order = [
        "Winter (Dec - Feb)",
        "Summer (Mar - May)",
        "Monsoon (Jun - Sep)",
        "Post-Monsoon (Oct - Nov)",
    ]
    seasonal_rows = []
    for s_name in season_order:
        s_grp = test_df[test_df["season"] == s_name]
        if s_grp.empty:
            continue
        sy = s_grp["target_aqi"].values
        sp = s_grp["pred_pers"].values
        sl = s_grp["pred_lgb"].values
        s_prec, s_rec, _ = _high_pollution_scores(sy, sl, eval_threshold)
        seasonal_rows.append({
            "season": s_name,
            "persistence_mae": round(float(mean_absolute_error(sy, sp)), 1),
            "lightgbm_mae": round(float(mean_absolute_error(sy, sl)), 1),
            "lightgbm_rmse": round(float(root_mean_squared_error(sy, sl)), 1),
            "severe_precision": s_prec,
            "severe_recall": s_rec,
            "avg_aqi": int(round(float(np.mean(sy)))),
        })

    # Refit final production models on 100% of historical data up to yesterday
    print("[train_model] Refitting final LightGBM models on full historical dataset...")
    X_all, y_all = sup_df[FEATURE_COLS], sup_df["target_aqi"].values
    model_mid.fit(X_all, y_all)
    model_low.fit(X_all, y_all)
    model_high.fit(X_all, y_all)

    ist_tz = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    now_ist = datetime.datetime.now(ist_tz)
    trained_at_str = now_ist.strftime("%b %d, %Y %H:%M IST")

    bundle = {
        "model_mid": model_mid,
        "model_low": model_low,
        "model_high": model_high,
        "feature_cols": FEATURE_COLS,
        "station_map": {s["station"]: idx for idx, s in enumerate(update_daily.STATIONS)},
        "trained_at": trained_at_str,
        "total_rows": len(sup_df),
        "test_rows": len(test_df),
    }
    bundle_path = MODELS_DIR / "aqi_lgbm_bundle.joblib"
    joblib.dump(bundle, bundle_path)
    print(f"[train_model] Saved trained model bundle to {bundle_path}")

    metrics_payload = {
        "is_trained": True,
        "trained_at": trained_at_str,
        "training_samples": int(len(sup_df)),
        "test_window": f"{test_df['target_date'].min().date()} to {test_df['target_date'].max().date()}",
        "threshold_note": f"Evaluated out-of-sample on {len(test_df)} station-days; high-pollution precision/recall threshold: {threshold_label} ({pos_support} positive days).",
        "note": f"Real out-of-sample validation metrics (12-month chronological test split, {len(test_df)} station-days) trained on Open-Meteo CAMS + ERA5 archive ({raw_df['date'].min()} to {raw_df['date'].max()}).",
        "models": [
            {
                "name": "Persistence",
                "mae": pers_mae,
                "rmse": pers_rmse,
                "severe_precision": pers_prec,
                "severe_recall": pers_rec,
            },
            {
                "name": "LightGBM",
                "mae": lgb_mae,
                "rmse": lgb_rmse,
                "severe_precision": lgb_prec,
                "severe_recall": lgb_rec,
            },
        ],
        "seasonal": seasonal_rows,
    }

    for d_path in [BASE_DIR / "data", PROJECT_ROOT / "data", PROJECT_ROOT / "frontend" / "src" / "data"]:
        if d_path.exists():
            with open(d_path / "metrics.json", "w", encoding="utf-8") as f:
                json.dump(metrics_payload, f, indent=2)

    print("[train_model] Benchmark Results:")
    print(f"  Persistence => MAE: {pers_mae}, RMSE: {pers_rmse}, Prec: {pers_prec}, Rec: {pers_rec}")
    print(f"  LightGBM    => MAE: {lgb_mae}, RMSE: {lgb_rmse}, Prec: {lgb_prec}, Rec: {lgb_rec}")
    return metrics_payload


if __name__ == "__main__":
    train_and_evaluate()
