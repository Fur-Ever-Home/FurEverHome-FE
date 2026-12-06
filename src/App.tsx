import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { API_BASE_URL } from './config';
import { adopterProfilePath } from './data/adopterProfile';
import './components/Header.css';
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Încărcare leneșă (code-splitting) pentru fiecare rută
const Home = lazy(() => import('./pages/Home'));
const GhidulAdoptatorului = lazy(() => import('./pages/GhidulAdoptatorului'));
const Catalog = lazy(() => import('./pages/Catalog'));
const Adaposturi = lazy(() => import('./pages/Adaposturi'));
const Colaborari = lazy(() => import('./pages/Colaborari'));
const DespreNoi = lazy(() => import('./pages/DespreNoi'));
const Login = lazy(() => import('./pages/Login'));
const AdopterProfile = lazy(() => import('./pages/AdopterProfile'));
const AnimalProfile = lazy(() => import('./pages/AnimalProfile'));

// Pagini legale
const InformatiiLegale = lazy(() => import('./components/informatii_legale'));
const PoliticaConfidentialitate = lazy(() => import('./components/politica-confidentialitate'));
const PoliticaCookies = lazy(() => import('./components/politica-cookies'));
const GDPR = lazy(() => import('./components/GDPR'));

export default function App() {
  // Trezește instanța Render în fundal fără a bloca randarea UI-ului
 useEffect(() => {
    fetch(`${API_BASE_URL}/api/animals/count`).catch(() => {});
  }, []);

  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', backgroundColor: '#FDFBF7' }} />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/ghidul-adoptatorului" element={<GhidulAdoptatorului />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/adaposturi" element={<Adaposturi />} />
        <Route path="/colaborari" element={<Colaborari />} />
        <Route path="/despre-noi" element={<DespreNoi />} />
        <Route path="/login" element={<Login />} />
        <Route path={adopterProfilePath} element={<AdopterProfile />} />
        <Route path="/profilul-meu" element={<AdopterProfile />} />
        <Route path="/animal/:id" element={<AnimalProfile />} />

        {/* Rutele pentru paginile legale */}
        <Route path="/informatii-legale" element={<InformatiiLegale />} />
        <Route path="/politica-confidentialitate" element={<PoliticaConfidentialitate />} />
        <Route path="/politica-cookies" element={<PoliticaCookies />} />
        <Route path="/GDPR" element={<GDPR />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}