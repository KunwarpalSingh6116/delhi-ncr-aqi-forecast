---
title: Delhi NCR AQI Forecast & Advisory
emoji: 🌬️
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# Delhi NCR AQI Forecast & Advisory System

[![Smart India Hackathon](https://img.shields.io/badge/SIH-PS%20ID%20SIH26082-blue.svg)](https://www.sih.gov.in/)
[![Ministry of Earth Sciences](https://img.shields.io/badge/Ministry-Earth%20Sciences%20(MoES)-teal.svg)](https://moes.gov.in/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python-009688.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React%2018%20%7C%20Vite-61DAFB.svg)](https://react.dev)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS%203.4-38B2AC.svg)](https://tailwindcss.com)
[![Demo Data](https://img.shields.io/badge/Status-Demo%20Data%20(Pre--Training)-orange.svg)](#important-no-trained-model-exists-yet)

A modern, responsive web dashboard providing **next-day air quality forecasts** for 15 Continuous Ambient Air Quality Monitoring Stations (CAAQMS) across Delhi NCR. The platform empowers schools, hospitals, municipal bodies, and vulnerable citizens to take preemptive action 24 hours before peak pollution arrives.

---

## Quick Start (Run Locally)

The project runs locally with **one command each** for backend and frontend.

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 1. Backend (FastAPI)
```bash
# 1. Navigate to backend directory
cd backend

# 2. Install dependencies
pip install -r requirements.txt

# 3. Start server with hot-reload
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
*Backend API will be running at:* `http://127.0.0.1:8000`  
*Interactive Swagger Documentation:* `http://127.0.0.1:8000/docs`

---

### 2. Frontend (React + Vite + Tailwind)
```bash
# 1. Open a new terminal and navigate to frontend directory
cd frontend

# 2. Install dependencies
npm install

# 3. Launch Vite development server
npm run dev
```
*Frontend Application will be available at:* `http://localhost:5173`

*(On Windows, you can also double-click `run_all.bat` in the project root to launch both simultaneously).*

---

## IMPORTANT: NO TRAINED MODEL EXISTS YET
- All data currently in `/data` is **synthetic demo data** designed to test backend ingestion, UI telemetry, confidence bands, and advisory dispatch before final ML training.
- Visible **"Demo data"** badges are pinned in the top navigation header and on the **Model Performance** page.
- On the Model Performance page, benchmarks are explicitly marked:  
  `"Placeholder values, to be replaced after model training"`.
- **Single-File Data Swapping:**
  - **Backend:** `backend/data_loader.py` — change only this file to connect your trained LightGBM `.pkl` model, PyTorch inference pipeline, or live database.
  - **Frontend:** `frontend/src/api/dataService.js` — handles all API fetching and fallback behavior in one location.
- Strict JSON schema compatibility is maintained so future training outputs can directly overwrite the files in `/data`.

---

## Project Structure

```text
delhi-aqi-forecast/
├── backend/
│   ├── data/                   # JSON datasets for backend API
│   │   ├── forecast.json       # 15 Delhi NCR stations forecast
│   │   ├── history.json        # 30-day historical actuals per station
│   │   └── metrics.json        # Persistence vs LightGBM benchmark metrics
│   ├── data_loader.py          # Centralized data access module (SWAP HERE)
│   ├── main.py                 # FastAPI application and route endpoints
│   ├── requirements.txt        # Backend dependencies
│   └── test_api.py             # Route verification test script
├── frontend/
│   ├── public/                 # Static assets
│   ├── src/
│   │   ├── api/
│   │   │   └── dataService.js  # Centralized frontend API service (SWAP HERE)
│   │   ├── components/
│   │   │   ├── AlertBanner.jsx         # Severe/Very Poor GRAP alert banner
│   │   │   ├── AqiBadge.jsx            # Accessible CPCB color badge with text
│   │   │   ├── ConfidenceLineChart.jsx # 14-day history + forecast confidence band
│   │   │   ├── Footer.jsx              # Last-updated timestamp & data sources
│   │   │   ├── Navbar.jsx              # Government-tech header & navigation
│   │   │   ├── StationMap.jsx          # Interactive Leaflet CAAQMS map
│   │   │   └── ThemeToggle.jsx         # Light / Dark mode toggle
│   │   ├── pages/
│   │   │   ├── ForecastPage.jsx        # Home / Forecast dashboard
│   │   │   ├── AdvisoryPage.jsx        # Plain-language actionable health guidelines
│   │   │   ├── MapPage.jsx             # Station map with hot-spot cards
│   │   │   ├── ModelPerformancePage.jsx# Baseline comparison & seasonal splits
│   │   │   └── AboutPage.jsx           # Methodology, sources & limitations
│   │   ├── utils/
│   │   │   └── aqiUtils.js             # CPCB bands, color scales, and advisories
│   │   ├── App.jsx                     # Root application container & routing
│   │   ├── index.css                   # Tailwind styling & dark mode overrides
│   │   └── main.jsx                    # Vite React mount
│   ├── index.html                      # HTML document with Leaflet CSS
│   ├── package.json                    # Node dependencies
│   ├── postcss.config.js               # PostCSS config
│   ├── tailwind.config.js              # Tailwind theme configuration
│   └── vite.config.js                  # Vite configuration & backend proxy
├── data/                               # Project-root data copy for direct access
│   ├── forecast.json
│   ├── history.json
│   └── metrics.json
├── requirements.txt                    # Root Python requirements
├── run_backend.bat                     # 1-click Windows backend launcher
├── run_frontend.bat                    # 1-click Windows frontend launcher
├── run_all.bat                         # 1-click dual-process launcher
└── README.md                           # Documentation
```

---

## Data Schema Specification

### 1. `/data/forecast.json`
Array of 15 Delhi NCR stations:
```json
[
  {
    "station": "Anand Vihar, Delhi",
    "lat": 28.6469,
    "lon": 77.3160,
    "date": "2026-12-01",
    "predicted_aqi": 395,
    "lower": 363,
    "upper": 418,
    "band": "Very Poor",
    "today_aqi": 382,
    "pm25": 241.1,
    "pm10": 384.4,
    "no2": 65.5,
    "o3": 29.3,
    "co": 2.41,
    "so2": 18.6
  }
]
```

### 2. `/data/history.json`
Dictionary keyed by station name with 30 days of daily observations:
```json
{
  "Anand Vihar, Delhi": [
    {
      "date": "2026-11-01",
      "aqi": 324,
      "pm25": 200.9,
      "pm10": 314.3,
      "band": "Very Poor"
    }
  ]
}
```

### 3. `/data/metrics.json`
Benchmark model metrics and seasonal validation breakdowns:
```json
{
  "note": "Placeholder values, to be replaced after model training",
  "models": [
    {
      "name": "Persistence",
      "mae": 48.6,
      "rmse": 62.4,
      "severe_precision": 0.61,
      "severe_recall": 0.58
    },
    {
      "name": "LightGBM",
      "mae": 24.3,
      "rmse": 33.8,
      "severe_precision": 0.84,
      "severe_recall": 0.89
    }
  ],
  "seasonal": [
    {
      "season": "Winter (Dec - Feb)",
      "persistence_mae": 58.2,
      "lightgbm_mae": 28.4,
      "lightgbm_rmse": 38.1,
      "severe_precision": 0.86,
      "severe_recall": 0.91,
      "avg_aqi": 345
    }
  ]
}
```

---

## FastAPI REST Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | API status, hackathon PS ID, and docs reference |
| `GET` | `/api/forecast` | Returns 15-station next-day forecast array |
| `GET` | `/api/history?station={name}` | Returns 30-day historical observations for station |
| `GET` | `/api/metrics` | Model benchmark comparison and seasonal performance |
| `GET` | `/api/stations` | Station metadata and geographical coordinates |
| `GET` | `/api/summary` | Aggregated city-wide prediction, hotspot, and alert stats |

### Example cURL Requests
```bash
# Get 15-station forecasts
curl -X GET http://127.0.0.1:8000/api/forecast

# Query station history
curl -X GET "http://127.0.0.1:8000/api/history?station=Anand%20Vihar,%20Delhi"

# Retrieve model metrics
curl -X GET http://127.0.0.1:8000/api/metrics
```

---

## CPCB Air Quality Index (AQI) Standard

The platform strictly adheres to the Central Pollution Control Board (CPCB) color scale and categorization:

| AQI Range | Band Name | Hex Color | Key Health Implication |
|---|---|---|---|
| **0 – 50** | **Good** | `#10B981` | Minimal health impact. Air quality is satisfactory. |
| **51 – 100** | **Satisfactory** | `#84CC16` | Minor breathing discomfort to sensitive individuals. |
| **101 – 200** | **Moderate** | `#EAB308` | Breathing discomfort to people with asthma and heart disease. |
| **201 – 300** | **Poor** | `#F97316` | Breathing discomfort to most people on prolonged exposure. |
| **301 – 400** | **Very Poor** | `#EF4444` | Respiratory illness on prolonged exposure. Sensitive groups severely impacted. |
| **401 – 500** | **Severe** | `#881337` | Health emergency; impacts healthy people and seriously affects those with illness. |

> **Accessibility Guarantee:** Every visual element couples band colors with clear, high-contrast textual labels so information is never conveyed by color alone.

---

## Monitored CAAQMS Stations (15 Delhi NCR Locations)
1. **Anand Vihar, Delhi** (ISBT border transport node)
2. **RK Puram, Delhi** (South Delhi residential & diplomatic fringe)
3. **Dwarka Sector 8, Delhi** (West Delhi / IGI airport corridor)
4. **Rohini, Delhi** (North-West Delhi urban area)
5. **Noida Sector 62, UP** (Institutional / Tech corridor)
6. **Gurugram Vikas Sadan, Haryana** (Gurugram commercial hub)
7. **Ghaziabad Sanjay Nagar, UP** (Industrial / suburban node)
8. **Faridabad New Industrial Town, Haryana** (Heavy manufacturing belt)
9. **Jahangirpuri, Delhi** (North Delhi heavy freight corridor)
10. **ITO, Delhi** (Central Delhi administrative traffic junction)
11. **Bawana, Delhi** (Outer North industrial cluster)
12. **Major Dhyan Chand National Stadium, Delhi** (Central green area)
13. **Noida Sector 125, UP** (Expressway educational zone)
14. **Greater Noida Knowledge Park III, UP** (Open institutional corridor)
15. **Manesar, Haryana** (Automotive manufacturing corridor)

---

## Authoritative Data Sources
- **CPCB / DPCC:** Continuous Ambient Air Quality Monitoring Systems (CAAQMS).
- **OpenAQ:** Cross-validated community ground sensors.
- **Open-Meteo & ECMWF ERA5:** Planetary boundary layer height (BLH), thermal inversion indices, surface wind vectors.
- **NASA FIRMS (VIIRS/MODIS):** Thermal anomaly satellite fire detections in Punjab & Haryana upwind agricultural corridors.

---

## License & Attribution
Developed for the **Smart India Hackathon (Problem Statement ID: SIH26082)**, supported by the **Ministry of Earth Sciences (MoES)**, Government of India.
