import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import logoImage from '../assets/logo.png';
import './Header.css';
import { useLanguage } from '../useLanguage';
import { translations } from '../translations';
import { CSRF_HEADER, useAuthSession } from '../useAuthSession';
import { useFavorites } from '../features/favorites';
import { API_BASE_URL } from '../config';

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { lang, changeLanguage } = useLanguage();
  const { user, csrfToken, refreshSession } = useAuthSession();
  const t = translations[lang] || translations.ro;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const toggleMenu = () => setIsMenuOpen((prev) => !prev);
  const closeMenu = () => setIsMenuOpen(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setDropdownOpen(false);
    closeMenu();
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: csrfToken ? { [CSRF_HEADER]: csrfToken } : {},
      });
    } catch {
      // ignore network error on logout
    }
    await refreshSession();
    navigate('/');
  };

  const displayName = user
    ? (user.role === 'shelter' ? user.shelterName : user.firstName)?.trim() ||
      user.email.split('@')[0]
    : '';

  const dashboardPath = user?.role === 'shelter' ? '/panou-centru' : '/panoul-meu';
  const { favoritesCount } = useFavorites();
  const notificationsCount = 0;

  return (
    <header className="site-header">
      <Link to="/" className="logo-container" style={{ textDecoration: 'none' }} onClick={closeMenu}>
        <img src={logoImage} alt="FurEverHome Logo" style={{ height: '40px' }} />
        <div className="logo-text">
          <span className="logo-dark">FUREVER</span>
          <span className="logo-gold">HOME</span>
        </div>
      </Link>

      {/* Meniu Desktop */}
      <nav className="nav-menu desktop-nav">
        <Link to="/" className={`nav-item ${location.pathname === '/' ? 'active' : ''}`}>{t.navHome}</Link>
        <Link to="/ghidul-adoptatorului" className={`nav-item ${location.pathname === '/ghidul-adoptatorului' ? 'active' : ''}`}>{t.navGuide}</Link>
        <Link to="/catalog" className={`nav-item ${location.pathname === '/catalog' ? 'active' : ''}`}>{t.navCatalog}</Link>
        <Link to="/adaposturi" className={`nav-item ${location.pathname === '/adaposturi' ? 'active' : ''}`}>{t.navShelters}</Link>
        <Link to="/colaborari" className={`nav-item ${location.pathname === '/colaborari' ? 'active' : ''}`}>{t.navCollaborators}</Link>
        <Link to="/despre-noi" className={`nav-item ${location.pathname === '/despre-noi' ? 'active' : ''}`}>{t.navAbout}</Link>
      </nav>

      {/* Meniu Mobil (Hamburger) */}
      <nav className={`nav-menu mobile-nav ${isMenuOpen ? 'open' : ''}`}>
        {user ? (
          <>
            <Link
              to={dashboardPath}
              className={`nav-item ${location.pathname === dashboardPath ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {lang === 'en' ? 'My Dashboard' : 'Panoul meu'}
            </Link>
            <Link
              to="/catalog"
              className={`nav-item ${location.pathname === '/catalog' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {lang === 'en' ? 'Available animals' : 'Animale disponibile'}
            </Link>
            <Link
              to="/adaposturi"
              className={`nav-item ${location.pathname === '/adaposturi' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {t.navShelters}
            </Link>
            <Link
              to="/ghidul-adoptatorului"
              className={`nav-item ${location.pathname === '/ghidul-adoptatorului' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {t.navGuide}
            </Link>

            <hr className="mobile-menu-divider" />

            <Link
              to="/favorite"
              className={`nav-item ${location.pathname === '/favorite' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {lang === 'en'
                ? `Favorites${favoritesCount > 0 ? ` (${favoritesCount})` : ''}`
                : `Favorite${favoritesCount > 0 ? ` (${favoritesCount})` : ''}`}
            </Link>
            <Link
              to="/cereri-adoptie"
              className={`nav-item ${location.pathname === '/cereri-adoptie' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {lang === 'en' ? 'My adoption requests' : 'Cererile mele de adopție'}
            </Link>
            <Link
              to="/notificari"
              className={`nav-item ${location.pathname === '/notificari' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {lang === 'en'
                ? `Notifications${notificationsCount > 0 ? ` (${notificationsCount})` : ''}`
                : `Notificări${notificationsCount > 0 ? ` (${notificationsCount})` : ''}`}
            </Link>
            <Link
              to="/profil"
              className={`nav-item ${location.pathname === '/profil' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {lang === 'en' ? 'My profile' : 'Profilul meu'}
            </Link>

            <button
              type="button"
              className="btn-auth-mobile"
              onClick={handleLogout}
            >
              {lang === 'en' ? 'Sign out' : 'Ieși din cont'}
            </button>
          </>
        ) : (
          <>
            <Link to="/" className={`nav-item ${location.pathname === '/' ? 'active' : ''}`} onClick={closeMenu}>{t.navHome}</Link>
            <Link to="/ghidul-adoptatorului" className={`nav-item ${location.pathname === '/ghidul-adoptatorului' ? 'active' : ''}`} onClick={closeMenu}>{t.navGuide}</Link>
            <Link to="/catalog" className={`nav-item ${location.pathname === '/catalog' ? 'active' : ''}`} onClick={closeMenu}>{t.navCatalog}</Link>
            <Link to="/adaposturi" className={`nav-item ${location.pathname === '/adaposturi' ? 'active' : ''}`} onClick={closeMenu}>{t.navShelters}</Link>
            <Link to="/colaborari" className={`nav-item ${location.pathname === '/colaborari' ? 'active' : ''}`} onClick={closeMenu}>{t.navCollaborators}</Link>
            <Link to="/despre-noi" className={`nav-item ${location.pathname === '/despre-noi' ? 'active' : ''}`} onClick={closeMenu}>{t.navAbout}</Link>

            <Link
              to="/login"
              className={`btn-auth-mobile ${location.pathname === '/login' ? 'active' : ''}`}
              onClick={closeMenu}
            >
              {t.navLogin || 'Autentificare'}
            </Link>
          </>
        )}
      </nav>

      <div className="header-actions">
        {user ? (
          <div className="user-header-controls">
            {/* Buton Favorite */}
            <Link
              to="/favorite"
              className="header-icon-btn"
              aria-label={lang === 'en' ? 'Favorites' : 'Favorite'}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" />
              </svg>
              {favoritesCount > 0 && <span className="header-icon-badge">{favoritesCount}</span>}
            </Link>

            {/* Buton Notificări */}
            <button
              type="button"
              className="header-icon-btn"
              aria-label={lang === 'en' ? 'Notifications' : 'Notificări'}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {notificationsCount > 0 && <span className="header-icon-badge">{notificationsCount}</span>}
            </button>

            {/* Pill maro "Salut, Andrei ▾" */}
            <div className="user-menu-wrapper" ref={dropdownRef}>
              <button
                type="button"
                className="btn-user-pill"
                onClick={() => setDropdownOpen((prev) => !prev)}
                aria-expanded={dropdownOpen}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>{lang === 'en' ? `Hi, ${displayName}` : `Salut, ${displayName}`}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="user-dropdown-menu">
                  <Link to={dashboardPath} onClick={() => setDropdownOpen(false)}>
                    {lang === 'en' ? 'My Dashboard' : 'Panoul meu'}
                  </Link>
                  <Link to="/profil" onClick={() => setDropdownOpen(false)}>
                    {lang === 'en' ? 'My profile' : 'Profilul meu'}
                  </Link>
                  <button type="button" onClick={handleLogout}>
                    {lang === 'en' ? 'Sign out' : 'Ieși din cont'}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <Link to="/login" className={`btn-auth ${location.pathname === '/login' ? 'active' : ''}`}>
            {t.navLogin || 'Autentificare'}
          </Link>
        )}

        <div className="lang-toggle">
          <button
            className={`lang-btn ${lang === 'ro' ? 'active' : ''}`}
            onClick={() => changeLanguage('ro')}
          >
            RO
          </button>
          <button
            className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
            onClick={() => changeLanguage('en')}
          >
            EN
          </button>
        </div>

        <button
          className={`mobile-menu-btn ${isMenuOpen ? 'is-open' : ''}`}
          onClick={toggleMenu}
          aria-label="Meniu"
          aria-expanded={isMenuOpen}
        >
          {isMenuOpen ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3F2C20" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <>
              <span></span>
              <span></span>
              <span></span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}