import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { AnimalModal } from '../components/AnimalModal';
import dogIcon from '../assets/dog-icon.svg';
import { API_BASE_URL } from '../config';
import { useLanguage } from '../useLanguage';
import { clearDonationIntent, getPendingIntents, PendingIntent } from '../pendingIntent';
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
  receiptNumber?: string;
}

type PageTab = 'animals' | 'cards' | 'history';
type HistoryFilter = 'all' | 'monthly' | 'once';

const CARDS_STORAGE_KEY = 'fureverhome_saved_cards';
const CARDS_COUNT_KEY = 'fureverhome_saved_cards_count';
const ACTIVE_CARD_LABEL_KEY = 'fureverhome_active_card_label';
const DONATIONS_STORAGE_KEY = 'fureverhome_completed_donations';
const STOPPED_DONATIONS_KEY = 'fureverhome_stopped_donation_ids';

function readStoppedDonationIds(): string[] {
  try {
    const raw = localStorage.getItem(STOPPED_DONATIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function addStoppedDonationId(id: string): void {
  try {
    const current = new Set(readStoppedDonationIds());
    current.add(String(id));
    localStorage.setItem(STOPPED_DONATIONS_KEY, JSON.stringify(Array.from(current)));
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore storage errors
  }
}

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

function escapePdfText(input: string): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ');
  return normalized.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function buildReceiptPdfBlob(
  item: DistanceDonationItem,
  breakdown: ReturnType<typeof calculateDonationBreakdown>
): Blob {
  const receiptCode = item.receiptNumber || `FH-${item.id.slice(-6).toUpperCase()}`;
  const lines = [
    'FUREVERHOME - CHITANTA DONATIE',
    '------------------------------------------------------------',
    `Numar chitanta: ${receiptCode}`,
    `Data: ${item.date || new Date().toLocaleDateString('ro-RO')}`,
    `Animal sustinut: ${item.animalName}`,
    `Adapost: ${item.shelterName}`,
    `Tip donatie: ${item.frequency === 'monthly' ? 'Recurenta lunara' : 'Donatie unica'}`,
    `Metoda de plata: ${item.cardLabel || 'Card bancar'}`,
    `Status: ${item.status === 'cancelled' ? 'Sustinere oprita' : 'Confirmata'}`,
    '------------------------------------------------------------',
    `Suma totala platita: ${item.amount.toFixed(2)} RON`,
    `Ajunge la adapost (${breakdown.shelterPct}%): ${breakdown.shelterAmount.toFixed(2)} RON`,
    `Comision platforma (3%): ${breakdown.platformFee.toFixed(2)} RON`,
    `Procesator Netopia (1.19% + 0.30 lei): ${breakdown.netopiaFee.toFixed(2)} RON`,
    '------------------------------------------------------------',
    'Multumim pentru sprijinul acordat animalelor din adaposturi.',
  ];

  const streamOps = [
    'BT',
    '/F1 11 Tf',
    '50 760 Td',
    '16 TL',
    ...lines.map((line, idx) =>
      idx === 0 ? `(${escapePdfText(line)}) Tj` : `T* (${escapePdfText(line)}) Tj`
    ),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamOps.length} >>\nstream\n${streamOps}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

function readSavedCards(): SavedCardItem[] {
  const result: SavedCardItem[] = [];
  const seen = new Set<string>();

  const sources = [
    localStorage.getItem(CARDS_STORAGE_KEY),
    localStorage.getItem('fureverhome_saved_cards_list'),
    sessionStorage.getItem('fureverhome_saved_cards_list'),
  ];

  for (const raw of sources) {
    try {
      if (!raw) continue;

      const parsed = JSON.parse(raw);

      if (!Array.isArray(parsed)) continue;

      for (const c of parsed) {
        if (!c || !c.last4) continue;

        const last4 = String(c.last4);

        const brandUpper = String(c.brand || 'CARD').toUpperCase();

        const brand =
          brandUpper === 'VISA'
            ? 'VISA'
            : brandUpper === 'MASTERCARD'
              ? 'MASTERCARD'
              : 'CARD';

        const key = `${brand}-${last4}`;

        if (seen.has(key)) continue;
        seen.add(key);

        result.push({
          id: String(c.id || `card-${last4}`),
          brand,
          last4,
          holderName: String(c.holderName || c.holder || 'TITULAR CARD').toUpperCase(),
          expiry: String(c.expiry || ''),
          billingAddress: String(c.billingAddress || ''),
          isPrimary: Boolean(c.isPrimary ?? c.isDefault),
        });
      }
    } catch (error) {
      console.error('Eroare la citirea cardurilor:', error);
    }
  }

  return result;
}

function writeSavedCards(cards: SavedCardItem[]): void {
  try {
    localStorage.setItem(CARDS_STORAGE_KEY, JSON.stringify(cards));

    const compatibleCards = cards.map((c) => ({
      id: c.id,
      brand: c.brand,
      last4: c.last4,
      holder: c.holderName,
      expiry: c.expiry,
      isDefault: c.isPrimary,
    }));

    localStorage.setItem('fureverhome_saved_cards_list', JSON.stringify(compatibleCards));
    sessionStorage.setItem('fureverhome_saved_cards_list', JSON.stringify(compatibleCards));

    localStorage.setItem(CARDS_COUNT_KEY, String(cards.length));
    sessionStorage.setItem(CARDS_COUNT_KEY, String(cards.length));

    const primary = cards.find((c) => c.isPrimary) || cards[0];

    if (primary) {
      const label = `${primary.brand} •••• ${primary.last4}`;
      localStorage.setItem(ACTIVE_CARD_LABEL_KEY, label);
      sessionStorage.setItem(ACTIVE_CARD_LABEL_KEY, label);
    } else {
      localStorage.removeItem(ACTIVE_CARD_LABEL_KEY);
      sessionStorage.removeItem(ACTIVE_CARD_LABEL_KEY);
    }

    window.dispatchEvent(new Event('storage'));
  } catch (error) {
    console.error('Eroare la salvarea cardurilor:', error);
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

function normalizeMediaSrc(src: unknown): string {
  if (typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = trimmed.replace(/^\/+/, '');
  return `${base}/${path}`;
}

function resolveAnimalImage(rawAnimal: any, fallbackImage?: string): string {
  const obj = rawAnimal && typeof rawAnimal === 'object' ? rawAnimal : {};
  const candidates = [
    Array.isArray(obj.images) ? obj.images[0] : undefined,
    Array.isArray(obj.photos) ? obj.photos[0] : undefined,
    obj.imageUrl,
    obj.image_url,
    obj.image,
    obj.animalImage,
    obj.animal_image,
    obj.imagineAnimal,
    obj.imagine_animal,
    obj.urlPoza,
    obj.url_poza,
    obj.photoUrl,
    fallbackImage,
  ];
  for (const cand of candidates) {
    const normalized = normalizeMediaSrc(cand);
    if (normalized && !normalized.endsWith('dog-icon.svg')) {
      return normalized;
    }
  }
  return dogIcon;
}

export default function AdoptiiDistanta() {
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useLanguage();
  const en = lang === 'en';
  const t = (ro: string, english: string) => (en ? english : ro);

  const [activeTab, setActiveTab] = useState<PageTab>(() => {
    const requestedTab = (location.state as any)?.initialTab;
    return requestedTab === 'cards' || requestedTab === 'history' ? requestedTab : 'animals';
  });
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  const [donations, setDonations] = useState<DistanceDonationItem[]>([]);
  const [donationsError, setDonationsError] = useState(false);
  const [donationIntents, setDonationIntents] = useState<PendingIntent[]>(() =>
    getPendingIntents().filter((i) => i.type === 'donation')
  );
  const [savedCards, setSavedCards] = useState<SavedCardItem[]>(() => readSavedCards());
  const [dbAnimalsById, setDbAnimalsById] = useState<Record<string, any>>({});

  const findDbAnimal = (animalId?: string | number | null, animalName?: string | null) => {
    if (animalId !== undefined && animalId !== null && String(animalId).trim() !== '') {
      const cleanId = String(animalId).replace(/^catalog-/, '').trim();
      if (dbAnimalsById[cleanId]) return dbAnimalsById[cleanId];
    }
    if (animalName && animalName.trim() !== '') {
      const byName = dbAnimalsById[`name:${animalName.trim().toLowerCase()}`];
      if (byName) return byName;
    }
    return undefined;
  };

  useEffect(() => {
    const controller = new AbortController();

    setDonations([]);
    setDonationsError(false);

    fetch(`${API_BASE_URL}/api/donatii/mele`, {
      credentials: 'include',
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        return response.json();
      })
      .then((result) => {
        if (controller.signal.aborted || !Array.isArray(result)) return;

        const stoppedIds = new Set(readStoppedDonationIds());
        const items: DistanceDonationItem[] = result.map((d: any) => {
          const resolvedId = d.animalId ?? d.idAnimal ?? '';
          const resolvedName = d.animalName || d.numeAnimal || '';
          const rawImg = resolveAnimalImage(d, d.animalImage || d.imageUrl || d.urlPoza || '');
          const isStopped = stoppedIds.has(String(d.id));

          return {
            id: String(d.id),
            animalId: resolvedId,
            animalName: resolvedName,
            animalImage: rawImg,
            shelterName: d.shelterName || d.numeCentru || 'Adăpost FurEverHome',
            amount: Number(d.amount ?? d.suma ?? 0),
            frequency: d.frequency === 'once' ? 'once' : 'monthly',
            status: isStopped ? 'cancelled' : 'completed',
            statusBadge: isStopped ? t('Oprită', 'Stopped') : 'Înregistrată',
            stoppedDate: isStopped
              ? new Date().toLocaleDateString(en ? 'en-GB' : 'ro-RO')
              : undefined,
            date: d.date ? new Date(d.date).toLocaleDateString('ro-RO') : '',
            totalDonated: Number(d.amount ?? d.suma ?? 0),
            receiptNumber: `FH-${d.id}`,
          };
        });

        setDonations(items);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDonationsError(true);
          console.error('Eroare donații:', error);
        }
      });

    return () => controller.abort();
  }, [location.key, en]);

  const [detailDonation, setDetailDonation] = useState<DistanceDonationItem | null>(null);
  const [modalAnimal, setModalAnimal] = useState<any | null>(null);
  const [cardToDelete, setCardToDelete] = useState<SavedCardItem | null>(null);
  const [recurringCardModalOpen, setRecurringCardModalOpen] = useState(false);

  const [stopTarget, setStopTarget] = useState<
    | { kind: 'donation'; item: DistanceDonationItem }
    | { kind: 'intent'; item: PendingIntent }
    | null
  >(null);
  const [stopSuccessName, setStopSuccessName] = useState<string | null>(null);

  const [cardNumber, setCardNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [isPrimaryCard, setIsPrimaryCard] = useState(true);
  const [cardError, setCardError] = useState('');
  const [cardSuccess, setCardSuccess] = useState('');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);

  useEffect(() => {
    const requestedTab = (location.state as any)?.initialTab;
    if (requestedTab === 'animals' || requestedTab === 'cards' || requestedTab === 'history') {
      setActiveTab(requestedTab);
    }
    setDonationIntents(getPendingIntents().filter((i) => i.type === 'donation'));
  }, [location.state, location.key]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(`${API_BASE_URL}/api/animals`, { signal: controller.signal }).then((res) =>
        res.ok ? res.json() : []
      ),
      fetch(`${API_BASE_URL}/api/animals?adoptionType=distanta`, { signal: controller.signal }).then(
        (res) => (res.ok ? res.json() : [])
      ),
    ])
      .then(([fizicaList, distantaList]) => {
        if (controller.signal.aborted) return;
        const merged = [
          ...(Array.isArray(fizicaList) ? fizicaList : []),
          ...(Array.isArray(distantaList) ? distantaList : []),
        ];
        const map: Record<string, any> = {};
        for (const a of merged) {
          const aid = a?.id ?? a?.id_animal ?? a?.idAnimal;
          if (aid != null) map[String(aid)] = a;
          if (a?.name) map[`name:${String(a.name).trim().toLowerCase()}`] = a;
          if (a?.nume) map[`name:${String(a.nume).trim().toLowerCase()}`] = a;
        }
        setDbAnimalsById(map);
        setDonations((prev) =>
          prev.map((item) => {
            const cleanId =
              item.animalId !== undefined && item.animalId !== null
                ? String(item.animalId).replace(/^catalog-/, '').trim()
                : '';
            const matched =
              (cleanId && map[cleanId]) ||
              (item.animalName ? map[`name:${item.animalName.trim().toLowerCase()}`] : undefined);
            if (!matched) return item;
            const resolvedImg = resolveAnimalImage(matched, item.animalImage);
            return {
              ...item,
              animalId: item.animalId || matched.id || matched.id_animal || matched.idAnimal || '',
              animalImage: resolvedImg,
              shelterName: matched.shelter || matched.shelterName || matched.numeCentru || item.shelterName,
            };
          })
        );
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const syncAll = () => {
      setSavedCards(readSavedCards());
      setDonationIntents(getPendingIntents().filter((i) => i.type === 'donation'));
      const stoppedIds = new Set(readStoppedDonationIds());
      setDonations((prev) =>
        prev.map((d) =>
          stoppedIds.has(String(d.id)) && d.status !== 'cancelled'
            ? { ...d, status: 'cancelled', statusBadge: t('Oprită', 'Stopped'), nextPaymentDate: undefined }
            : d
        )
      );
    };

    window.addEventListener('focus', syncAll);
    window.addEventListener('storage', syncAll);

    return () => {
      window.removeEventListener('focus', syncAll);
      window.removeEventListener('storage', syncAll);
    };
  }, [en]);

  const activeDonations = donations.filter(
    (d) => d.status !== 'cancelled' && (Boolean(d.animalId) || Boolean(d.animalName))
  );

  const hasActiveRecurringDonations = activeDonations.some(
    (d) => d.frequency === 'monthly' && d.status !== 'cancelled'
  );

  const handleOpenAnimalProfileOrModal = (
    animalId: string | number | null | undefined,
    animalName: string,
    fallbackShelter?: string,
    fallbackImage?: string
  ) => {
    const matched = findDbAnimal(animalId, animalName);
    const imgSrc = resolveAnimalImage(matched, fallbackImage);
    const resolvedId = matched?.id ?? matched?.id_animal ?? matched?.idAnimal ?? animalId;
    const payload = {
      ...(matched || {}),
      id: resolvedId ?? animalName,
      name: matched?.name || matched?.nume || animalName,
      shelter: matched?.shelter || matched?.shelterName || matched?.numeCentru || fallbackShelter || 'Adăpost FurEverHome',
      location: matched?.location || matched?.shelter || matched?.shelterName || matched?.numeCentru || fallbackShelter || 'Adăpost FurEverHome',
      imageUrl: imgSrc,
      images: Array.isArray(matched?.images) && matched.images.length > 0 ? matched.images : [imgSrc],
    };

    if (window.innerWidth <= 768 && resolvedId != null && String(resolvedId).trim() !== '') {
      const cleanId = String(resolvedId).replace(/^catalog-/, '');
      navigate(`/animal/${cleanId}?tip=la_distanta`, {
        state: { animal: payload, isDistanceMode: true, from: 'adoptii-distanta' },
      });
    } else {
      setModalAnimal(payload);
    }
  };

  const handleOpenReceiptPdf = (item: DistanceDonationItem) => {
    const breakdown = calculateDonationBreakdown(item.amount);
    const blob = buildReceiptPdfBlob(item, breakdown);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const handleStartEditCard = (card: SavedCardItem) => {
    setEditingCardId(card.id);
    setCardNumber('');
    setHolderName(card.holderName);
    setExpiry(card.expiry);
    setCvv('');
    setBillingAddress(card.billingAddress || '');
    setIsPrimaryCard(card.isPrimary);
    setCardError('');
    setCardSuccess('');
    const formEl = document.querySelector<HTMLElement>('.ad-card-form-panel');
    formEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleCancelEditCard = () => {
    setEditingCardId(null);
    setCardNumber('');
    setHolderName('');
    setExpiry('');
    setCvv('');
    setBillingAddress('');
    setIsPrimaryCard(true);
    setCardError('');
    setCardSuccess('');
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    setCardError('');
    setCardSuccess('');

    const digits = cardNumber.replace(/\D/g, '');
    const isEditing = Boolean(editingCardId);

    if (!isEditing && digits.length < 13) {
      setCardError(
        t(
          'Introdu un număr de card valid (minim 13 cifre).',
          'Enter a valid card number (at least 13 digits).'
        )
      );
      return;
    }
    if (isEditing && digits.length > 0 && digits.length < 13) {
      setCardError(
        t(
          'Dacă modifici numărul cardului, introdu minim 13 cifre.',
          'If updating the card number, enter at least 13 digits.'
        )
      );
      return;
    }
    if (!holderName.trim()) {
      setCardError(
        t(
          'Introdu numele titularului exact ca pe card.',
          'Enter the cardholder name exactly as shown on the card.'
        )
      );
      return;
    }
    if (!isValidFutureExpiry(expiry)) {
      setCardError(
        t(
          'Introdu o dată de expirare validă din prezent sau viitor (LL/AA).',
          'Enter a valid current or future expiry date (MM/YY).'
        )
      );
      return;
    }
    if (!isEditing && cvv.replace(/\D/g, '').length < 3) {
      setCardError(
        t(
          'Introdu codul CVV/CVC de pe spatele cardului.',
          'Enter the CVV/CVC security code from the back of the card.'
        )
      );
      return;
    }

    if (isEditing && editingCardId) {
      let nextCards = savedCards.map((c) => {
        if (c.id !== editingCardId) {
          return isPrimaryCard ? { ...c, isPrimary: false } : c;
        }
        return {
          ...c,
          brand: digits.length >= 13 ? detectBrand(digits) : c.brand,
          last4: digits.length >= 13 ? digits.slice(-4) : c.last4,
          holderName: holderName.trim().toUpperCase(),
          expiry,
          billingAddress: billingAddress.trim(),
          isPrimary: savedCards.length === 1 ? true : isPrimaryCard,
        };
      });
      if (nextCards.length > 0 && !nextCards.some((c) => c.isPrimary)) {
        nextCards = nextCards.map((c, idx) => (idx === 0 ? { ...c, isPrimary: true } : c));
      }

      setSavedCards(nextCards);
      writeSavedCards(nextCards);
      setEditingCardId(null);
      setCardNumber('');
      setHolderName('');
      setExpiry('');
      setCvv('');
      setBillingAddress('');
      setCardSuccess(
        t('Datele cardului au fost actualizate.', 'Card details have been updated.')
      );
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
    setCardSuccess(
      t('Cardul a fost salvat în contul tău.', 'The card has been saved to your account.')
    );
  };

  const handleSetPrimaryCard = (cardId: string) => {
    const nextCards = savedCards.map((c) => ({
      ...c,
      isPrimary: c.id === cardId,
    }));
    setSavedCards(nextCards);
    writeSavedCards(nextCards);
  };

  const requestDeleteCard = (card: SavedCardItem) => {
    setCardError('');
    setCardSuccess('');
    if (hasActiveRecurringDonations && (card.isPrimary || savedCards.length === 1)) {
      setRecurringCardModalOpen(true);
      return;
    }
    setCardToDelete(card);
  };

  const confirmDeleteCard = () => {
    if (!cardToDelete) return;
    const filtered = savedCards.filter((c) => c.id !== cardToDelete.id);
    if (filtered.length > 0 && !filtered.some((c) => c.isPrimary)) {
      filtered[0].isPrimary = true;
    }
    setSavedCards(filtered);
    writeSavedCards(filtered);
    setCardToDelete(null);
    setCardSuccess(
      t('Cardul a fost șters din contul tău.', 'The card has been removed from your account.')
    );
  };

  const handleConfirmStop = () => {
    if (!stopTarget) return;

    if (stopTarget.kind === 'donation') {
      const targetItem = stopTarget.item;
      const todayFormatted = new Date().toLocaleDateString(en ? 'en-GB' : 'ro-RO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      addStoppedDonationId(targetItem.id);

      const next = donations.map((d) =>
        String(d.id) === String(targetItem.id)
          ? {
              ...d,
              status: 'cancelled' as const,
              statusBadge: t('Oprită', 'Stopped'),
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

  const activeMonthlyTotal = activeDonations
    .filter((d) => d.frequency === 'monthly' && d.status !== 'cancelled')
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
        <div className="ad-top-bar">
          <button
            type="button"
            className="ad-gold-btn"
            onClick={() => navigate('/catalog', { state: { adoptionType: 'distanta' } })}
          >
            {t('+ Susține încă un animal', '+ Support another animal')}
          </button>
        </div>

        <div className="ad-header-row">
          <div>
            <span className="ad-eyebrow">
              {t('ADOPȚIE LA DISTANȚĂ ȘI PLĂȚI', 'REMOTE ADOPTION & PAYMENTS')}
            </span>
            <h1 className="ad-title">
              {t(
                'Donații, animale susținute și carduri',
                'Donations, supported animals & cards'
              )}
            </h1>
            <p className="ad-subtitle">
              {t(
                'Administrează animalele pe care le susții, metodele de plată și chitanțele.',
                'Manage the animals you support, your payment methods, and receipts.'
              )}
            </p>
          </div>

          <div className="ad-kpi-pair">
            <div className="ad-kpi-card">
              <span className="ad-kpi-label">{t('Activ lunar', 'Active monthly')}</span>
              <strong className="ad-kpi-value">
                {activeMonthlyTotal} {t('RON/lună', 'RON/mo')}
              </strong>
            </div>
            <div className="ad-kpi-card">
              <span className="ad-kpi-label">{t('Total donat', 'Total donated')}</span>
              <strong className="ad-kpi-value is-green">{totalDonated} RON</strong>
            </div>
          </div>
        </div>

        <div className="ad-tabs-pill" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'animals'}
            className={`ad-tab-btn ${activeTab === 'animals' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('animals')}
          >
            {t('Animale susținute', 'Supported animals')} (
            {activeDonations.length + donationIntents.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cards'}
            className={`ad-tab-btn ${activeTab === 'cards' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('cards')}
          >
            {t('Metode de plată', 'Payment methods')} ({savedCards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            className={`ad-tab-btn ${activeTab === 'history' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            {t('Istoric și chitanțe', 'History & receipts')} ({donations.length})
          </button>
        </div>

        {activeTab === 'animals' && (
          <div className="ad-tab-panel">
            {donationsError && (
              <div className="ad-history-empty">
                {t(
                  'Donațiile nu au putut fi încărcate de pe server.',
                  'Donations could not be loaded from the server.'
                )}
              </div>
            )}

            {donationIntents.length > 0 && (
              <div className="ad-items-stack">
                {donationIntents.map((intent) => {
                  const intentImg = resolveAnimalImage(
                    findDbAnimal(intent.animalId, intent.animalName),
                    intent.animalImage
                  );
                  return (
                    <div key={intent.id} className="ad-animal-card">
                      <div className="ad-animal-left">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenAnimalProfileOrModal(
                              intent.animalId,
                              intent.animalName,
                              intent.shelterName,
                              intentImg
                            )
                          }
                          title={t(`Vezi fișa lui ${intent.animalName}`, `View ${intent.animalName}'s profile`)}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', borderRadius: '14px', flexShrink: 0 }}
                        >
                          <img
                            src={intentImg}
                            alt={intent.animalName}
                            className="ad-animal-avatar"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = dogIcon;
                            }}
                          />
                        </button>
                        <div>
                          <div className="ad-animal-title-row">
                            <h3>{intent.animalName}</h3>
                            <span className="ad-badge is-pending">
                              {t('Donație nefinalizată', 'Unfinished donation')}
                            </span>
                          </div>
                          <p className="ad-animal-meta">
                            {intent.shelterName ||
                              t('Adăpost partener FurEverHome', 'FurEverHome partner shelter')}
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
                          {t('Anulează', 'Cancel')}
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
                                animalImage: intentImg,
                              },
                            })
                          }
                        >
                          {t('Continuă donația', 'Continue donation')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeDonations.length > 0 ? (
              <div className="ad-items-stack">
                {activeDonations.map((donation) => {
                  const isMonthly = donation.frequency === 'monthly';
                  const breakdown = calculateDonationBreakdown(donation.amount);
                  const matchedAnimal = findDbAnimal(donation.animalId, donation.animalName);
                  const resolvedImg = resolveAnimalImage(matchedAnimal, donation.animalImage);
                  const resolvedShelter =
                    matchedAnimal?.shelter || matchedAnimal?.shelterName || donation.shelterName;

                  return (
                    <div key={donation.id} className="ad-animal-card">
                      <div className="ad-animal-left">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenAnimalProfileOrModal(
                              donation.animalId,
                              donation.animalName,
                              resolvedShelter,
                              resolvedImg
                            )
                          }
                          title={t(`Vezi fișa lui ${donation.animalName}`, `View ${donation.animalName}'s profile`)}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', borderRadius: '14px', flexShrink: 0 }}
                        >
                          <img
                            src={resolvedImg}
                            alt={donation.animalName}
                            className="ad-animal-avatar"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = dogIcon;
                            }}
                          />
                        </button>
                        <div>
                          <div className="ad-animal-title-row">
                            <h3>{donation.animalName}</h3>
                            <span className="ad-badge is-active">
                              {donation.statusBadge ||
                                (isMonthly
                                  ? t('Activă', 'Active')
                                  : t('Finalizată', 'Completed'))}
                            </span>
                          </div>
                          <p className="ad-animal-meta">
                            {resolvedShelter} ·{' '}
                            {isMonthly
                              ? `${donation.amount} ${t('RON/lună', 'RON/month')}`
                              : `${t('Donație unică', 'One-time donation')} ${donation.amount} RON`}
                            {isMonthly && donation.nextPaymentDate
                              ? ` · ${t('Următoarea plată', 'Next payment')}: ${donation.nextPaymentDate}`
                              : ''}
                          </p>
                          <p className="ad-animal-submeta">
                            {t('Adăpost', 'Shelter')}: {breakdown.shelterAmount.toFixed(2)} RON (
                            {breakdown.shelterPct}%) · {t('Platformă', 'Platform')}:{' '}
                            {breakdown.platformFee.toFixed(2)} RON · Netopia:{' '}
                            {breakdown.netopiaFee.toFixed(2)} RON
                          </p>
                        </div>
                      </div>

                      <div className="ad-animal-actions">
                        <button
                          type="button"
                          className="ad-secondary-pill-btn"
                          onClick={() =>
                            setDetailDonation({
                              ...donation,
                              animalImage: resolvedImg,
                              shelterName: resolvedShelter,
                            })
                          }
                        >
                          {t('Vezi detalii', 'View details')}
                        </button>
                        <button
                          type="button"
                          className="ad-outline-danger-btn"
                          onClick={() => {
                            setStopSuccessName(null);
                            setStopTarget({ kind: 'donation', item: donation });
                          }}
                        >
                          {t('Oprește susținerea', 'Stop support')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              donationIntents.length === 0 && (
                <div className="ad-empty-box">
                  <h2 className="ad-empty-title">
                    {t(
                      'Nu susții încă niciun animal la distanță',
                      'You are not supporting any remote adoption animal yet'
                    )}
                  </h2>
                  <p className="ad-empty-desc">
                    {t(
                      'Alege un animal cu nevoi speciale din catalog și susține-i tratamentul și cazarea cu orice sumă dorești.',
                      'Choose an animal with special needs from the catalog and support its care and shelter with any amount.'
                    )}
                  </p>
                  <button
                    type="button"
                    className="ad-gold-btn ad-gold-btn--lg"
                    onClick={() => navigate('/catalog', { state: { adoptionType: 'distanta' } })}
                  >
                    {t('Susține un animal acum', 'Support an animal now')}
                  </button>
                </div>
              )
            )}
          </div>
        )}

        {activeTab === 'cards' && (
          <div className="ad-tab-panel">
            {savedCards.length === 0 ? (
              <div className="ad-info-banner">
                <div>
                  <h3>
                    {t(
                      'Nu ai niciun card bancar salvat în cont',
                      'No bank card saved in your account'
                    )}
                  </h3>
                  <p>
                    {t(
                      'Adaugă un card bancar pentru a susține rapid animalele prin donații unice sau recurente. Poți șterge cardul și adăuga unul nou oricând.',
                      'Add a bank card to quickly support animals through one-time or recurring donations. You can remove the card and add a new one anytime.'
                    )}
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
                            <span className="ad-badge is-active">
                              {t('Card principal', 'Primary card')}
                            </span>
                          )}
                        </div>
                        <p className="ad-saved-card-meta">
                          {card.holderName} · {t('Expiră', 'Expires')} {card.expiry}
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
                          {t('Setează principal', 'Set as primary')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="ad-secondary-pill-btn"
                        onClick={() => handleStartEditCard(card)}
                      >
                        {t('Editează', 'Edit')}
                      </button>
                      <button
                        type="button"
                        className="ad-outline-danger-btn"
                        onClick={() => requestDeleteCard(card)}
                      >
                        {t('Șterge', 'Delete')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="ad-card-form-panel">
              <div className="ad-card-form-header">
                <div>
                  <h2>
                    {editingCardId
                      ? t('Editează cardul selectat', 'Edit selected card')
                      : savedCards.length === 0
                        ? t('Adaugă primul tău card', 'Add your first card')
                        : t('Adaugă un card nou', 'Add a new card')}
                  </h2>
                  <p>
                    {t(
                      'Suportă carduri Visa și Mastercard. Câmpurile sunt validate automat.',
                      'Supports Visa and Mastercard. All fields are validated automatically.'
                    )}
                  </p>
                </div>
              </div>

              <div className="ad-card-form-grid">
                <form className="ad-card-inputs" onSubmit={handleSaveCard}>
                  <label className="ad-field">
                    <span>{t('Număr card', 'Card number')}</span>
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
                    <span>
                      {t(
                        'Nume titular (exact ca pe card)',
                        'Cardholder name (exact as on card)'
                      )}
                    </span>
                    <input
                      type="text"
                      placeholder={t('EX: ELENA IONESCU', 'E.G. ELENA IONESCU')}
                      value={holderName}
                      onChange={(e) => setHolderName(e.target.value.toUpperCase())}
                    />
                  </label>

                  <div className="ad-field-row">
                    <label className="ad-field">
                      <span>{t('Data expirării (LL/AA)', 'Expiry date (MM/YY)')}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder={t('LL/AA', 'MM/YY')}
                        value={expiry}
                        onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                      />
                    </label>

                    <label className="ad-field">
                      <div className="ad-label-split">
                        <span>CVV / CVC</span>
                        <span
                          className="ad-cvv-hint"
                          title={t(
                            'Ultimele 3 cifre de pe spatele cardului',
                            'Last 3 digits on the back of the card'
                          )}
                        >
                          {t('Ce este CVV?', 'What is CVV?')}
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
                    <span>
                      {t(
                        'Adresă de facturare (opțională)',
                        'Billing address (optional)'
                      )}
                    </span>
                    <input
                      type="text"
                      placeholder={t(
                        'Str. Păcurari nr. 62, Iași',
                        '62 Păcurari St, Iași'
                      )}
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
                    <span>
                      {t(
                        'Setează ca card principal pentru donațiile recurente',
                        'Set as primary card for recurring donations'
                      )}
                    </span>
                  </label>

                  {cardError && <p className="ad-form-error">{cardError}</p>}
                  {cardSuccess && <p className="ad-form-success">{cardSuccess}</p>}

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="submit" className="ad-dark-submit-btn">
                      {editingCardId
                        ? t('Salvează modificările', 'Save changes')
                        : t('Salvează cardul', 'Save card')}
                    </button>
                    {editingCardId && (
                      <button
                        type="button"
                        className="ad-secondary-pill-btn"
                        onClick={handleCancelEditCard}
                      >
                        {t('Renunță', 'Cancel')}
                      </button>
                    )}
                  </div>
                </form>

                <div className="ad-card-preview-col">
                  <div className="ad-visual-card">
                    <div className="ad-visual-card-top">
                      <span className="ad-card-chip" />
                      <span className="ad-visual-brand">{previewBrand}</span>
                    </div>

                    <div className="ad-visual-number-block">
                      <small>{t('NUMĂR CARD', 'CARD NUMBER')}</small>
                      <div className="ad-visual-number">{previewNumber}</div>
                    </div>

                    <div className="ad-visual-card-bottom">
                      <div>
                        <small>{t('TITULAR', 'CARDHOLDER')}</small>
                        <strong>{holderName.trim() || 'ELENA IONESCU'}</strong>
                      </div>
                      <div className="ad-visual-expiry">
                        <small>{t('EXPIRĂ', 'EXPIRES')}</small>
                        <strong>{expiry || t('LL/AA', 'MM/YY')}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="ad-security-note">
                    <strong>
                      {t(
                        'Procesare securizată SSL 256-bit · 3D Secure',
                        'SSL 256-bit & 3D Secure processing'
                      )}
                    </strong>
                    <p>
                      {t(
                        'Nu stocăm codul CVV. Datele cardului sunt protejate conform standardului PCI-DSS.',
                        'We never store the CVV code. Card data is protected under PCI-DSS standards.'
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="ad-tab-panel">
            <div className="ad-history-card">
              <div className="ad-history-header">
                <div>
                  <h2>{t('Istoric plăți și chitanțe', 'Payment history & receipts')}</h2>
                  <p>
                    {t(
                      'Toate donațiile confirmate și chitanțele disponibile în format PDF.',
                      'All confirmed donations and receipts available in PDF format.'
                    )}
                  </p>
                </div>

                <div className="ad-filter-pills">
                  <button
                    type="button"
                    className={historyFilter === 'all' ? 'is-active' : ''}
                    onClick={() => setHistoryFilter('all')}
                  >
                    {t('Toate', 'All')}
                  </button>
                  <button
                    type="button"
                    className={historyFilter === 'monthly' ? 'is-active' : ''}
                    onClick={() => setHistoryFilter('monthly')}
                  >
                    {t('Recurente', 'Recurring')}
                  </button>
                  <button
                    type="button"
                    className={historyFilter === 'once' ? 'is-active' : ''}
                    onClick={() => setHistoryFilter('once')}
                  >
                    {t('Unice', 'One-time')}
                  </button>
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <div className="ad-history-empty">
                  {t(
                    'Nu există plăți înregistrate pentru filtrul selectat.',
                    'No payments found for the selected filter.'
                  )}
                </div>
              ) : (
                <div className="ad-history-list">
                  {filteredHistory.map((item) => {
                    const isStopped = item.status === 'cancelled';
                    const breakdown = calculateDonationBreakdown(item.amount);
                    return (
                      <div key={item.id} className="ad-history-row">
                        <div>
                          <strong>
                            {t('Donație pentru', 'Donation for')} {item.animalName}
                          </strong>
                          <p>
                            {item.shelterName} ·{' '}
                            {item.frequency === 'monthly'
                              ? t('Recurentă lunar', 'Monthly recurring')
                              : t('Donație unică', 'One-time donation')}
                            {item.cardLabel ? ` · ${item.cardLabel}` : ''}
                            {isStopped && item.stoppedDate
                              ? ` · ${t('Oprită pe', 'Stopped on')} ${item.stoppedDate}`
                              : ''}
                          </p>
                          <p className="ad-history-submeta">
                            {t('Adăpost', 'Shelter')}: {breakdown.shelterAmount.toFixed(2)} RON (
                            {breakdown.shelterPct}%) · {t('Platformă', 'Platform')}:{' '}
                            {breakdown.platformFee.toFixed(2)} RON · Netopia:{' '}
                            {breakdown.netopiaFee.toFixed(2)} RON
                          </p>
                        </div>

                        <div className="ad-history-right">
                          <strong className="ad-history-amount">{item.amount} RON</strong>
                          <span
                            className={`ad-badge ${isStopped ? 'is-pending' : 'is-active'}`}
                          >
                            {isStopped
                              ? t('Susținere oprită', 'Support stopped')
                              : t('Chitanță emisă', 'Receipt issued')}
                          </span>
                          <button
                            type="button"
                            className="ad-secondary-pill-btn"
                            onClick={() => handleOpenReceiptPdf(item)}
                          >
                            {t('Vezi PDF', 'View PDF')}
                          </button>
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

      {detailDonation && (() => {
        const breakdown = calculateDonationBreakdown(detailDonation.amount);
        const dbAnimal = findDbAnimal(detailDonation.animalId, detailDonation.animalName);
        const resolvedImg = resolveAnimalImage(dbAnimal, detailDonation.animalImage);
        const resolvedShelter =
          dbAnimal?.shelter || dbAnimal?.shelterName || detailDonation.shelterName;
        const monthlyGoal = Number(
          dbAnimal?.monthlyDonationTarget ??
            dbAnimal?.monthlyGoal ??
            dbAnimal?.necesarLunar ??
            detailDonation.monthlyGoal ??
            0
        );
        const pct = Number(dbAnimal?.fundingPercent ?? 0);
        const monthlyRaised =
          monthlyGoal > 0 && pct > 0
            ? Math.round((monthlyGoal * pct) / 100)
            : Number(detailDonation.monthlyRaised ?? detailDonation.amount);

        return (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setDetailDonation(null)}
            className="ad-modal-backdrop"
          >
            <div onClick={(e) => e.stopPropagation()} className="ad-modal-card ad-detail-modal">
              <div className="ad-detail-top">
                <button
                  type="button"
                  onClick={() => {
                    setDetailDonation(null);
                    handleOpenAnimalProfileOrModal(
                      detailDonation.animalId,
                      detailDonation.animalName,
                      resolvedShelter,
                      resolvedImg
                    );
                  }}
                  title={t(`Vezi fișa lui ${detailDonation.animalName}`, `View ${detailDonation.animalName}'s profile`)}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', borderRadius: '14px', flexShrink: 0 }}
                >
                  <img
                    src={resolvedImg}
                    alt={detailDonation.animalName}
                    className="ad-animal-avatar"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = dogIcon;
                    }}
                  />
                </button>
                <div>
                  <h3 className="ad-modal-title">{detailDonation.animalName}</h3>
                  <p className="ad-detail-subtitle">{resolvedShelter}</p>
                </div>
              </div>

              <dl className="ad-detail-list">
                <div>
                  <dt>{t('Frecvență', 'Frequency')}</dt>
                  <dd>
                    {detailDonation.frequency === 'monthly'
                      ? t('Lunar (recurent)', 'Monthly (recurring)')
                      : t('O singură dată', 'One-time')}
                  </dd>
                </div>
                <div>
                  <dt>{t('Sumă', 'Amount')}</dt>
                  <dd>{detailDonation.amount} RON</dd>
                </div>
                {monthlyGoal > 0 && (
                  <div>
                    <dt>{t('Necesar lunar', 'Monthly goal')}</dt>
                    <dd>
                      {monthlyRaised} / {monthlyGoal} RON
                    </dd>
                  </div>
                )}
                {detailDonation.nextPaymentDate && (
                  <div>
                    <dt>{t('Următoarea plată', 'Next payment')}</dt>
                    <dd>{detailDonation.nextPaymentDate}</dd>
                  </div>
                )}
                <div>
                  <dt>{t('Ajunge la adăpost', 'To shelter')}</dt>
                  <dd>
                    {breakdown.shelterAmount.toFixed(2)} RON ({breakdown.shelterPct}%)
                  </dd>
                </div>
                <div>
                  <dt>{t('Comision platformă', 'Platform fee')}</dt>
                  <dd>{breakdown.platformFee.toFixed(2)} RON</dd>
                </div>
                <div>
                  <dt>{t('Procesator Netopia', 'Netopia fee')}</dt>
                  <dd>{breakdown.netopiaFee.toFixed(2)} RON</dd>
                </div>
              </dl>

              <div className="ad-modal-actions">
                <button
                  type="button"
                  className="ad-secondary-pill-btn"
                  onClick={() => handleOpenReceiptPdf(detailDonation)}
                >
                  {t('Vezi PDF', 'View PDF')}
                </button>
                <button
                  type="button"
                  className="ad-secondary-pill-btn"
                  onClick={() => {
                    setDetailDonation(null);
                    handleOpenAnimalProfileOrModal(
                      detailDonation.animalId,
                      detailDonation.animalName,
                      resolvedShelter,
                      resolvedImg
                    );
                  }}
                >
                  {t('Profil animal', 'Animal profile')}
                </button>
                <button
                  type="button"
                  className="ad-gold-btn"
                  onClick={() => setDetailDonation(null)}
                >
                  {t('Închide', 'Close')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {recurringCardModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setRecurringCardModalOpen(false)}
          className="ad-modal-backdrop"
        >
          <div onClick={(e) => e.stopPropagation()} className="ad-modal-card">
            <h3 className="ad-modal-title">
              {t('Card asociat unei donații recurente', 'Card linked to a recurring donation')}
            </h3>
            <p className="ad-modal-desc">
              {t(
                'Ai o adopție la distanță / donație lunară activă pe acest card. Pentru a-l șterge, trebuie fie să oprești susținerea recurentă, fie să adaugi mai întâi un alt card principal.',
                'You have an active monthly donation on this card. To delete it, either stop the recurring support or add another primary card first.'
              )}
            </p>
            <div className="ad-modal-actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ad-secondary-pill-btn"
                onClick={() => setRecurringCardModalOpen(false)}
              >
                {t('Închide', 'Close')}
              </button>
              <button
                type="button"
                className="ad-secondary-pill-btn"
                onClick={() => {
                  setRecurringCardModalOpen(false);
                  const input = document.querySelector<HTMLInputElement>('.ad-card-inputs input');
                  input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  input?.focus();
                }}
              >
                {t('+ Adaugă alt card', '+ Add another card')}
              </button>
              <button
                type="button"
                className="ad-gold-btn"
                onClick={() => {
                  setRecurringCardModalOpen(false);
                  setActiveTab('animals');
                }}
              >
                {t('Mergi la animale susținute', 'Go to supported animals')}
              </button>
            </div>
          </div>
        </div>
      )}

      {cardToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCardToDelete(null)}
          className="ad-modal-backdrop"
        >
          <div onClick={(e) => e.stopPropagation()} className="ad-modal-card">
            <h3 className="ad-modal-title">
              {t('Ștergi cardul salvat?', 'Delete saved card?')}
            </h3>
            <p className="ad-modal-desc">
              {t(
                `Ești sigur că vrei să ștergi cardul ${cardToDelete.brand} •••• ${cardToDelete.last4}? Această acțiune nu poate fi anulată.`,
                `Are you sure you want to delete ${cardToDelete.brand} •••• ${cardToDelete.last4}? This action cannot be undone.`
              )}
            </p>
            <div className="ad-modal-actions">
              <button
                type="button"
                className="ad-secondary-pill-btn"
                onClick={() => setCardToDelete(null)}
              >
                {t('Renunță', 'Cancel')}
              </button>
              <button
                type="button"
                className="ad-outline-danger-btn"
                onClick={confirmDeleteCard}
              >
                {t('Da, șterge cardul', 'Yes, delete card')}
              </button>
            </div>
          </div>
        </div>
      )}

      {stopTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={handleCloseStopModal}
          className="ad-modal-backdrop"
        >
          <div onClick={(e) => e.stopPropagation()} className="ad-modal-card">
            {stopSuccessName ? (
              <>
                <h3 className="ad-modal-title">
                  {t('Susținerea a fost oprită', 'Support has been stopped')}
                </h3>
                <p className="ad-modal-desc">
                  {t('Susținerea pentru', 'Support for')} <strong>{stopSuccessName}</strong>{' '}
                  {t(
                    'a fost oprită. Plățile efectuate rămân salvate în tab-ul',
                    'has been stopped. Completed payments remain saved in the'
                  )}{' '}
                  <strong>{t('Istoric și chitanțe', 'History & receipts')}</strong>{' '}
                  {t('tab.', 'tab.')}
                </p>
                <div className="ad-modal-actions">
                  <button
                    type="button"
                    className="ad-gold-btn"
                    onClick={handleCloseStopModal}
                  >
                    {t('Închide', 'Close')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 className="ad-modal-title">
                  {t('Oprești susținerea pentru', 'Stop supporting')}{' '}
                  {stopTarget.item.animalName}?
                </h3>
                <p className="ad-modal-desc">
                  {t(
                    'Nu se vor mai face debitări viitoare pentru',
                    'No future charges will be made for'
                  )}{' '}
                  <strong>{stopTarget.item.animalName}</strong>,{' '}
                  {t(
                    'iar istoricul donațiilor va rămâne disponibil în secțiunea de chitanțe.',
                    'and your donation history will remain available in the receipts section.'
                  )}
                </p>
                <div className="ad-modal-actions">
                  <button
                    type="button"
                    className="ad-secondary-pill-btn"
                    onClick={handleCloseStopModal}
                  >
                    {t('Renunță', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    className="ad-outline-danger-btn"
                    onClick={handleConfirmStop}
                  >
                    {t('Da, oprește susținerea', 'Yes, stop support')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {modalAnimal && (
        <AnimalModal animal={modalAnimal} onClose={() => setModalAnimal(null)} />
      )}

      <Footer />
      <FloatingBtn />
    </div>
  );
}