import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import dogIcon from '../assets/dog-icon.svg';
import { API_BASE_URL } from '../config';
import { getPendingIntents, clearDonationIntent, PendingIntent } from '../pendingIntent';
import './AdoptiiDistanta.css';

interface SavedCardItem {
  id: string;
  brand: 'VISA' | 'MASTERCARD' | 'CARD';
  last4: string;
  holderName: string;
  expiry: string;
  billingAddress?: string;
  isPrimary: boolean;
}

interface DistanceDonationItem {
  id: string;
  animalId: string | number;
  animalName: string;
  animalImage: string;
  shelterName: string;
  amount: number;
  currency?: string;
  frequency: 'monthly' | 'once';
  status: 'active' | 'completed' | 'cancelled';
  statusBadge: string;
  nextPaymentDate?: string;
  date?: string;
  stoppedDate?: string;
  totalDonated?: number;
  monthlyGoal?: number;
  monthlyRaised?: number;
  cardLabel?: string;
}

type PageTab = 'animals' | 'cards' | 'history';
type HistoryFilter = 'all' | 'monthly' | 'once';

const CARDS_STORAGE_KEY = 'fureverhome_saved_cards';
const CARDS_COUNT_KEY = 'fureverhome_saved_cards_count';
const ACTIVE_CARD_LABEL_KEY = 'fureverhome_active_card_label';
const DONATIONS_STORAGE_KEY = 'fureverhome_completed_donations';

function calculateDonationBreakdown(totalAmount: number) {
  const safeTotal = Number.isFinite(totalAmount) && totalAmount > 0 ? totalAmount : 0;
  const netopiaFee =
    safeTotal > 0 ? Math.round((safeTotal * 0.0119 + 0.3) * 100) / 100 : 0;
  const platformFee =
    safeTotal > 0 ? Math.round(safeTotal * 0.03 * 100) / 100 : 0;
  const shelterAmount =
    safeTotal > 0
      ? Math.max(0, Math.round((safeTotal - netopiaFee - platformFee) * 100) / 100)
      : 0;
  const shelterPct =
    safeTotal > 0 ? ((shelterAmount / safeTotal) * 100).toFixed(1) : '95.2';

  return {
    total: safeTotal,
    netopiaFee,
    platformFee,
    shelterAmount,
    shelterPct,
  };
}

