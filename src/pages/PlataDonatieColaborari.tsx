import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { API_BASE_URL } from '../config';
import { useLanguage } from '../useLanguage';
import { useAuthSession } from '../useAuthSession';
import { sanitizePersonName } from '../utils/inputSanitizers';
import './PlataDonatieColaborari.css';

interface DonationCheckoutState {
  amount?: number;
  isRecurring?: boolean;
  donorName?: string;
  donorEmail?: string;
  shelterId?: number | null;
  shelterName?: string;
  shelterImage?: string;
  rawAdapostValue?: string;
}

type PaymentMethod = 'card' | 'wallet';

function formatCardNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function isValidFutureExpiry(value: string): boolean {
  const match = value.trim().match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

function formatRon(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

export default function PlataDonatieColaborari() {
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const { user } = useAuthSession();

  const incoming = (location.state as DonationCheckoutState) || {};

  const totalAmount =
    Number.isFinite(Number(incoming.amount)) && Number(incoming.amount) > 0
      ? Math.round(Number(incoming.amount) * 100) / 100
      : 50;
  const isRecurring = Boolean(incoming.isRecurring);
  const donorName =
    (incoming.donorName || '').trim() ||
    (user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '') ||
    'Donator FurEverHome';
  const donorEmail = (incoming.donorEmail || '').trim() || user?.email || '';
  const shelterId = incoming.shelterId ?? null;
  const shelterName =
    (incoming.shelterName || '').trim() ||
    (isEn ? 'Any partner shelter' : 'Oricare adăpost partener');

  const [shelterPhoto, setShelterPhoto] = useState<string>(() => (incoming.shelterImage || '').trim());

  useEffect(() => {
    if (shelterPhoto || !shelterId) return;
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/shelters`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((list) => {
        if (controller.signal.aborted || !Array.isArray(list)) return;
        const found = list.find((s: any) => Number(s.id ?? s.idCentru ?? s.id_centru) === Number(shelterId));
        if (found) {
          const img = String(found.logo || found.imageUrl || found.imagine || found.poza || '').trim();
          if (img) setShelterPhoto(img);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [shelterId, shelterPhoto]);

  const netopiaFee =
    totalAmount > 0 ? Math.round((totalAmount * 0.0119 + 0.3) * 100) / 100 : 0;
  const platformFee =
    totalAmount > 0 ? Math.round(totalAmount * 0.03 * 100) / 100 : 0;
  const shelterAmount =
    totalAmount > 0
      ? Math.max(0, Math.round((totalAmount - netopiaFee - platformFee) * 100) / 100)
      : 0;
  const shelterPct =
    totalAmount > 0 ? ((shelterAmount / totalAmount) * 100).toFixed(1) : '95.2';

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState(() =>
    donorName !== 'Donator FurEverHome' ? donorName.toUpperCase() : ''
  );
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [wantsCompanyInvoice, setWantsCompanyInvoice] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyCui, setCompanyCui] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPaid, setIsPaid] = useState(false);

  const handleModify = () => {
    navigate('/colaborari#formular-doneaza', {
      state: {
        prefillDonation: {
          amount: totalAmount,
          isRecurring,
          nume: incoming.donorName || '',
          email: incoming.donorEmail || '',
          adapost: incoming.rawAdapostValue || (shelterId ? String(shelterId) : 'oricare'),
        },
      },
    });
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 13) {
        setFormError(
          isEn
            ? 'Please enter a valid card number (at least 13 digits).'
            : 'Introdu un număr de card valid (minim 13 cifre).'
        );
        return;
      }
      if (cardHolder.trim().length < 2) {
        setFormError(
          isEn
            ? 'Please enter the cardholder name.'
            : 'Introdu numele de pe card.'
        );
        return;
      }
      if (!isValidFutureExpiry(expiry)) {
        setFormError(
          isEn
            ? 'Please enter a valid current or future expiry date (MM/YY).'
            : 'Introdu o dată de expirare validă din prezent sau viitor (LL/AA).'
        );
        return;
      }
      if (cvv.trim().length < 3) {
        setFormError(
          isEn
            ? 'Please enter the CVV / CVC code.'
            : 'Introdu codul CVV / CVC.'
        );
        return;
      }
    }

    if (wantsCompanyInvoice && (!companyName.trim() || !companyCui.trim())) {
      setFormError(
        isEn
          ? 'Please fill in the company name and tax ID (CUI).'
          : 'Completează denumirea firmei și CUI-ul pentru factură.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/donatii`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          numeDonator: donorName,
          emailDonator: donorEmail,
          suma: totalAmount,
          idCentru: shelterId,
          esteRecurenta: isRecurring,
          firmaNume: wantsCompanyInvoice ? companyName.trim() : undefined,
          firmaCui: wantsCompanyInvoice ? companyCui.trim() : undefined,
        }),
      });

      if (!response.ok) {
        setFormError(
          isEn
            ? 'An error occurred while processing the donation.'
            : 'A apărut o eroare la procesarea donației.'
        );
        setIsSubmitting(false);
        return;
      }

      setIsSubmitting(false);
      setIsPaid(true);
    } catch {
      setFormError(
        isEn
          ? 'Could not connect to the server.'
          : 'Nu s-a putut conecta la server.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pdc-page">
      <main className="pdc-container">
        {isPaid ? (
          <div className="pdc-success-card">
            <div className="pdc-success-badge">✓</div>
            <h1 className="pdc-title">
              {isEn ? 'Thank you for your donation!' : 'Îți mulțumim pentru donație!'}
            </h1>
            <p className="pdc-subtitle" style={{ marginBottom: '22px' }}>
              {isEn ? (
                <>
                  Your {isRecurring ? 'monthly' : 'one-time'} donation of{' '}
                  <strong>{formatRon(totalAmount)} RON</strong> for{' '}
                  <strong>{shelterName}</strong> has been confirmed.
                </>
              ) : (
                <>
                  Donația ta {isRecurring ? 'lunară' : 'unică'} de{' '}
                  <strong>{formatRon(totalAmount)} RON</strong> către{' '}
                  <strong>{shelterName}</strong> a fost procesată cu succes.
                </>
              )}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="pdc-pay-btn"
                style={{ width: 'auto', padding: '12px 28px' }}
                onClick={() => navigate('/colaborari')}
              >
                {isEn ? 'Back to Collaborations' : 'Înapoi la Colaborări'}
              </button>
            </div>
          </div>
        ) : (
          <div className="pdc-grid">
            <section className="pdc-card">
              <h1 className="pdc-title">
                {isEn ? 'Complete your donation' : 'Finalizează donația'}
              </h1>
              <p className="pdc-subtitle">
                {isEn
                  ? 'Transaction processed securely via Netopia Payments.'
                  : 'Tranzacție procesată în siguranță prin Netopia Payments.'}
              </p>

              <form onSubmit={handlePaySubmit} noValidate>
                <span className="pdc-section-label">
                  {isEn ? 'CHOOSE PAYMENT METHOD' : 'ALEGE METODA DE PLATĂ'}
                </span>

                <div className="pdc-methods-grid">
                  <button
                    type="button"
                    className={`pdc-method-btn ${paymentMethod === 'card' ? 'is-active' : ''}`}
                    onClick={() => {
                      setPaymentMethod('card');
                      setFormError('');
                    }}
                  >
                    {paymentMethod === 'card' && <span className="pdc-method-dot" />}
                    <span className="pdc-method-icon" aria-hidden="true">
                      💳
                    </span>
                    <span className="pdc-method-title">
                      {isEn ? 'Bank card' : 'Card bancar'}
                    </span>
                    <span className="pdc-method-sub">Visa / Mastercard</span>
                  </button>

                  <button
                    type="button"
                    className={`pdc-method-btn ${paymentMethod === 'wallet' ? 'is-active' : ''}`}
                    onClick={() => {
                      setPaymentMethod('wallet');
                      setFormError('');
                    }}
                  >
                    {paymentMethod === 'wallet' && <span className="pdc-method-dot" />}
                    <span className="pdc-method-icon" aria-hidden="true">
                      📱
                    </span>
                    <span className="pdc-method-title">Apple / Google Pay</span>
                    <span className="pdc-method-sub">
                      {isEn ? 'Express checkout' : 'Plată rapidă'}
                    </span>
                  </button>
                </div>

                {paymentMethod === 'card' ? (
                  <>
                    <div className="pdc-field">
                      <label htmlFor="pdc-card-number">
                        {isEn ? 'Card number' : 'Număr card'}
                      </label>
                      <div className="pdc-input-wrap">
                        <input
                          id="pdc-card-number"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          placeholder="0000 0000 0000 0000"
                          value={cardNumber}
                          onChange={(e) => {
                            setCardNumber(formatCardNumberInput(e.target.value));
                            setFormError('');
                          }}
                          className="pdc-input"
                        />
                        <div className="pdc-card-badges" aria-hidden="true">
                          <span className="pdc-card-tag">VISA</span>
                          <span className="pdc-card-tag">MC</span>
                        </div>
                      </div>
                    </div>

                    <div className="pdc-field">
                      <label htmlFor="pdc-card-holder">
                        {isEn ? 'Name on card' : 'Numele de pe card'}
                      </label>
                      <input
                        id="pdc-card-holder"
                        type="text"
                        autoComplete="cc-name"
                        placeholder="MARIA POPESCU"
                        value={cardHolder}
                        onChange={(e) => {
                          setCardHolder(sanitizePersonName(e.target.value).toUpperCase());
                          setFormError('');
                        }}
                        className="pdc-input"
                      />
                    </div>

                    <div className="pdc-row-2col">
                      <div className="pdc-field">
                        <label htmlFor="pdc-card-expiry">
                          {isEn ? 'Expiry date' : 'Data expirării'}
                        </label>
                        <input
                          id="pdc-card-expiry"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-exp"
                          placeholder="LL/AA"
                          value={expiry}
                          onChange={(e) => {
                            setExpiry(formatExpiryInput(e.target.value));
                            setFormError('');
                          }}
                          className="pdc-input"
                        />
                      </div>

                      <div className="pdc-field">
                        <label htmlFor="pdc-card-cvv">
                          <span>{isEn ? 'CVV / CVC code' : 'Cod CVV / CVC'}</span>
                          <span
                            title={
                              isEn
                                ? 'Last 3 digits on the back of your card'
                                : 'Ultimele 3 cifre de pe spatele cardului'
                            }
                            style={{
                              width: '16px',
                              height: '16px',
                              borderRadius: '50%',
                              background: '#EFE6D8',
                              color: '#6E5D50',
                              fontSize: '11px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            ?
                          </span>
                        </label>
                        <input
                          id="pdc-card-cvv"
                          type="password"
                          inputMode="numeric"
                          autoComplete="cc-csc"
                          maxLength={4}
                          placeholder="•••"
                          value={cvv}
                          onChange={(e) => {
                            setCvv(e.target.value.replace(/\D/g, '').slice(0, 4));
                            setFormError('');
                          }}
                          className="pdc-input"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="pdc-wallet-box">
                    {isEn
                      ? 'You will confirm the payment directly via Apple Pay or Google Pay using the card saved in your device wallet.'
                      : 'Vei confirma plata rapid prin Apple Pay sau Google Pay folosind cardul înrolat pe dispozitivul tău.'}
                  </div>
                )}

                <label className="pdc-checkbox-row">
                  <input
                    type="checkbox"
                    checked={wantsCompanyInvoice}
                    onChange={(e) => setWantsCompanyInvoice(e.target.checked)}
                  />
                  <span>
                    {isEn
                      ? 'I want a company receipt / confirmation (Legal Entity)'
                      : 'Doresc chitanță / confirmare pe firmă (Persoană Juridică)'}
                  </span>
                </label>

                {wantsCompanyInvoice && (
                  <div className="pdc-company-fields">
                    <div>
                      <input
                        type="text"
                        placeholder={isEn ? 'Company name' : 'Denumire firmă'}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="pdc-input"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        placeholder={isEn ? 'Tax ID (CUI)' : 'CUI / CIF'}
                        value={companyCui}
                        onChange={(e) => setCompanyCui(e.target.value)}
                        className="pdc-input"
                      />
                    </div>
                  </div>
                )}

                {formError && (
                  <p className="pdc-error" role="alert">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  className="pdc-pay-btn"
                  disabled={isSubmitting}
                >
                  <span aria-hidden="true">🔒</span>
                  <span>
                    {isSubmitting
                      ? isEn
                        ? 'Processing...'
                        : 'Se procesează...'
                      : isEn
                        ? `Pay ${formatRon(totalAmount)} RON`
                        : `Plătește ${formatRon(totalAmount)} RON`}
                  </span>
                </button>

                <p className="pdc-ssl-note">
                  🔒{' '}
                  {isEn
                    ? 'Payment is securely processed via 256-bit SSL encryption and 3D Secure authentication. We do not store your card details.'
                    : 'Plata este procesată securizat prin conexiune criptată SSL 256-bit și autentificare 3D Secure. Nu stocăm datele cardului tău.'}
                </p>
              </form>
            </section>

            <aside className="pdc-summary-card">
              <div className="pdc-summary-header">
                <h2 className="pdc-summary-title">
                  {isEn ? 'Donation summary' : 'Rezumatul donației'}
                </h2>
                <button
                  type="button"
                  className="pdc-modify-link"
                  onClick={handleModify}
                >
                  {isEn ? 'Edit' : 'Modifică'}
                </button>
              </div>

              <div className="pdc-shelter-box">
                {shelterPhoto ? (
                  <img
                    src={shelterPhoto}
                    alt={shelterName}
                    onError={() => setShelterPhoto('')}
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '12px',
                      objectFit: 'cover',
                      flexShrink: 0,
                      border: '1px solid #DFCEB8',
                    }}
                  />
                ) : (
                  <div className="pdc-shelter-icon" aria-hidden="true">
                    🏠
                  </div>
                )}
                <div>
                  <span className="pdc-shelter-eyebrow">
                    {isEn ? 'SUPPORTED SHELTER' : 'ADĂPOST SPRIJINIT'}
                  </span>
                  <span className="pdc-shelter-name">{shelterName}</span>
                </div>
              </div>

              <div className="pdc-meta-row">
                <span>{isEn ? 'Donor' : 'Donator'}</span>
                <strong>{donorName}</strong>
              </div>

              {donorEmail && (
                <div className="pdc-meta-row">
                  <span>Email</span>
                  <strong>{donorEmail}</strong>
                </div>
              )}

              <div className="pdc-meta-row">
                <span>{isEn ? 'Donation type' : 'Tip donație'}</span>
                <span className="pdc-type-pill">
                  {isRecurring
                    ? isEn
                      ? 'Monthly recurring'
                      : 'Donație lunară'
                    : isEn
                      ? 'One-time donation'
                      : 'Donație unică'}
                </span>
              </div>

              <div className="pdc-transparency-card">
                <p className="pdc-transparency-title">
                  <span aria-hidden="true">ⓘ</span>
                  <span>
                    {isEn ? 'Where your donation goes:' : 'Unde ajunge suma donată:'}{' '}
                    <strong>({formatRon(totalAmount)} RON)</strong>
                  </span>
                </p>

                <div className="pdc-breakdown-pills">
                  <div className="pdc-breakdown-pill is-shelter">
                    <strong>{shelterPct}%</strong>
                    <span>{isEn ? 'Shelters:' : 'Adăposturi:'}</span>
                    <strong>{formatRon(shelterAmount)} RON</strong>
                  </div>

                  <div className="pdc-breakdown-pill is-platform">
                    <strong>3%</strong>
                    <span>{isEn ? 'Platform fee:' : 'Comision platformă:'}</span>
                    <strong>{formatRon(platformFee)} RON</strong>
                  </div>

                  <div className="pdc-breakdown-pill is-fee">
                    <strong>1.19% + 0.3 lei</strong>
                    <span>Netopia:</span>
                    <strong>{formatRon(netopiaFee)} RON</strong>
                  </div>
                </div>
              </div>

              <div className="pdc-total-row">
                <div>
                  <span className="pdc-total-label">
                    {isEn ? 'Total due' : 'Total de plată'}
                  </span>
                  <span className="pdc-total-sub">
                    {isRecurring
                      ? isEn
                        ? 'Monthly payment'
                        : 'Plată recurentă lunară'
                      : isEn
                        ? 'One-time payment'
                        : 'Plată unică'}
                  </span>
                </div>
                <strong className="pdc-total-amount">
                  {formatRon(totalAmount)} RON
                </strong>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
      <FloatingBtn />
    </div>
  );
}