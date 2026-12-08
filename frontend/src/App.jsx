import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ForecastPage from './pages/ForecastPage';
import AdvisoryPage from './pages/AdvisoryPage';
import MapPage from './pages/MapPage';
import ModelPerformancePage from './pages/ModelPerformancePage';
import AboutPage from './pages/AboutPage';
import { fetchSummary } from './api/dataService';

export default function App() {
  const [activePage, setActivePage] = useState('forecast');
  const [selectedStationFromMap, setSelectedStationFromMap] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    fetchSummary()
      .then((res) => {
        if (res?.data) setSummary(res.data);
      })
      .catch(() => {});
  }, []);

  const handleSelectStation = (stationName) => {
    setSelectedStationFromMap(stationName);
    setActivePage('forecast');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateAdvisory = () => {
    setActivePage('advisory');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateMap = () => {
    setActivePage('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar activePage={activePage} setActivePage={setActivePage} summary={summary} />

      <main className="flex-1">
        {activePage === 'forecast' && (
          <ForecastPage
            initialStation={selectedStationFromMap}
            onNavigateAdvisory={handleNavigateAdvisory}
            onNavigateMap={handleNavigateMap}
            onSummaryLoaded={setSummary}
          />
        )}

        {activePage === 'advisory' && (
          <AdvisoryPage />
        )}

        {activePage === 'map' && (
          <MapPage onSelectStation={handleSelectStation} />
        )}

        {activePage === 'models' && (
          <ModelPerformancePage />
        )}

        {activePage === 'about' && (
          <AboutPage />
        )}
      </main>

      <Footer summary={summary} />
    </div>
  );
}
