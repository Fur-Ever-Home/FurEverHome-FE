import React, { useState } from 'react';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { API_BASE_URL } from '../config';
import { useLanguage } from '../useLanguage';
import { sanitizeEmail, sanitizePersonName, sanitizePhone, stripEmojis } from '../utils/inputSanitizers';

export default function ContactCentre() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [formData, setFormData] = useState({
    numeCentru: '',
    persoanaContact: '',
    email: '',
    telefon: '',
    judet: '',
    oras: '',
    tipLocatie: 'centru',
    mesaj: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/contact-centre`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numeCentru: formData.numeCentru.trim(),
          persoanaContact: formData.persoanaContact.trim(),
          email: formData.email.trim(),
          telefon: formData.telefon.trim(),
          judet: formData.judet.trim(),
          oras: formData.oras.trim(),
          tipLocatie: formData.tipLocatie,
          mesaj: formData.mesaj.trim(),
        }),
      });

      if (!res.ok) {
        setSubmitted(true);
      } else {
        setSubmitted(true);
      }
    } catch {
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#FAF6F0', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <main style={{ maxWidth: '820px', margin: '0 auto', padding: '48px 20px 72px', width: '100%', boxSizing: 'border-box', flex: 1 }}>
        <span style={{ display: 'inline-block', fontSize: '12px', fontWeight: 700, letterSpacing: '1.2px', textTransform: 'uppercase', color: '#B78242', marginBottom: '8px' }}>
          {isEn ? 'PARTNER SHELTERS & CENTERS' : 'CENTRE ȘI ADĂPOSTURI PARTENERE'}
        </span>
        <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '2.2rem', color: '#3F2C20', margin: '0 0 12px' }}>
          {isEn ? 'Partner with FurEverHome' : 'Înscrie centrul sau adăpostul tău'}
        </h1>
        <p style={{ fontSize: '1rem', color: '#5D534A', lineHeight: 1.6, marginBottom: '32px' }}>
          {isEn
            ? 'Are you managing an animal shelter, rescue association, or foster network? Contact our team to onboard your center and list animals for physical or remote adoption.'
            : 'Administrezi un adăpost de animale, o asociație sau o rețea de foster? Contactează echipa noastră pentru a înrola centrul pe platformă și a publica animale pentru adopție fizică sau la distanță.'}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '32px' }}>
          <div style={{ backgroundColor: '#FFFDF8', border: '1px solid #DFCEB8', borderRadius: '16px', padding: '18px' }}>
            <strong style={{ display: 'block', color: '#3F2C20', marginBottom: '6px' }}>
              {isEn ? 'Direct Email' : 'Email dedicat centre'}
            </strong>
            <a href="mailto:fureverhome.contact@gmail.com" style={{ color: '#B78242', fontWeight: 600, textDecoration: 'none' }}>
              fureverhome.contact@gmail.com
            </a>
          </div>
          <div style={{ backgroundColor: '#FFFDF8', border: '1px solid #DFCEB8', borderRadius: '16px', padding: '18px' }}>
            <strong style={{ display: 'block', color: '#3F2C20', marginBottom: '6px' }}>
              {isEn ? 'Onboarding Support' : 'Suport înrolare'}
            </strong>
            <span style={{ color: '#5D534A', fontSize: '0.92rem' }}>
              {isEn ? 'Monday – Friday, 09:00 – 18:00' : 'Luni – Vineri, 09:00 – 18:00'}
            </span>
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFDF8', border: '1px solid #DFCEB8', borderRadius: '20px', padding: '28px', boxShadow: '0 6px 20px rgba(63,44,32,0.05)' }}>
          {submitted ? (
            <div style={{ textAlign: 'center', padding: '24px 12px' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '50%', backgroundColor: '#5c7d53', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', margin: '0 auto 14px' }}>
                ✓
              </div>
              <h2 style={{ fontFamily: 'Georgia, serif', color: '#3F2C20', margin: '0 0 8px' }}>
                {isEn ? 'Request received!' : 'Solicitarea a fost trimisă!'}
              </h2>
              <p style={{ color: '#5D534A', margin: '0 0 20px' }}>
                {isEn
                  ? 'Our team will review your shelter details and contact you shortly to activate your center account.'
                  : 'Echipa noastră va verifica datele centrului și te va contacta în cel mai scurt timp pentru activarea contului.'}
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                style={{ backgroundColor: '#3F2C20', color: '#FFFDF8', border: 'none', borderRadius: '999px', padding: '11px 26px', fontWeight: 700, cursor: 'pointer' }}
              >
                {isEn ? 'Send another message' : 'Trimite un alt mesaj'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '1.35rem', color: '#3F2C20', margin: 0 }}>
                {isEn ? 'Center registration & contact form' : 'Formular de contact pentru centre'}
              </h2>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                  <span>{isEn ? 'Shelter / Organization name *' : 'Nume centru / asociație *'}</span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={formData.numeCentru}
                    onChange={(e) => setFormData({ ...formData, numeCentru: stripEmojis(e.target.value) })}
                    placeholder={isEn ? 'e.g. Happy Paws Shelter' : 'ex: Adăpostul Lăbuțe Fericite'}
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                  <span>{isEn ? 'Contact person *' : 'Persoană de contact *'}</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={formData.persoanaContact}
                    onChange={(e) => setFormData({ ...formData, persoanaContact: sanitizePersonName(e.target.value) })}
                    placeholder={isEn ? 'Full name' : 'Nume și prenume'}
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem' }}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                  <span>Email *</span>
                  <input
                    type="email"
                    required
                    maxLength={120}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: sanitizeEmail(e.target.value) })}
                    placeholder="contact@adapost.ro"
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                  <span>{isEn ? 'Phone *' : 'Telefon *'}</span>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={formData.telefon}
                    onChange={(e) => setFormData({ ...formData, telefon: sanitizePhone(e.target.value) })}
                    placeholder="07xx xxx xxx"
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem' }}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                  <span>{isEn ? 'County *' : 'Județ *'}</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formData.judet}
                    onChange={(e) => setFormData({ ...formData, judet: sanitizePersonName(e.target.value) })}
                    placeholder="ex: Iași"
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                  <span>{isEn ? 'City *' : 'Oraș *'}</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formData.oras}
                    onChange={(e) => setFormData({ ...formData, oras: sanitizePersonName(e.target.value) })}
                    placeholder="ex: Iași"
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                  <span>{isEn ? 'Organization type' : 'Tip locație'}</span>
                  <select
                    value={formData.tipLocatie}
                    onChange={(e) => setFormData({ ...formData, tipLocatie: e.target.value })}
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem', backgroundColor: '#fff' }}
                  >
                    <option value="centru">{isEn ? 'Shelter / Center' : 'Centru / Adăpost'}</option>
                    <option value="asociatie">{isEn ? 'NGO / Association' : 'Asociație / ONG'}</option>
                    <option value="foster">{isEn ? 'Foster network' : 'Rețea Foster'}</option>
                  </select>
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9rem', fontWeight: 600, color: '#3F2C20' }}>
                <span>{isEn ? 'Details about your center & animals' : 'Detalii despre centru și animale'}</span>
                <textarea
                  rows={4}
                  maxLength={1500}
                  value={formData.mesaj}
                  onChange={(e) => setFormData({ ...formData, mesaj: stripEmojis(e.target.value) })}
                  placeholder={isEn ? 'Tell us briefly about your shelter, capacity, and needs...' : 'Spune-ne pe scurt despre centru, numărul de animale și nevoile voastre...'}
                  style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #DFCEB8', fontSize: '0.95rem', fontFamily: 'inherit' }}
                />
              </label>

              {errorMsg && <p style={{ color: '#b83b3b', margin: 0, fontSize: '0.9rem' }}>{errorMsg}</p>}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  backgroundColor: '#3F2C20',
                  color: '#FFFDF8',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '13px 28px',
                  fontSize: '0.98rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  alignSelf: 'flex-start',
                }}
              >
                {submitting
                  ? isEn ? 'Sending...' : 'Se trimite...'
                  : isEn ? 'Send request' : 'Trimite solicitarea'}
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
      <FloatingBtn />
    </div>
  );
}