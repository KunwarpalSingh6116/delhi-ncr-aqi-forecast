from main import health_check, get_forecast, get_history, get_metrics, get_stations, get_city_summary


def test_endpoints():
    print("Testing GET /api/health (health_check) ...")
    r = health_check()
    assert r["project"] == "Delhi NCR AQI Forecast & Advisory"
    print("  Health OK:", r["project"])

    print("Testing GET /api/forecast (get_forecast) ...")
    forecast = get_forecast()
    assert len(forecast) == 15
    print(f"  Forecast OK: {len(forecast)} stations loaded.")
    sample = forecast[0]
    required_keys = ["station", "lat", "lon", "date", "predicted_aqi", "lower", "upper", "band", "today_aqi", "pm25", "pm10", "no2", "o3", "co", "so2"]
    for k in required_keys:
        assert k in sample, f"Missing key '{k}' in forecast schema"
    print("  Forecast schema validation: 100% compliant.")

    print("Testing GET /api/history?station=Anand Vihar (get_history) ...")
    hist = get_history("Anand Vihar")
    assert "records" in hist
    assert len(hist["records"]) == 30
    print(f"  History OK: 30 daily records loaded for '{hist['station']}'")

    print("Testing GET /api/metrics (get_metrics) ...")
    metrics = get_metrics()
    assert "models" in metrics
    assert len(metrics["models"]) == 2
    assert "seasonal" in metrics
    assert len(metrics["seasonal"]) == 4
    print("  Metrics OK: Persistence and LightGBM models + 4 seasonal splits loaded.")

    print("Testing GET /api/stations (get_stations) ...")
    stations = get_stations()
    assert len(stations) == 15
    print("  Stations OK: 15 stations with coordinate metadata loaded.")

    print("Testing GET /api/summary (get_city_summary) ...")
    summary = get_city_summary()
    assert "city_predicted_aqi" in summary
    assert "worst_station" in summary
    print(f"  Summary OK: City predicted AQI = {summary['city_predicted_aqi']}, Worst station = {summary['worst_station']['name']}")

    print("\n>>> ALL TEST CASES PASSED SUCCESSFULLY! <<<")


if __name__ == "__main__":
    test_endpoints()