function readSavedCards(): SavedCardItem[] {
  try {
    const raw = localStorage.getItem(CARDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSavedCards(cards: SavedCardItem[]): void {
  try {
    localStorage.setItem(CARDS_STORAGE_KEY, JSON.stringify(cards));
    localStorage.setItem(CARDS_COUNT_KEY, String(cards.length));
    sessionStorage.setItem(CARDS_COUNT_KEY, String(cards.length));

    const primary = cards.find((c) => c.isPrimary) || cards[0];
    if (primary) {
      const label = `${primary.brand === 'MASTERCARD' ? 'Mastercard' : 'Visa'} •••• ${primary.last4}`;
      localStorage.setItem(ACTIVE_CARD_LABEL_KEY, label);
      sessionStorage.setItem(ACTIVE_CARD_LABEL_KEY, label);
    } else {
      localStorage.removeItem(ACTIVE_CARD_LABEL_KEY);
      sessionStorage.removeItem(ACTIVE_CARD_LABEL_KEY);
    }
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore storage errors
  }
}

function readDonations(): DistanceDonationItem[] {
  try {
    const raw =
      localStorage.getItem(DONATIONS_STORAGE_KEY) ||
      sessionStorage.getItem(DONATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeDonations(items: DistanceDonationItem[]): void {
  try {
    const serialized = JSON.stringify(items);
    localStorage.setItem(DONATIONS_STORAGE_KEY, serialized);
    sessionStorage.setItem(DONATIONS_STORAGE_KEY, serialized);
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore storage errors
  }
}

function detectBrand(digits: string): 'VISA' | 'MASTERCARD' | 'CARD' {
  if (digits.startsWith('4')) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'MASTERCARD';
  return 'CARD';
}

function formatCardNumberInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export default function AdoptiiDistanta() {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState<PageTab>(() =>
    (location.state as any)?.initialTab === 'cards' ? 'cards' : 'animals'
  );
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  const [donations, setDonations] = useState<DistanceDonationItem[]>(() => readDonations());
  const [donationIntents, setDonationIntents] = useState<PendingIntent[]>(() =>
    getPendingIntents().filter((i) => i.type === 'donation')
  );
  const [savedCards, setSavedCards] = useState<SavedCardItem[]>(() => readSavedCards());
  const [dbAnimalsById, setDbAnimalsById] = useState<Record<string, any>>({});

  // Modal confirmare oprire susținere / anulare donație
  const [stopTarget, setStopTarget] = useState<
    | { kind: 'donation'; item: DistanceDonationItem }
    | { kind: 'intent'; item: PendingIntent }
    | null
  >(null);
  const [stopSuccessName, setStopSuccessName] = useState<string | null>(null);

  // Formular adăugare card
  const [cardNumber, setCardNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [isPrimaryCard, setIsPrimaryCard] = useState(true);
  const [cardError, setCardError] = useState('');
  const [cardSuccess, setCardSuccess] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/animals`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (controller.signal.aborted || !Array.isArray(list)) return;
        const map: Record<string, any> = {};
        for (const a of list) {
          if (a?.id != null) map[String(a.id)] = a;
          if (a?.name) map[`name:${String(a.name).trim().toLowerCase()}`] = a;
        }
        setDbAnimalsById(map);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const syncAll = () => {
      setDonations(readDonations());
      setDonationIntents(getPendingIntents().filter((i) => i.type === 'donation'));
      setSavedCards(readSavedCards());
    };
    window.addEventListener('focus', syncAll);
    window.addEventListener('storage', syncAll);
    return () => {
      window.removeEventListener('focus', syncAll);
      window.removeEventListener('storage', syncAll);
    };
  }, []);

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    setCardError('');
    setCardSuccess('');

    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 13) {
      setCardError('Introdu un număr de card valid (minim 13 cifre).');
      return;
    }
    if (!holderName.trim()) {
      setCardError('Introdu numele titularului exact ca pe card.');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(expiry)) {
      setCardError('Introdu data expirării în formatul LL/AA.');
      return;
    }
    if (cvv.replace(/\D/g, '').length < 3) {
      setCardError('Introdu codul CVV/CVC de pe spatele cardului.');
      return;
    }

    const brand = detectBrand(digits);
    const newCard: SavedCardItem = {
      id: `card-${Date.now()}`,
      brand,
      last4: digits.slice(-4),
      holderName: holderName.trim().toUpperCase(),
      expiry,
      billingAddress: billingAddress.trim(),
      isPrimary: savedCards.length === 0 ? true : isPrimaryCard,
    };

    const nextCards = newCard.isPrimary
      ? [...savedCards.map((c) => ({ ...c, isPrimary: false })), newCard]
      : [...savedCards, newCard];

    setSavedCards(nextCards);
    writeSavedCards(nextCards);

    setCardNumber('');
    setHolderName('');
    setExpiry('');
    setCvv('');
    setBillingAddress('');
    setCardSuccess('Cardul a fost salvat în contul tău.');
  };

  const handleSetPrimaryCard = (cardId: string) => {
    const nextCards = savedCards.map((c) => ({
      ...c,
      isPrimary: c.id === cardId,
    }));
    setSavedCards(nextCards);
    writeSavedCards(nextCards);
  };

  const handleDeleteCard = (cardId: string) => {
    const filtered = savedCards.filter((c) => c.id !== cardId);
    if (filtered.length > 0 && !filtered.some((c) => c.isPrimary)) {
      filtered[0].isPrimary = true;
    }
    setSavedCards(filtered);
    writeSavedCards(filtered);
  };

  const handleConfirmStop = () => {
    if (!stopTarget) return;

    if (stopTarget.kind === 'donation') {
      const targetItem = stopTarget.item;
      const todayFormatted = new Date().toLocaleDateString('ro-RO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const next = donations.map((d) =>
        d.id === targetItem.id
          ? {
              ...d,
              status: 'cancelled' as const,
              statusBadge: 'Oprită',
              stoppedDate: todayFormatted,
              nextPaymentDate: undefined,
            }
          : d
      );
      setDonations(next);
      writeDonations(next);
      clearDonationIntent({
        animalId: targetItem.animalId,
        animalName: targetItem.animalName,
      });
      setStopSuccessName(targetItem.animalName);
      return;
    }

    if (stopTarget.kind === 'intent') {
      const targetIntent = stopTarget.item;
      const nextIntents = clearDonationIntent({
        animalId: targetIntent.animalId,
        animalName: targetIntent.animalName,
      });
      setDonationIntents(nextIntents.filter((i) => i.type === 'donation'));
      setStopSuccessName(targetIntent.animalName);
    }
  };

  const handleCloseStopModal = () => {
    setStopTarget(null);
    setStopSuccessName(null);
  };

  const activeDonations = donations.filter((d) => d.status !== 'cancelled');

  const activeMonthlyTotal = activeDonations
    .filter((d) => d.frequency === 'monthly' && d.status === 'active')
    .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  const totalDonated = donations.reduce(
    (sum, d) => sum + (Number(d.totalDonated ?? d.amount) || 0),
    0
  );

  const filteredHistory = donations.filter((d) => {
    if (historyFilter === 'monthly') return d.frequency === 'monthly';
    if (historyFilter === 'once') return d.frequency === 'once';
    return true;
  });

  const rawDigits = cardNumber.replace(/\D/g, '');
  const previewBrand = detectBrand(rawDigits);
  const previewNumber = rawDigits
    ? rawDigits
        .padEnd(16, '•')
        .replace(/(.{4})/g, '$1 ')
        .trim()
    : '•••• •••• •••• ••••';

  return (
    <div className="ad-page">
      <div className="ad-container">
        {/* Top bar: Înapoi + Susține încă un animal */}
        <div className="ad-top-bar">
          <button
            type="button"
            className="ad-back-link"
            onClick={() => navigate('/panoul-meu')}
          >
            &larr; Înapoi la Panoul meu
          </button>

          <button
            type="button"
            className="ad-gold-btn"
            onClick={() => navigate('/catalog', { state: { adoptionType: 'distanta' } })}
          >
            + Susține încă un animal
          </button>
        </div>

        {/* Titlu + KPI-uri dreapta */}
        <div className="ad-header-row">
          <div>
            <span className="ad-eyebrow">ADOPȚIE LA DISTANȚĂ &amp; PLĂȚI</span>
            <h1 className="ad-title">Detalii donații, animale susținute &amp; carduri</h1>
            <p className="ad-subtitle">
              Administrează animalele pe care le susții, metodele tale de plată și chitanțele fiscale.
            </p>
          </div>

          <div className="ad-kpi-pair">
            <div className="ad-kpi-card">
              <span className="ad-kpi-label">Activ lunar</span>
              <strong className="ad-kpi-value">{activeMonthlyTotal} RON/lună</strong>
            </div>
            <div className="ad-kpi-card">
              <span className="ad-kpi-label">Total donat</span>
              <strong className="ad-kpi-value is-green">{totalDonated} RON</strong>
            </div>
          </div>
        </div>

        {/* Bara cu cele 3 tab-uri */}
        <div className="ad-tabs-pill">
          <button
            type="button"
            className={`ad-tab-btn ${activeTab === 'animals' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('animals')}
          >
            1. Animalele susținute ({activeDonations.length + donationIntents.length})
          </button>
          <button
            type="button"
            className={`ad-tab-btn ${activeTab === 'cards' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('cards')}
          >
            2. Metode de plată &amp; Carduri ({savedCards.length})
          </button>
          <button
            type="button"
            className={`ad-tab-btn ${activeTab === 'history' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            3. Istoric plăți &amp; Chitanțe ({donations.length})
          </button>
        </div>

        {/* TAB 1: ANIMALELE SUSȚINUTE */}
        {activeTab === 'animals' && (
          <div className="ad-tab-panel">
            {donationIntents.length > 0 && (
              <div className="ad-items-stack">
                {donationIntents.map((intent) => (
                  <div key={intent.id} className="ad-animal-card">
                    <div className="ad-animal-left">
                      <img
                        src={intent.animalImage || dogIcon}
                        alt={intent.animalName}
                        className="ad-animal-avatar"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = dogIcon;
                        }}
                      />
                      <div>
                        <div className="ad-animal-title-row">
                          <h3>{intent.animalName}</h3>
                          <span className="ad-badge is-pending">Donație nefinalizată</span>
                        </div>
                        <p className="ad-animal-meta">
                          {intent.shelterName || 'Adăpost partener FurEverHome'}
                        </p>
                      </div>
                    </div>

                    <div className="ad-animal-actions">
                      <button
                        type="button"
                        className="ad-outline-danger-btn"
                        onClick={() => {
                          setStopSuccessName(null);
                          setStopTarget({ kind: 'intent', item: intent });
                        }}
                      >
                        ✕ Anulează
                      </button>
                      <button
                        type="button"
                        className="ad-gold-btn"
                        onClick={() =>
                          navigate('/plata-card', {
                            state: {
                              from: 'adoptii-distanta',
                              animalId: intent.animalId,
                              animalName: intent.animalName,
                              shelterName: intent.shelterName,
                              animalImage: intent.animalImage || dogIcon,
                            },
                          })
                        }
                      >
                        Continuă donația &rarr;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeDonations.length > 0 ? (
              <div className="ad-items-stack">
                {activeDonations.map((donation) => {
                  const isMonthly = donation.frequency === 'monthly';
                  const breakdown = calculateDonationBreakdown(donation.amount);
                  const dbAnimal =
                    dbAnimalsById[String(donation.animalId)] ||
                    dbAnimalsById[`name:${donation.animalName.trim().toLowerCase()}`];
                  const monthlyGoal = Number(
                    dbAnimal?.monthlyGoal ??
                      dbAnimal?.necesarLunar ??
                      dbAnimal?.targetAmount ??
                      donation.monthlyGoal ??
                      0
                  );
                  const monthlyRaised = Number(
                    dbAnimal?.monthlyRaised ??
                      dbAnimal?.sumaStransa ??
                      dbAnimal?.currentAmount ??
                      donation.monthlyRaised ??
                      donation.amount
                  );

                  return (
                    <div key={donation.id} className="ad-animal-card">
                      <div className="ad-animal-left">
                        <img
                          src={donation.animalImage || dogIcon}
                          alt={donation.animalName}
                          className="ad-animal-avatar"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = dogIcon;
                          }}
                        />
                        <div>
                          <div className="ad-animal-title-row">
                            <h3>{donation.animalName}</h3>
                            <span className="ad-badge is-active">
                              {donation.statusBadge || (isMonthly ? 'Activă' : 'Finalizată')}
                            </span>
                          </div>
                          <p className="ad-animal-meta">
                            {donation.shelterName} ·{' '}
                            {isMonthly
                              ? `${donation.amount} RON/lună`
                              : `Donație unică ${donation.amount} RON`}
                            {isMonthly && donation.nextPaymentDate
                              ? ` · Următoarea plată: ${donation.nextPaymentDate}`
                              : ''}
                          </p>
                          <p
                            className="ad-animal-meta"
                            style={{ marginTop: '4px', fontSize: '12.5px', color: '#5A4A3F' }}
                          >
                            Ajung la adăpost: <strong>{breakdown.shelterAmount.toFixed(2)} RON</strong> (
                            {breakdown.shelterPct}%) · Platformă (3%):{' '}
                            <strong>{breakdown.platformFee.toFixed(2)} RON</strong> · Netopia (1.19% + 0.30 lei):{' '}
                            <strong>{breakdown.netopiaFee.toFixed(2)} RON</strong>
                            {monthlyGoal > 0
                              ? ` · Necesar lunar: ${monthlyRaised} / ${monthlyGoal} RON`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="ad-animal-actions">
                        <button
                          type="button"
                          className="ad-outline-danger-btn"
                          onClick={() => {
                            setStopSuccessName(null);
                            setStopTarget({ kind: 'donation', item: donation });
                          }}
                        >
                          ✕ Oprește susținerea
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              donationIntents.length === 0 && (
                <div className="ad-empty-box">
                  <div className="ad-paw-badge">🐾</div>
                  <h2 className="ad-empty-title">Nu susții încă niciun animal la distanță</h2>
                  <p className="ad-empty-desc">
                    Alege un animal cu nevoi speciale din catalog
                    <br />
                    și susține-i tratamentul și cazarea cu orice sumă dorești.
                  </p>
                  <button
                    type="button"
                    className="ad-gold-btn ad-gold-btn--lg"
                    onClick={() => navigate('/catalog', { state: { adoptionType: 'distanta' } })}
                  >
                    Susține un animal acum &rarr;
                  </button>
                </div>
              )
            )}
          </div>
        )}

        {/* TAB 2: METODE DE PLATĂ & CARDURI */}
        {activeTab === 'cards' && (
          <div className="ad-tab-panel">
            {savedCards.length === 0 ? (
              <div className="ad-info-banner">
                <div className="ad-info-icon">💳</div>
                <div>
                  <h3>Nu ai niciun card bancar salvat în cont</h3>
                  <p>
                    Adaugă primul tău card bancar pentru a susține rapid animalele prin donații unice sau recurente.
                    Datele sunt criptate și poți șterge sau modifica cardul oricând.
                  </p>
                </div>
              </div>
            ) : (
              <div className="ad-saved-cards-list">
                {savedCards.map((card) => (
                  <div key={card.id} className="ad-saved-card-row">
                    <div className="ad-saved-card-left">
                      <span className="ad-card-brand-tag">{card.brand}</span>
                      <div>
                        <div className="ad-saved-card-title">
                          <strong>•••• •••• •••• {card.last4}</strong>
                          {card.isPrimary && (
                            <span className="ad-badge is-active">Card principal</span>
                          )}
                        </div>
                        <p className="ad-saved-card-meta">
                          {card.holderName} · Expiră {card.expiry}
                        </p>
                      </div>
                    </div>

                    <div className="ad-saved-card-actions">
                      {!card.isPrimary && (
                        <button
                          type="button"
                          className="ad-secondary-pill-btn"
                          onClick={() => handleSetPrimaryCard(card.id)}
                        >
                          Setează principal
                        </button>
                      )}
                      <button
                        type="button"
                        className="ad-outline-danger-btn"
                        onClick={() => handleDeleteCard(card.id)}
                      >
                        Șterge
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Formular adăugare card + previzualizare card maro */}
            <div className="ad-card-form-panel">
              <div className="ad-card-form-header">
                <div>
                  <h2>{savedCards.length === 0 ? 'Adaugă primul tău card' : 'Adaugă un card nou'}</h2>
                  <p>Toate câmpurile sunt validate automat. Suportă carduri Visa și Mastercard.</p>
                </div>
              </div>

              <div className="ad-card-form-grid">
                <form className="ad-card-inputs" onSubmit={handleSaveCard}>
                  <label className="ad-field">
                    <span>Număr card</span>
                    <div className="ad-input-with-tag">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0000 0000 0000 0000"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
                      />
                      <span className="ad-input-tag">{previewBrand}</span>
                    </div>
                  </label>

                  <label className="ad-field">
                    <span>Nume titular (exact ca pe card)</span>
                    <input
                      type="text"
                      placeholder="EX: ELENA IONESCU"
                      value={holderName}
                      onChange={(e) => setHolderName(e.target.value.toUpperCase())}
                    />
                  </label>

                  <div className="ad-field-row">
                    <label className="ad-field">
                      <span>Data expirării (LL/AA)</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="LL/AA"
                        value={expiry}
                        onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                      />
                    </label>

                    <label className="ad-field">
                      <div className="ad-label-split">
                        <span>CVV / CVC</span>
                        <span className="ad-cvv-hint" title="Ultimele 3 cifre de pe spatele cardului">
                          Ce este CVV?
                        </span>
                      </div>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="•••"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      />
                    </label>
                  </div>

                  <label className="ad-field">
                    <span>Adresă de facturare (opțională, pentru chitanțe)</span>
                    <input
                      type="text"
                      placeholder="Str. Păcurari nr. 62, Iași"
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                    />
                  </label>

                  <label className="ad-checkbox-row">
                    <input
                      type="checkbox"
                      checked={isPrimaryCard}
                      onChange={(e) => setIsPrimaryCard(e.target.checked)}
                    />
                    <span>Setează ca card principal pentru donațiile recurente</span>
                  </label>

                  {cardError && <p className="ad-form-error">{cardError}</p>}
                  {cardSuccess && <p className="ad-form-success">{cardSuccess}</p>}

                  <button type="submit" className="ad-dark-submit-btn">
                    Salvează cardul securizat &rarr;
                  </button>
                </form>

                {/* Previzualizare card dreapta */}
                <div className="ad-card-preview-col">
                  <div className="ad-visual-card">
                    <div className="ad-visual-card-top">
                      <span className="ad-card-chip" />
                      <span className="ad-visual-brand">&lsaquo; {previewBrand}</span>
                    </div>

                    <div className="ad-visual-number-block">
                      <small>NUMĂR CARD</small>
                      <div className="ad-visual-number">{previewNumber}</div>
                    </div>

                    <div className="ad-visual-card-bottom">
                      <div>
                        <small>TITULAR</small>
                        <strong>{holderName.trim() || 'ELENA IONESCU'}</strong>
                      </div>
                      <div className="ad-visual-expiry">
                        <small>EXPIRĂ</small>
                        <strong>{expiry || 'LL/AA'}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="ad-security-note">
                    <strong>🔒 Procesare securizată SSL 256-bit · 3D Secure</strong>
                    <p>
                      Nu stocăm niciodată codul CVV. Datele cardului sunt tokenizate conform
                      standardului PCI-DSS.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ISTORIC PLĂȚI & CHITANȚE */}
        {activeTab === 'history' && (
          <div className="ad-tab-panel">
            <div className="ad-history-card">
              <div className="ad-history-header">
                <div>
                  <h2>Istoric plăți &amp; Chitanțe</h2>
                  <p>Toate donațiile tale confirmate, cu chitanță disponibilă instant.</p>
                </div>

                <div className="ad-filter-pills">
                  <button
                    type="button"
                    className={historyFilter === 'all' ? 'is-active' : ''}
                    onClick={() => setHistoryFilter('all')}
                  >
                    Toate
                  </button>
                  <button
                    type="button"
                    className={historyFilter === 'monthly' ? 'is-active' : ''}
                    onClick={() => setHistoryFilter('monthly')}
                  >
                    Recurente
                  </button>
                  <button
                    type="button"
                    className={historyFilter === 'once' ? 'is-active' : ''}
                    onClick={() => setHistoryFilter('once')}
                  >
                    Unice
                  </button>
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <div className="ad-history-empty">
                  Nu există plăți înregistrate pentru filtrul selectat.
                </div>
              ) : (
                <div className="ad-history-list">
                  {filteredHistory.map((item) => {
                    const isStopped = item.status === 'cancelled';
                    const breakdown = calculateDonationBreakdown(item.amount);
                    return (
                      <div key={item.id} className="ad-history-row">
                        <div>
                          <strong>Donație pentru {item.animalName}</strong>
                          <p>
                            {item.shelterName} ·{' '}
                            {item.frequency === 'monthly' ? 'Recurentă lunar' : 'Donație unică'}
                            {item.cardLabel ? ` · ${item.cardLabel}` : ''}
                            {isStopped && item.stoppedDate
                              ? ` · Oprită pe ${item.stoppedDate}`
                              : ''}
                          </p>
                          <p style={{ fontSize: '12px', color: '#6E5D50', marginTop: '2px' }}>
                            Adăpost: {breakdown.shelterAmount.toFixed(2)} RON ({breakdown.shelterPct}%) · Platformă (3%):{' '}
                            {breakdown.platformFee.toFixed(2)} RON · Netopia: {breakdown.netopiaFee.toFixed(2)} RON
                          </p>
                        </div>
                        <div className="ad-history-right">
                          <strong className="ad-history-amount">{item.amount} RON</strong>
                          <span
                            className={`ad-badge ${isStopped ? 'is-pending' : 'is-active'}`}
                          >
                            {isStopped ? 'Susținere oprită' : 'Chitanță emisă'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal confirmare oprire susținere / anulare donație */}
      {stopTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={handleCloseStopModal}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(43, 29, 20, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 1100,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#FFFDF8',
              border: '1px solid #DFCEB8',
              borderRadius: '20px',
              padding: '24px 28px',
              maxWidth: '440px',
              width: '100%',
              boxShadow: '0 18px 40px rgba(43, 29, 20, 0.2)',
              color: '#3F2C20',
            }}
          >
            {stopSuccessName ? (
              <>
                <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontFamily: 'Georgia, serif' }}>
                  Susținerea a fost oprită
                </h3>
                <p style={{ margin: '0 0 20px', fontSize: '14px', color: '#6E5D50', lineHeight: 1.5 }}>
                  Susținerea pentru <strong>{stopSuccessName}</strong> a fost oprită. Plățile
                  efectuate rămân salvate în tab-ul <strong>Istoric plăți &amp; Chitanțe</strong>.
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="ad-gold-btn"
                    onClick={handleCloseStopModal}
                  >
                    Închide
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontFamily: 'Georgia, serif' }}>
                  Oprești susținerea pentru {stopTarget.item.animalName}?
                </h3>
                <p style={{ margin: '0 0 20px', fontSize: '14px', color: '#6E5D50', lineHeight: 1.5 }}>
                  Nu se vor mai face debitări viitoare pentru{' '}
                  <strong>{stopTarget.item.animalName}</strong>, iar istoricul donațiilor va rămâne
                  disponibil în secțiunea de chitanțe.
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    className="ad-secondary-pill-btn"
                    onClick={handleCloseStopModal}
                  >
                    Renunță
                  </button>
                  <button
                    type="button"
                    className="ad-outline-danger-btn"
                    onClick={handleConfirmStop}
                  >
                    Da, oprește susținerea
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <Footer />
      <FloatingBtn />
    </div>
  );
}