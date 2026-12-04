import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useLanguage } from '../useLanguage';
import dogIcon from '../assets/dog-icon.svg';

export default function NotFoundPage() {
  const { lang } = useLanguage();
  const isEn = lang?.toLowerCase() === 'en';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#FDFBF7' }}>
      <Header />

      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '60px 20px',
          color: '#3F2C20',
        }}
      >
        <img
          src={dogIcon}
          alt="FurEver Home"
          style={{ width: '90px', height: '90px', marginBottom: '20px', opacity: 0.9 }}
        />

        <span
          style={{
            fontSize: '4.5rem',
            fontWeight: 700,
            lineHeight: 1,
            color: '#A66E38',
            marginBottom: '12px',
          }}
        >
          404
        </span>

        <h1 style={{ fontSize: '1.75rem', marginBottom: '12px', color: '#3F2C20' }}>
          {isEn ? 'Oops! This page got lost.' : 'Ups! Această pagină s-a rătăcit.'}
        </h1>

        <p style={{ maxWidth: '460px', fontSize: '1rem', lineHeight: 1.6, color: '#5D534A', marginBottom: '28px' }}>
          {isEn
            ? 'The page you are looking for does not exist or has been moved. Let’s take you back to our furry friends!'
            : 'Pagina pe care o cauți nu există sau a fost mutată. Hai să ne întoarcem la prietenii noștri blănoși!'}
        </p>

        <Link
          to="/"
          style={{
            display: 'inline-block',
            backgroundColor: '#3F2C20',
            color: '#FFFDF8',
            padding: '12px 28px',
            borderRadius: '25px',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '0.95rem',
          }}
        >
          {isEn ? 'Back to Home' : 'Înapoi Acasă'}
        </Link>
      </main>

      <Footer />
    </div>
  );
}