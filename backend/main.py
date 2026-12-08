"""
FastAPI Server for Delhi NCR AQI Forecast & Advisory.

Serves both the REST API (/api/*) and, when built, the React frontend (frontend/dist)
so the entire application runs from a single server (ideal for Hugging Face Spaces / Docker).
"""

from pathlib import Path
from typing import Optional, Dict, Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import data_loader

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"

app = FastAPI(
    title="Delhi NCR AQI Forecast & Advisory API",
    description="Real-time & next-day air quality forecast endpoints for Delhi NCR",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    status = data_loader.get_status()
    return {
        "project": "Delhi NCR AQI Forecast & Advisory",
        "status": "online",
        "is_live": status.get("is_live", False),
        "last_updated": status.get("last_updated"),
        "target_date": status.get("target_date"),
        "docs_url": "/docs",
    }


@app.get("/api/forecast")
def get_forecast():
    """Returns 15-station next-day forecast predictions."""
    try:
        return data_loader.get_forecast()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load forecast data: {str(e)}")


@app.get("/api/history")
def get_history(station: Optional[str] = Query(None, description="Station name (e.g. 'Anand Vihar, Delhi')")):
    """
    Returns 30-day historical actual AQI.
    If station is omitted, returns history for all stations.
    """
    try:
        result = data_loader.get_history(station)
        if station and result is None:
            raise HTTPException(
                status_code=404,
                detail=f"Station '{station}' not found. Check /api/stations for available stations.",
            )
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load historical data: {str(e)}")


@app.get("/api/metrics")
def get_metrics():
    """Returns validation metrics for Persistence vs LightGBM models."""
    try:
        return data_loader.get_metrics()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load model metrics: {str(e)}")


@app.get("/api/stations")
def get_stations():
    """Returns list of stations with geographic coordinates and latest status."""
    try:
        return data_loader.get_stations()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load station list: {str(e)}")


@app.get("/api/summary")
def get_city_summary() -> Dict[str, Any]:
    """Returns city-wide aggregated AQI metrics, worst station, alert counts, and freshness info."""
    try:
        forecasts = data_loader.get_forecast()
        status = data_loader.get_status()
        if not forecasts:
            raise HTTPException(status_code=404, detail="No forecast data available")

        today_values = [f["today_aqi"] for f in forecasts if "today_aqi" in f]
        pred_values = [f["predicted_aqi"] for f in forecasts if "predicted_aqi" in f]

        city_today_aqi = round(sum(today_values) / len(today_values)) if today_values else 0
        city_pred_aqi = round(sum(pred_values) / len(pred_values)) if pred_values else 0
        worst_st = max(forecasts, key=lambda x: x["predicted_aqi"])

        severe_count = sum(1 for f in forecasts if f.get("band") == "Severe")
        very_poor_count = sum(1 for f in forecasts if f.get("band") == "Very Poor")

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

        return {
            "target_date": forecasts[0]["date"],
            "today_date": status.get("today_date"),
            "last_updated": status.get("last_updated"),
            "is_live": status.get("is_live", False),
            "data_source": status.get("data_source", "Local JSON"),
            "city_today_aqi": city_today_aqi,
            "city_predicted_aqi": city_pred_aqi,
            "aqi_change": city_pred_aqi - city_today_aqi,
            "city_band": get_band(city_pred_aqi),
            "total_stations": len(forecasts),
            "severe_stations_count": severe_count,
            "very_poor_stations_count": very_poor_count,
            "has_high_pollution_alert": (severe_count + very_poor_count) > 0,
            "worst_station": {
                "name": worst_st["station"],
                "predicted_aqi": worst_st["predicted_aqi"],
                "band": worst_st["band"],
            },
            "demo_data": not status.get("is_live", False),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate summary: {str(e)}")


@app.post("/api/refresh")
def refresh_live_data():
    """Force-refresh real-time data from Open-Meteo for all 15 NCR stations."""
    try:
        status = data_loader.refresh_live_data()
        return {"ok": True, **status}
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Live refresh failed: {str(e)}")


# Serve React production build from the same FastAPI server if frontend/dist exists
if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        if full_path:
            candidate = (FRONTEND_DIST / full_path).resolve()
            if candidate.is_relative_to(FRONTEND_DIST.resolve()) and candidate.is_file():
                return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/")
    def read_root():
        return health_check()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
