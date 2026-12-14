import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { useLanguage } from '../useLanguage';

export default function ContactCentre() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  return (
    <div style={{ backgroundColor: '#FAF6F0', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <main style={{ maxWidth: '760px', margin: '0 auto', padding: '56px 20px 80px', width: '100%', boxSizing: 'border-box', flex: 1 }}>
        <span style={{ display: 'inline-block', fontSize: '12px', fontWeight: 700, letterSpacing: '1.2px', textTransform: 'uppercase', color: '#B78242', marginBottom: '8px' }}>
          {isEn ? 'CENTER & SHELTER SUPPORT' : 'SUPORT CENTRE ȘI ADĂPOSTURI'}
        </span>
        <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '2.2rem', color: '#3F2C20', margin: '0 0 12px' }}>
          {isEn ? 'Contact for Partner Centers' : 'Contact pentru centre și adăposturi'}
        </h1>
        <p style={{ fontSize: '1rem', color: '#5D534A', lineHeight: 1.6, marginBottom: '32px' }}>
          {isEn
            ? 'Need assistance with your shelter account, animal listings, adoption requests, or donations? Reach out directly to our dedicated support team.'
            : 'Ai nevoie de ajutor cu contul centrului, publicarea animalelor, gestionarea cererilor de adopție sau donații? Contactează direct echipa noastră dedicată.'}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '18px' }}>
          <div style={{ backgroundColor: '#FFFDF8', border: '1px solid #DFCEB8', borderRadius: '18px', padding: '22px' }}>
            <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8B7B6E', marginBottom: '6px' }}>
              {isEn ? 'PHONE' : 'TELEFON'}
            </span>
            <a href="tel:+40740123456" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#3F2C20', textDecoration: 'none' }}>
              +40 740 123 456
            </a>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#6F6258' }}>
              {isEn ? 'Direct line for shelters' : 'Linie directă pentru centre'}
            </p>
          </div>

          <div style={{ backgroundColor: '#FFFDF8', border: '1px solid #DFCEB8', borderRadius: '18px', padding: '22px' }}>
            <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8B7B6E', marginBottom: '6px' }}>
              EMAIL
            </span>
            <a href="mailto:fureverhome.contact@gmail.com" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#B78242', textDecoration: 'none', wordBreak: 'break-all' }}>
              fureverhome.contact@gmail.com
            </a>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#6F6258' }}>
              {isEn ? 'Response within 24 hours' : 'Răspuns în maximum 24h'}
            </p>
          </div>

          <div style={{ backgroundColor: '#FFFDF8', border: '1px solid #DFCEB8', borderRadius: '18px', padding: '22px' }}>
            <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8B7B6E', marginBottom: '6px' }}>
              {isEn ? 'WORKING HOURS' : 'PROGRAM'}
            </span>
            <strong style={{ display: 'block', fontSize: '1.05rem', color: '#3F2C20' }}>
              {isEn ? 'Mon – Fri: 09:00 – 18:00' : 'Luni – Vineri: 09:00 – 18:00'}
            </strong>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#6F6258' }}>
              {isEn ? 'Sat – Sun: Closed' : 'Sâmbătă – Duminică: Închis'}
            </p>
          </div>
        </div>
      </main>
      <Footer />
      <FloatingBtn />
    </div>
  );
}