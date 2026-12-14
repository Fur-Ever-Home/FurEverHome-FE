import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Routes, Route, matchPath, useLocation } from 'react-router-dom';
import { API_BASE_URL } from './config';
import { useAuthSession } from './useAuthSession';
import Header from './components/Header';
import HeaderLogin from './components/headerLogin.tsx';
import './components/Header.css';
import './components/headerLogin.css';
import ContactCentre from './pages/ContactCentre';

const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Încărcare leneșă (code-splitting) pentru fiecare rută
const Home = lazy(() => import('./pages/Home'));
const GhidulAdoptatorului = lazy(() => import('./pages/GhidulAdoptatorului'));
const Catalog = lazy(() => import('./pages/Catalog'));
const Adaposturi = lazy(() => import('./pages/Adaposturi'));
const Colaborari = lazy(() => import('./pages/Colaborari'));
const DespreNoi = lazy(() => import('./pages/DespreNoi'));
const Login = lazy(() => import('./pages/Login'));
const AnimalProfile = lazy(() => import('./pages/AnimalProfile'));
const FormularAdoptie = lazy(() => import('./pages/FormularAdoptie'));
const PanoulMeu = lazy(() => import('./pages/PanoulMeu'));
const CenterPortal = lazy(() => import('./pages/shelter/CenterPortal'));
const Favorite = lazy(() => import('./pages/Favorite'));
const CereriAdoptie = lazy(() => import('./pages/CereriAdoptie'));
const ProfilulMeu = lazy(() => import('./pages/ProfilulMeu'));
const DetaliiCerere = lazy(() => import('./pages/DetaliiCerere'));
const DetaliiDonatie = lazy(() => import('./pages/DetaliiDonatie'));
const PlataCard = lazy(() => import('./pages/PlataCard'));
const ConfirmareDonatie = lazy(() => import('./pages/ConfirmareDonatie'));
const AdoptiiDistanta = lazy(() => import('./pages/AdoptiiDistanta'));
const Notificari = lazy(() => import('./pages/Notificari'));
const PlataDonatieColaborari = lazy(() => import('./pages/PlataDonatieColaborari'));

// Pagini legale
const InformatiiLegale = lazy(() => import('./components/informatii_legale'));
const PoliticaConfidentialitate = lazy(() => import('./components/politica-confidentialitate'));
const PoliticaCookies = lazy(() => import('./components/politica-cookies'));
const GDPR = lazy(() => import('./components/GDPR'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, hash]);

  return null;
}

function ActiveHeader() {
  const { user } = useAuthSession();
  const { pathname } = useLocation();
  const hasCachedUser = (() => {
    try {
      return Boolean(window.localStorage.getItem('fureverhome_auth_user_cache'));
    } catch {
      return false;
    }
  })();

  const isLoggedIn = Boolean(user || hasCachedUser);

  if (matchPath('/panou-centru/*', pathname) || pathname === '/contact-centre') return null;
  return isLoggedIn ? <HeaderLogin /> : <Header />;
}

export default function App() {
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/animals/count`).catch(() => {});
  }, []);

  return (
    <>
      <ScrollToTop />
      <ActiveHeader />
      <Suspense fallback={<div style={{ minHeight: '100vh', backgroundColor: '#FDFBF7' }} />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ghidul-adoptatorului" element={<GhidulAdoptatorului />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/adaposturi" element={<Adaposturi />} />
          <Route path="/colaborari" element={<Colaborari />} />
          <Route path="/despre-noi" element={<DespreNoi />} />
          <Route path="/login" element={<Login />} />
          <Route path="/animal/:id" element={<AnimalProfile />} />
          <Route path="/panoul-meu" element={<PanoulMeu />} />
          <Route path="/panou-centru/*" element={<CenterPortal />} />
          <Route path="/favorite" element={<Favorite />} />
          <Route path="/cereri-adoptie" element={<CereriAdoptie />} />
          <Route path="/cererile-mele" element={<Navigate to="/cereri-adoptie" replace />} />
          <Route path="/adoptii-distanta" element={<AdoptiiDistanta />} />
          <Route path="/notificari" element={<Notificari />} />
          <Route path="/profilul-meu" element={<ProfilulMeu />} />
          <Route path="/profil" element={<Navigate to="/profilul-meu" replace />} />
          <Route path="/detalii-cerere/:id" element={<DetaliiCerere />} />
          <Route path="/detalii-donatie" element={<DetaliiDonatie />} />
          <Route path="/detalii-donatie/:id" element={<DetaliiDonatie />} />
          <Route path="/formular-adoptie/:id" element={<FormularAdoptie />} />
          <Route path="/plata-card" element={<PlataCard />} />
          <Route path="/plata-card/:id" element={<PlataCard />} />
          <Route path="/plata-donatie" element={<PlataDonatieColaborari />} />
          <Route path="/confirmare-donatie" element={<ConfirmareDonatie />} />
          <Route path="/contact-centre" element={<ContactCentre />} />

          {/* Rutele pentru paginile legale */}
          <Route path="/informatii-legale" element={<InformatiiLegale />} />
          <Route path="/politica-confidentialitate" element={<PoliticaConfidentialitate />} />
          <Route path="/politica-cookies" element={<PoliticaCookies />} />
          <Route path="/GDPR" element={<GDPR />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}