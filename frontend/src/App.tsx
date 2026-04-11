import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { FCMProvider } from './context/FCMContext';
import { ProtectedRoute } from './components/ProtectedRoute';

import { IntroPage }           from './pages/Intro';
import { LoginPage }           from './pages/Login';
import { NuovoTorneoPage }     from './pages/NuovoTorneo';
import { CreaTorneoPage }      from './pages/CreaTorneo';
import { HomePage }            from './pages/Home';
import { TorneiPage }          from './pages/Tornei';
import { TournamentsDetailPage } from './pages/TournamentsDetailPage';
import { ProfiloPage }         from './pages/Profilo';
import { NotifichePage }       from './pages/Notifiche';
import {
  InventarioPage,
  ComboPage,
  StatistichePage,
} from './pages/SharedPages';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
        <FCMProvider>
        <Routes>
					{/* Mostriamo intro solo all’avvio */}
					<Route path="/" element={<IntroPage />} />

					{/* Public */}
					<Route path="/login" element={<LoginPage />} />

					{/* Protected */}
					<Route path="/home" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />

          <Route path="/tornei" element={
            <ProtectedRoute><TorneiPage /></ProtectedRoute>
          } />

          {/* Admin: tournament creation — MUST be before /tornei/:id */}
          <Route path="/tornei/nuovo" element={
            <ProtectedRoute><NuovoTorneoPage /></ProtectedRoute>
          } />
          <Route path="/tornei/nuovo/:type" element={
            <ProtectedRoute><CreaTorneoPage /></ProtectedRoute>
          } />

          <Route path="/tornei/:id" element={
            <ProtectedRoute><TournamentsDetailPage /></ProtectedRoute>
          } />

          <Route path="/profilo" element={
            <ProtectedRoute><ProfiloPage /></ProtectedRoute>
          } />

          <Route path="/notifiche" element={
            <ProtectedRoute><NotifichePage /></ProtectedRoute>
          } />

          <Route path="/inventario" element={
            <ProtectedRoute><InventarioPage /></ProtectedRoute>
          } />

          <Route path="/combo" element={
            <ProtectedRoute><ComboPage /></ProtectedRoute>
          } />

          <Route path="/statistiche" element={
            <ProtectedRoute><StatistichePage /></ProtectedRoute>
          } />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </FCMProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
