import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { FCMProvider } from './context/FCMContext';
import { ProtectedRoute } from './components/ProtectedRoute';

import { IntroPage }           from './pages/Intro';
import { LoginPage }           from './pages/Login';
import { HomePage }            from './pages/Home';
import { TorneiPage }          from './pages/Tornei';
import { TorneoDettaglioPage } from './pages/TorneoDettaglio';
import { ProfiloPage }         from './pages/Profilo';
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
          {/* Public */}
          <Route path="/intro" element={<IntroPage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Protected */}
          <Route path="/" element={
            <ProtectedRoute><HomePage /></ProtectedRoute>
          } />

          <Route path="/tornei" element={
            <ProtectedRoute><TorneiPage /></ProtectedRoute>
          } />

          <Route path="/tornei/:id" element={
            <ProtectedRoute><TorneoDettaglioPage /></ProtectedRoute>
          } />

          <Route path="/profilo" element={
            <ProtectedRoute><ProfiloPage /></ProtectedRoute>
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
