import { Link } from 'react-router-dom';
import logoIcon from '../assets/logo.png';
import './Footer.css';
import { useLanguage } from '../useLanguage';
import { translations } from '../translations';

export default function Footer() {
  const { lang } = useLanguage();
  const t = translations[lang];
  return (
    <footer className="site-footer">
      <div className="footer-content">
        <div className="footer-brand">
          <div className="footer-logo-container">
            <img src={logoIcon} alt="FurEverHome Logo" className="footer-logo-icon" />
            <span className="footer-logo-text">FUREVER<span className="footer-logo-highlight">HOME</span></span>
          </div>
          <p className="footer-description">
            {t.footerDesc}
          </p>
          <a href="mailto:fureverhome.contact@gmail.com" className="footer-contact-email">
            fureverhome.contact@gmail.com
          </a>
        </div>

        <div className="footer-links-column">
          <Link to="/contact-centre" className="footer-link font-bold" onClick={() => window.scrollTo(0, 0)}>
            {lang === 'en' ? 'Center & Shelter Contact' : 'Contact centre și adăposturi'}
          </Link>
          <Link to="/informatii-legale" className="footer-link font-bold" onClick={() => window.scrollTo(0, 0)}>
            {t.footerLegalTitle}
          </Link>
          <Link to="/politica-confidentialitate" className="footer-link">{t.footerPrivacy}</Link>
          <Link to="/politica-cookies" className="footer-link">{t.footerCookies}</Link>
          <Link to="/gdpr" className="footer-link">{t.footerGdpr}</Link>
        </div>
      </div>

      <div className="footer-divider"></div>

      <div className="footer-bottom">
        <p className="footer-copyright">
          {t.footerCopyright}
        </p>
      </div>
    </footer>
  );
}