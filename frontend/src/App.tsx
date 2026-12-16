import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AssessmentProvider } from './hooks/useAssessment';
import { AppLayout } from './layouts/AppLayout';
import { OverviewPage } from './pages/OverviewPage';
import { PredictPage } from './pages/PredictPage';
import { ExplainabilityPage } from './pages/ExplainabilityPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { ComparisonPage } from './pages/ComparisonPage';
import { HistoryPage } from './pages/HistoryPage';
import { AboutPage } from './pages/AboutPage';

export const AppRoutes: React.FC = () => (
  <AppLayout>
    <Routes>
      <Route path="/" element={<OverviewPage />} />
      <Route path="/predict" element={<PredictPage />} />
      <Route path="/explain" element={<ExplainabilityPage />} />
      <Route path="/simulator" element={<SimulatorPage />} />
      <Route path="/comparison" element={<ComparisonPage />} />
      <Route path="/history" element={<HistoryPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </AppLayout>
);

export const App: React.FC = () => (
  <BrowserRouter>
    <AssessmentProvider>
      <AppRoutes />
    </AssessmentProvider>
  </BrowserRouter>
);

export default App;
