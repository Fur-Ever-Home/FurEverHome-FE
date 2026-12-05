import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import logoImage from '../assets/logo.png';
import './headerLogin.css';
import { useLanguage } from '../useLanguage';
import { translations } from '../translations';
import { headerTranslations } from '../headerTranslations';
import { CSRF_HEADER, useAuthSession } from '../useAuthSession';
import { API_BASE_URL } from '../config';

interface NotificationItem {
  id: number | string;
  title: string;
  description: string;
  timeAgo: string;
  unread: boolean;
}

export default function HeaderLogin() {
  const location = useLocation();
  const navigate = useNavigate();
  const { lang, changeLanguage } = useLanguage();
  const { user, csrfToken, refreshSession } = useAuthSession();
  const t = translations[lang] || translations.ro;
  const h = headerTranslations[lang] || headerTranslations.ro;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const notificationsRef = useRef<HTMLDivElement | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>(
    lang === 'en'
      ? [
          {
            id: 1,
            title: 'Request for Bruno received',
            description: 'Lăbuțe din Copou Shelter is reviewing your request.',
            timeAgo: '2 hours ago',
            unread: true,
          },
          {
            id: 2,
            title: 'A favorite animal became available',
            description: 'Luna is available for adoption again.',
            timeAgo: 'Yesterday',
            unread: true,
          },
          {
            id: 3,
            title: 'Complete your pre-adoption profile',
            description: 'Your profile is complete. You can schedule a visit.',
            timeAgo: '3 days ago',
            unread: true,
          },
        ]
      : [
          {
            id: 1,
            title: 'Cererea pentru Bruno a fost primită',
            description: 'Adăpostul Lăbuțe din Copou îți analizează cererea.',
            timeAgo: 'Acum 2 ore',
            unread: true,
          },
          {
            id: 2,
            title: 'Un animal favorit s-a eliberat',
            description: 'Luna este din nou disponibilă pentru adopție.',
            timeAgo: 'Ieri',
            unread: true,
          },
          {
            id: 3,
            title: 'Completează-ți profilul pre-adopție',
            description: 'Profilul tău este complet. Poți programa o vizită.',
            timeAgo: 'Acum 3 zile',
            unread: true,
          },
        ]
  );

  useEffect(() => {
    setNotifications((prev) =>
      prev.map((item, idx) => {
        const texts =
          lang === 'en'
            ? [
                {
                  title: 'Request for Bruno received',
                  description: 'Lăbuțe din Copou Shelter is reviewing your request.',
                  timeAgo: '2 hours ago',
                },
                {
                  title: 'A favorite animal became available',
                  description: 'Luna is available for adoption again.',
                  timeAgo: 'Yesterday',
                },
                {
                  title: 'Complete your pre-adoption profile',
                  description: 'Your profile is complete. You can schedule a visit.',
                  timeAgo: '3 days ago',
                },
              ]
            : [
                {
                  title: 'Cererea pentru Bruno a fost primită',
                  description: 'Adăpostul Lăbuțe din Copou îți analizează cererea.',
                  timeAgo: 'Acum 2 ore',
                },
                {
                  title: 'Un animal favorit s-a eliberat',
                  description: 'Luna este din nou disponibilă pentru adopție.',
                  timeAgo: 'Ieri',
                },
                {
                  title: 'Completează-ți profilul pre-adopție',
                  description: 'Profilul tău este complet. Poți programa o vizită.',
                  timeAgo: 'Acum 3 zile',
                },
              ];
        return texts[idx] ? { ...item, ...texts[idx] } : item;
      })
    );
  }, [lang]);

  const toggleMenu = () => setIsMenuOpen((prev) => !prev);
  const closeMenu = () => setIsMenuOpen(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setDropdownOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleLogout = async () => {
    setDropdownOpen(false);
    setNotificationsOpen(false);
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
  const profilePath = '/profilul-meu';
  const requestsPath = '/cereri-adoptie';
  const favoritesPath = '/favorite';

  const favoritesCount = 3;
  const notificationsCount = notifications.filter((n) => n.unread).length;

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
        {user ? (
          <>
            <Link to={dashboardPath} className={`nav-item ${location.pathname === dashboardPath ? 'active' : ''}`}>
              {h.dashboard}
            </Link>
            <Link to="/catalog" className={`nav-item ${location.pathname === '/catalog' ? 'active' : ''}`}>
              {h.availableAnimals}
            </Link>
            <Link to="/adaposturi" className={`nav-item ${location.pathname === '/adaposturi' ? 'active' : ''}`}>
              {h.shelters}
            </Link>
            <Link to="/ghidul-adoptatorului" className={`nav-item ${location.pathname === '/ghidul-adoptatorului' ? 'active' : ''}`}>
              {h.adoptionGuide}
            </Link>
          </>
        ) : (
          <>
            <Link to="/" className={`nav-item ${location.pathname === '/' ? 'active' : ''}`}>{t.navHome}</Link>
            <Link to="/ghidul-adoptatorului" className={`nav-item ${location.pathname === '/ghidul-adoptatorului' ? 'active' : ''}`}>{t.navGuide}</Link>
            <Link to="/catalog" className={`nav-item ${location.pathname === '/catalog' ? 'active' : ''}`}>{t.navCatalog}</Link>
            <Link to="/adaposturi" className={`nav-item ${location.pathname === '/adaposturi' ? 'active' : ''}`}>{t.navShelters}</Link>
            <Link to="/colaborari" className={`nav-item ${location.pathname === '/colaborari' ? 'active' : ''}`}>{t.navCollaborators}</Link>
            <Link to="/despre-noi" className={`nav-item ${location.pathname === '/despre-noi' ? 'active' : ''}`}>{t.navAbout}</Link>
          </>
        )}
      </nav>

      {/* Meniu Mobil (Hamburger / Dropdown) */}
      <nav className={`nav-menu mobile-nav ${isMenuOpen ? 'open' : ''}`}>
        {user ? (
          <>
            <Link to={dashboardPath} className={`nav-item ${location.pathname === dashboardPath ? 'active' : ''}`} onClick={closeMenu}>
              {h.dashboard}
            </Link>
            <Link to="/catalog" className={`nav-item ${location.pathname === '/catalog' ? 'active' : ''}`} onClick={closeMenu}>
              {h.availableAnimals}
            </Link>
            <Link to="/adaposturi" className={`nav-item ${location.pathname === '/adaposturi' ? 'active' : ''}`} onClick={closeMenu}>
              {h.shelters}
            </Link>
            <Link to="/ghidul-adoptatorului" className={`nav-item ${location.pathname === '/ghidul-adoptatorului' ? 'active' : ''}`} onClick={closeMenu}>
              {h.adoptionGuide}
            </Link>

            <hr className="mobile-menu-divider" />

            <Link to={favoritesPath} className={`nav-item ${location.pathname === favoritesPath ? 'active' : ''}`} onClick={closeMenu}>
              {`${h.favorites}${favoritesCount > 0 ? ` (${favoritesCount})` : ''}`}
            </Link>
            <Link to={requestsPath} className={`nav-item ${location.pathname === requestsPath ? 'active' : ''}`} onClick={closeMenu}>
              {h.myAdoptionRequests}
            </Link>
            <Link to="/notificari" className={`nav-item ${location.pathname === '/notificari' ? 'active' : ''}`} onClick={closeMenu}>
              {`${h.notifications}${notificationsCount > 0 ? ` (${notificationsCount})` : ''}`}
            </Link>
            <Link to={profilePath} className={`nav-item ${location.pathname === profilePath ? 'active' : ''}`} onClick={closeMenu}>
              {h.myProfile}
            </Link>

            <button type="button" className="btn-auth-mobile" onClick={handleLogout}>
              {h.logout}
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

            <Link to="/login" className={`btn-auth-mobile ${location.pathname === '/login' ? 'active' : ''}`} onClick={closeMenu}>
              {t.navLogin || 'Autentificare'}
            </Link>
          </>
        )}
      </nav>

      <div className="header-actions">
        {user ? (
          <div className="user-header-controls">
            {/* Buton Favorite */}
            <Link to={favoritesPath} className="header-icon-btn" aria-label={h.favoritesAria}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" />
              </svg>
              {favoritesCount > 0 && <span className="header-icon-badge">{favoritesCount}</span>}
            </Link>

            {/* Buton Notificări + Pop-up */}
            <div className="notifications-wrapper" ref={notificationsRef}>
              <button
                type="button"
                className="header-icon-btn"
                aria-label={h.notificationsAria}
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setDropdownOpen(false);
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {notificationsCount > 0 && <span className="header-icon-badge">{notificationsCount}</span>}
              </button>

              {notificationsOpen && (
                <div className="notifications-popup" role="dialog" aria-label={h.notifications}>
                  <div className="notifications-popup-header">
                    <h4 className="notifications-popup-title">{h.notifications}</h4>
                    <button
                      type="button"
                      className="notifications-mark-read"
                      onClick={handleMarkAllAsRead}
                    >
                      {lang === 'en' ? 'Mark all as read' : 'Marchează-le ca citite'}
                    </button>
                  </div>

                  <div className="notifications-popup-list">
                    {notifications.map((item) => (
                      <div key={item.id} className="notification-entry">
                        <span className={`notification-dot ${item.unread ? 'is-active' : 'is-read'}`} />
                        <div className="notification-content">
                          <p className="notification-title">{item.title}</p>
                          <p className="notification-desc">{item.description}</p>
                          <span className="notification-time">{item.timeAgo}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="notifications-popup-footer">
                    <Link
                      to="/notificari"
                      className="notifications-view-all"
                      onClick={() => setNotificationsOpen(false)}
                    >
                      {lang === 'en' ? 'View all notifications' : 'Vezi toate notificările'}
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Pill maro cu dropdown */}
            <div className="user-menu-wrapper" ref={dropdownRef}>
              <button
                type="button"
                className="btn-user-pill"
                onClick={() => {
                  setDropdownOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                aria-expanded={dropdownOpen}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>{`${h.greeting}, ${displayName}`}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="user-dropdown-menu">
                  <Link to={profilePath} onClick={() => setDropdownOpen(false)}>
                    {h.myProfile}
                  </Link>
                  <Link to={requestsPath} onClick={() => setDropdownOpen(false)}>
                    {h.myAdoptionRequests}
                  </Link>
                  <Link to={favoritesPath} onClick={() => setDropdownOpen(false)}>
                    {h.favoriteAnimals}
                  </Link>
                  <hr className="dropdown-divider" />
                  <button type="button" onClick={handleLogout}>
                    {h.logout}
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
          <button className={`lang-btn ${lang === 'ro' ? 'active' : ''}`} onClick={() => changeLanguage('ro')}>
            RO
          </button>
          <button className={`lang-btn ${lang === 'en' ? 'active' : ''}`} onClick={() => changeLanguage('en')}>
            EN
          </button>
        </div>

        <button
          className={`mobile-menu-btn ${isMenuOpen ? 'is-open' : ''}`}
          onClick={toggleMenu}
          aria-label={h.menuAria}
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