import { useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import FloatingBtn from '../components/floating-btn';
import logo from '../assets/logo.png';
import { API_BASE_URL } from '../config';
import { CSRF_HEADER, useAuthSession } from '../useAuthSession';
import { useLanguage } from '../useLanguage';
import { centerPath, centerSections } from './shelter/centerData';
import './shelter/CenterPortal.css';

export default function ContactCentre() {
  const { lang, changeLanguage } = useLanguage();
  const { user, csrfToken, refreshSession } = useAuthSession();
  const navigate = useNavigate();
  const isEn = lang === 'en';
  const t = (ro: string, en: string) => (isEn ? en : ro);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const accountMenu = useRef<HTMLDetailsElement>(null);

  const centerName =
    user?.shelterName ||
    t('Cont centru', 'Center account');

  async function logout() {
    setLoggingOut(true);
    try {
      const result = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: csrfToken ? { [CSRF_HEADER]: csrfToken } : {},
      });
      if (!result.ok && result.status !== 401) throw new Error();
      try {
        localStorage.removeItem('fureverhome_auth_user_cache');
      } catch {}
      await refreshSession();
      navigate('/', { replace: true });
    } catch {
      // ignore
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="center-shell">
      <header className="center-header site-header">
        <div className="center-header-inner">
          <Link to={centerPath} className="center-brand logo-container">
            <img src={logo} alt="" />
            <span className="logo-text">
              <span className="logo-dark">FUREVER</span>
              <span className="logo-gold">HOME</span>
            </span>
          </Link>

          <nav className="center-desktop-nav" aria-label={t('Navigare centru', 'Center navigation')}>
            {centerSections.slice(0, -1).map(([key, ro, en]) => (
              <NavLink className="nav-item" key={key} end to={key === 'panou' ? centerPath : `${centerPath}/${key}`}>
                {t(ro, en)}
              </NavLink>
            ))}
          </nav>

          <div className="center-header-actions">
            {user && (
              <details className="center-account center-desktop-only" ref={accountMenu}>
                <summary className="btn-user-pill">{centerName}</summary>
                <div className="user-dropdown-menu">
                  <Link
                    to={centerPath + '/setari'}
                    onClick={() => {
                      if (accountMenu.current) accountMenu.current.open = false;
                    }}
                  >
                    {t('Setările centrului', 'Center settings')}
                  </Link>
                  <button
                    type="button"
                    className="center-logout-danger"
                    disabled={loggingOut}
                    onClick={logout}
                  >
                    {t('Deconectare', 'Sign out')}
                  </button>
                </div>
              </details>
            )}

            <div className="lang-toggle" role="group" aria-label={t('Limba site-ului', 'Site language')}>
              <button
                type="button"
                aria-label="Română"
                className={lang === 'ro' ? 'lang-btn active' : 'lang-btn'}
                aria-pressed={lang === 'ro'}
                onClick={() => changeLanguage('ro')}
              >
                RO
              </button>
              <button
                type="button"
                aria-label="English"
                className={lang === 'en' ? 'lang-btn active' : 'lang-btn'}
                aria-pressed={lang === 'en'}
                onClick={() => changeLanguage('en')}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              className={mobileMenuOpen ? 'center-hamburger open' : 'center-hamburger'}
              aria-label={mobileMenuOpen ? t('Închide meniul', 'Close menu') : t('Deschide meniul', 'Open menu')}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <>
            <div className="center-mobile-backdrop" onClick={() => setMobileMenuOpen(false)} />
            <div className="center-mobile-drawer" role="dialog" aria-label={t('Meniu mobil centru', 'Center mobile menu')}>
              <nav className="center-mobile-nav" aria-label={t('Navigare mobilă centru', 'Center mobile navigation')}>
                {centerSections.slice(0, -1).map(([key, ro, en]) => (
                  <NavLink
                    key={key}
                    end
                    className="center-mobile-link"
                    to={key === 'panou' ? centerPath : `${centerPath}/${key}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {t(ro, en)}
                  </NavLink>
                ))}
              </nav>

              {user && (
                <>
                  <div className="center-mobile-divider" />
                  <div className="center-mobile-secondary">
                    <NavLink
                      className="center-mobile-link"
                      to={centerPath + '/setari'}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {t('Setările centrului', 'Center settings')} · {centerName}
                    </NavLink>
                  </div>
                  <button
                    type="button"
                    className="center-mobile-logout"
                    disabled={loggingOut}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void logout();
                    }}
                  >
                    {t('Deconectare', 'Sign out')}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </header>

      <main className="center-content center-stack" style={{ maxWidth: '820px' }}>
        <div className="center-page-head">
          <div>
            <p className="center-page-kicker">
              {t('SUPORT CENTRE ȘI ADĂPOSTURI', 'CENTER & SHELTER SUPPORT')}
            </p>
            <h1>
              {t('Contact pentru centre și adăposturi', 'Contact for Partner Centers')}
            </h1>
            <p>
              {t(
                'Ai nevoie de ajutor cu contul centrului, publicarea animalelor, gestionarea cererilor de adopție sau donații? Contactează direct echipa noastră dedicată.',
                'Need assistance with your shelter account, animal listings, adoption requests, or donations? Reach out directly to our dedicated support team.'
              )}
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '18px' }}>
          <div className="center-panel" style={{ padding: '22px' }}>
            <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8B7B6E', marginBottom: '6px' }}>
              {t('TELEFON', 'PHONE')}
            </span>
            <a href="tel:+40740123456" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#3F2C20', textDecoration: 'none' }}>
              +40 740 123 456
            </a>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#6F6258' }}>
              {t('Linie directă pentru centre', 'Direct line for shelters')}
            </p>
          </div>

          <div className="center-panel" style={{ padding: '22px' }}>
            <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8B7B6E', marginBottom: '6px' }}>
              EMAIL
            </span>
            <a href="mailto:fureverhome.contact@gmail.com" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#B78242', textDecoration: 'none', wordBreak: 'break-all' }}>
              fureverhome.contact@gmail.com
            </a>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#6F6258' }}>
              {t('Răspuns în maximum 24h', 'Response within 24 hours')}
            </p>
          </div>

          <div className="center-panel" style={{ padding: '22px' }}>
            <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8B7B6E', marginBottom: '6px' }}>
              {t('PROGRAM', 'WORKING HOURS')}
            </span>
            <strong style={{ display: 'block', fontSize: '1.05rem', color: '#3F2C20' }}>
              {t('Luni – Vineri: 09:00 – 18:00', 'Mon – Fri: 09:00 – 18:00')}
            </strong>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#6F6258' }}>
              {t('Sâmbătă – Duminică: Închis', 'Sat – Sun: Closed')}
            </p>
          </div>
        </div>
      </main>

      <footer className="center-footer">
        <span>FurEverHome · {t('Portal centru de adopție', 'Adoption center portal')}</span>
        <div className="center-inline" style={{ gap: '16px' }}>
          <Link to={centerPath} style={{ color: '#8b5a28', fontWeight: 700, textDecoration: 'none' }}>
            ← {t('Înapoi la panoul centrului', 'Back to center dashboard')}
          </Link>
        </div>
      </footer>

      <FloatingBtn />
    </div>
  );
}