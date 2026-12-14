import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { AnimalCard } from '../components/AnimalCard';
import { AnimalModal } from '../components/AnimalModal';
import { mockAnimals as animalsMock } from '../data/animalsMock';
import dogIcon from '../assets/dog-icon.svg';
import { useLanguage } from '../useLanguage';
import { panoulMeuTranslations } from '../panoulMeuTranslations';
import { useAuthSession } from '../useAuthSession';
import { useRequests } from '../features/requests/context/RequestsContext';
import RequestCard from '../features/requests/components/RequestCard';
import CancelRequestModal from '../features/requests/components/CancelRequestModal';
import ContactShelterModal from '../features/requests/components/ContactShelterModal';
import type { AdoptionRequestItem as FeatureAdoptionRequestItem } from '../features/requests/types/request.types';
import { getPendingIntents, clearDonationIntent, PendingIntent } from '../pendingIntent';
import { API_BASE_URL } from '../config';
import './PanoulMeu.css';
import {
  emptyAdopterProfile,
  fetchAdopterProfile,
  type AdopterProfile,
} from '../data/adopterProfile';
import { isApplicable, sections } from './adopterProfileFields';

interface Animal {
  id: number;
  name: string;
  species: string;
  status: string;
  gender: string;
  age: string;
  size: string;
  shelter: string;
  vaccinated: boolean;
  dewormed: boolean;
  sterilized: boolean;
  imageUrl: string;
  breed?: string;
  sex?: string;
  temperament?: string;
  color?: string;
  location?: string;
  locationType?: string;
  images?: string[];
  microchipped?: boolean;
  petFriendly?: boolean;
  childFriendly?: boolean;
  noAllergies?: boolean;
}

type ActiveSummaryTab = 'physical' | 'distance' | 'adopted';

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
  stoppedDate?: string;
  totalDonated?: number;
  cardLabel?: string;
}

const DONATIONS_STORAGE_KEY = 'fureverhome_completed_donations';
const STOPPED_DONATIONS_KEY = 'fureverhome_stopped_donation_ids';
const SAVED_CARDS_COUNT_KEY = 'fureverhome_saved_cards_count';
const ACTIVE_CARD_LABEL_KEY = 'fureverhome_active_card_label';

const OPTIONAL_PROFILE_KEYS = new Set<string>([
  'occupationField',
  'experienceDetails',
]);

function calculateProfileCompletion(
  profile: AdopterProfile,
  email?: string
): number {
  const standardFields = sections
    .filter(({ id }) => id !== 'conditii-de-trai')
    .flatMap(({ fields }) => fields)
    .filter(
      (field) =>
        field.type !== 'checkbox' &&
        !OPTIONAL_PROFILE_KEYS.has(field.key) &&
        isApplicable(field, profile)
    );

  const standardAnswered = standardFields.filter(({ key }) => {
    if (key === 'email') return Boolean(email);
    if (key === 'speciesInterest') {
      return (
        Array.isArray(profile.speciesInterest) &&
        profile.speciesInterest.length > 0
      );
    }
    const val = profile[key];
    return typeof val === 'string' && Boolean(val.trim());
  }).length;

  let livingAnswered = [
    profile.hoursAlone?.trim(),
    profile.placeWhenAlone?.trim(),
    profile.placeToSleep?.trim(),
  ].filter(Boolean).length;

  if (email) {
    try {
      const livingRaw = localStorage.getItem(
        `fureverhome_living_conditions_${email}`
      );
      if (livingRaw) {
        const living = JSON.parse(livingRaw);
        livingAnswered = [
          living.hoursAloneOption,
          typeof living.whereAlone === 'string' ? living.whereAlone.trim() : '',
          typeof living.whereSleep === 'string' ? living.whereSleep.trim() : '',
        ].filter(Boolean).length;
      }
    } catch {
      // ignoră erorile de storage
    }
  }

  const totalRequired = standardFields.length + 3;
  if (totalRequired === 0) return 0;

  return Math.round(((standardAnswered + livingAnswered) * 100) / totalRequired);
}

function readStoredProfileCompletion(user?: any): number {
  const email = user?.email;
  try {
    if (email) {
      const savedPct = localStorage.getItem(
        `fureverhome_profile_completion_${email}`
      );
      if (savedPct !== null && !Number.isNaN(Number(savedPct))) {
        return Math.min(100, Math.max(0, Math.round(Number(savedPct))));
      }
      const localRaw = localStorage.getItem(
        `fureverhome_adopter_profile_${email}`
      );
      if (localRaw) {
        const parsed = JSON.parse(localRaw) as AdopterProfile;
        return calculateProfileCompletion(parsed, email);
      }
    }

    const fallbackPct = localStorage.getItem('fureverhome_profile_completion');
    if (fallbackPct !== null && !Number.isNaN(Number(fallbackPct))) {
      return Math.min(100, Math.max(0, Math.round(Number(fallbackPct))));
    }
  } catch {
    // ignoră erorile de storage
  }

  return user ? calculateProfileCompletion(emptyAdopterProfile(user), email) : 0;
}

function readStoredDonations(): DistanceDonationItem[] {
  try {
    const raw = localStorage.getItem(DONATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredDonations(items: DistanceDonationItem[]): void {
  try {
    localStorage.setItem(DONATIONS_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignoră erorile de storage
  }
}

function addStoppedDonationId(id: string): void {
  try {
    const raw = localStorage.getItem(STOPPED_DONATIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const set = new Set<string>(Array.isArray(parsed) ? parsed.map(String) : []);
    set.add(String(id));
    localStorage.setItem(STOPPED_DONATIONS_KEY, JSON.stringify(Array.from(set)));
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignoră erorile de storage
  }
}

function readStoppedDonationIdsSet(): Set<string> {
  try {
    const raw = localStorage.getItem(STOPPED_DONATIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set<string>(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set<string>();
  }
}

function removeStoredPendingIntent(targetType: 'visit' | 'donation', targetItem: PendingIntent): void {
  try {
    const storages = [localStorage, sessionStorage];
    const targetId = String(targetItem.animalId ?? '').trim();
    const targetName = String(targetItem.animalName ?? '').trim().toLowerCase();

    for (const store of storages) {
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (!key || !/intent/i.test(key)) continue;
        const raw = store.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((entry: any) => {
            if (!entry || entry.type !== targetType) return true;
            const entryId = String(entry.animalId ?? entry.id ?? '').trim();
            const entryName = String(entry.animalName ?? entry.name ?? '').trim().toLowerCase();
            const matchesId = targetId !== '' && entryId === targetId;
            const matchesName = targetName !== '' && entryName === targetName;
            return !(matchesId || matchesName);
          });
          store.setItem(key, JSON.stringify(filtered));
        }
      }
    }
  } catch {
    // ignoră erorile de storage
  }
}

function readStoredCardsCount(): number {
  try {
    const raw =
      localStorage.getItem(SAVED_CARDS_COUNT_KEY) ??
      sessionStorage.getItem(SAVED_CARDS_COUNT_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
  } catch {
    return 0;
  }
}

function writeStoredCardsCount(count: number): void {
  try {
    const val = String(Math.max(0, Math.floor(count)));
    localStorage.setItem(SAVED_CARDS_COUNT_KEY, val);
    sessionStorage.setItem(SAVED_CARDS_COUNT_KEY, val);
  } catch {
    // ignoră erorile de storage
  }
}

function readStoredActiveCardLabel(): string {
  try {
    const raw =
      localStorage.getItem(ACTIVE_CARD_LABEL_KEY) ??
      sessionStorage.getItem(ACTIVE_CARD_LABEL_KEY);
    return raw && raw.trim() !== '' ? raw.trim() : 'Visa •••• 4242';
  } catch {
    return 'Visa •••• 4242';
  }
}

function writeStoredActiveCardLabel(label: string): void {
  try {
    localStorage.setItem(ACTIVE_CARD_LABEL_KEY, label);
    sessionStorage.setItem(ACTIVE_CARD_LABEL_KEY, label);
  } catch {
    // ignoră erorile de storage
  }
}

function findAnimalInList(
  list: any[],
  intent: PendingIntent | null
): any | null {
  if (!intent || !Array.isArray(list)) return null;

  const targetId = String(intent.animalId ?? '').replace(/^catalog-/, '').trim();
  const targetName = String(intent.animalName ?? '').trim().toLowerCase();

  return (
    list.find((item) => {
      const itemId = String(item?.id ?? '').replace(/^catalog-/, '').trim();
      const sameId = targetId !== '' && itemId === targetId;
      const sameName =
        targetName !== '' && String(item?.name ?? '').trim().toLowerCase() === targetName;
      return sameId || sameName;
    }) || null
  );
}

function normalizeImageSrc(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }
  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = trimmed.replace(/^\/+/, '');
  return `${base}/${path}`;
}

function resolveAnimalPhoto(
  intent: PendingIntent | null,
  matchedAnimal: any | null
): string {
  const candidates = [
    Array.isArray(matchedAnimal?.images)
      ? matchedAnimal.images.find((img: any) => typeof img === 'string' && img.trim() !== '')
      : undefined,
    matchedAnimal?.imageUrl,
    matchedAnimal?.image,
    (intent as any)?.animalImage,
    (intent as any)?.imageUrl,
  ];

  for (const cand of candidates) {
    const normalized = normalizeImageSrc(cand);
    if (normalized && !normalized.endsWith('dog-icon.svg')) {
      return normalized;
    }
  }

  return dogIcon;
}

function getNextMonthFormatted(locale: string): string {
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  return next.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function PanoulMeu() {
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useLanguage();
  const en = lang === 'en';
  const t = (ro: string, english: string) => (en ? english : ro);
  const p = panoulMeuTranslations[lang as keyof typeof panoulMeuTranslations] || panoulMeuTranslations.ro;
  const { user } = useAuthSession();

  const requestsHook = useRequests() as any;
  const contextActiveRequests: FeatureAdoptionRequestItem[] = requestsHook?.activeRequests || [];
  const contextHistoryRequests: FeatureAdoptionRequestItem[] = requestsHook?.historyRequests || [];
  const cancelRequestFromContext = requestsHook?.cancelRequest;
  const refreshRequests = requestsHook?.refreshRequests;

  useEffect(() => {
    refreshRequests?.();
  }, [refreshRequests]);

  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnimal, setSelectedAnimal] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveSummaryTab>(() => {
    const stoppedIds = readStoppedDonationIdsSet();
    const hasDonations = readStoredDonations().some(
      (d) => d.status !== 'cancelled' && !stoppedIds.has(String(d.id))
    );
    const hasDonationIntent = getPendingIntents().some((i) => i.type === 'donation');
    return hasDonations || hasDonationIntent ? 'distance' : 'physical';
  });
  const carouselRef = useRef<HTMLDivElement>(null);
  const requestsSectionRef = useRef<HTMLElement>(null);
  const processedConfirmationRef = useRef<string | null>(null);

  const [pendingIntents, setPendingIntents] = useState<PendingIntent[]>(() => getPendingIntents());

  const [cancelTarget, setCancelTarget] = useState<{
    id: string;
    animalName: string;
    kind: 'request' | 'visit_intent' | 'donation' | 'donation_intent';
    intentItem?: PendingIntent;
    intentIndex?: number;
    donationItem?: DistanceDonationItem;
  } | null>(null);
  const [cancelSuccessName, setCancelSuccessName] = useState<string | null>(null);
  const [cancelBannerMessage, setCancelBannerMessage] = useState<string>('');
  const [isCancelling, setIsCancelling] = useState(false);

  const [contactTarget, setContactTarget] = useState<{
    shelterName: string;
    animalName: string;
  } | null>(null);

  const existingRequests: FeatureAdoptionRequestItem[] = contextActiveRequests.filter(
    (req) => !String(req.id).startsWith('intent-visit-')
  );

  const adoptedRequests: FeatureAdoptionRequestItem[] = contextHistoryRequests.filter(
    (req) => req.status === 'completed'
  );

  const [existingDonations, setExistingDonations] = useState<DistanceDonationItem[]>(() =>
    readStoredDonations()
  );
  const [savedCardsCount, setSavedCardsCount] = useState<number>(() => readStoredCardsCount());
  const [activeCardLabel, setActiveCardLabel] = useState<string>(() => readStoredActiveCardLabel());
  const [profileCompletion, setProfileCompletion] = useState<number>(() =>
    readStoredProfileCompletion(user)
  );

  useEffect(() => {
    setProfileCompletion(readStoredProfileCompletion(user));

    if (!user?.email) return;
    const controller = new AbortController();

    fetchAdopterProfile(controller.signal)
      .then((remoteProfile) => {
        if (controller.signal.aborted) return;
        const localRaw = localStorage.getItem(
          `fureverhome_adopter_profile_${user.email}`
        );
        const merged = localRaw
          ? { ...remoteProfile, ...JSON.parse(localRaw) }
          : remoteProfile;
        const pct = calculateProfileCompletion(merged, user.email);
        setProfileCompletion(pct);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    const syncIntents = () => {
      setPendingIntents(getPendingIntents());
      setExistingDonations(readStoredDonations());
      setSavedCardsCount(readStoredCardsCount());
      setActiveCardLabel(readStoredActiveCardLabel());
      setProfileCompletion(readStoredProfileCompletion(user));
    };
    window.addEventListener('focus', syncIntents);
    window.addEventListener('storage', syncIntents);
    return () => {
      window.removeEventListener('focus', syncIntents);
      window.removeEventListener('storage', syncIntents);
    };
  }, [user]);

  useEffect(() => {
    setPendingIntents(getPendingIntents());
  }, [selectedAnimal]);

  useEffect(() => {
    const stateObj = (location.state as any) || {};
    const completedDonation = stateObj.latestDonation || stateObj.donationSummary;

    if (!stateObj.donationCompleted || !completedDonation) {
      return;
    }

    const dedupKey = String(
      completedDonation.id ||
        completedDonation.receiptNumber ||
        `${completedDonation.animalName || 'barika'}-${completedDonation.amount || 50}-${completedDonation.frequency || 'monthly'}`
    );

    if (processedConfirmationRef.current === dedupKey) {
      return;
    }
    processedConfirmationRef.current = dedupKey;

    const freq: 'monthly' | 'once' =
      completedDonation.frequency === 'once' ? 'once' : 'monthly';
    const amount = Number(completedDonation.amount) > 0 ? Number(completedDonation.amount) : 50;
    const animalName = completedDonation.animalName || 'Barika';
    const shelterName = completedDonation.shelterName || 'Fundația Sky';
    const resolvedCardLabel = completedDonation.cardLabel || activeCardLabel;

    const newDonation: DistanceDonationItem = {
      id: completedDonation.id || completedDonation.receiptNumber || `don-${Date.now()}`,
      animalId: completedDonation.animalId ?? animalName.toLowerCase(),
      animalName,
      animalImage:
        completedDonation.animalImage && !String(completedDonation.animalImage).includes('dog-icon')
          ? completedDonation.animalImage
          : '',
      shelterName,
      amount,
      currency: 'RON',
      frequency: freq,
      status: 'active',
      statusBadge: freq === 'monthly' ? t('Activă', 'Active') : t('Finalizată', 'Completed'),
      nextPaymentDate: freq === 'monthly' ? getNextMonthFormatted(en ? 'en-GB' : 'ro-RO') : undefined,
      totalDonated: amount,
      cardLabel: resolvedCardLabel,
    };

    setExistingDonations((prev) => {
      const alreadyExists = prev.some(
        (item) =>
          item.id === newDonation.id ||
          (item.animalName === newDonation.animalName &&
            item.amount === newDonation.amount &&
            item.frequency === newDonation.frequency &&
            item.nextPaymentDate === newDonation.nextPaymentDate &&
            item.status !== 'cancelled')
      );
      const nextList = alreadyExists ? prev : [...prev, newDonation];
      writeStoredDonations(nextList);
      return nextList;
    });

    if (completedDonation.cardLabel) {
      setActiveCardLabel(completedDonation.cardLabel);
      writeStoredActiveCardLabel(completedDonation.cardLabel);
    }
    if (completedDonation.savedCard) {
      setSavedCardsCount((prev) => {
        const nextCount = prev === 0 ? 1 : prev;
        writeStoredCardsCount(nextCount);
        return nextCount;
      });
    }

    clearDonationIntent({
      animalId: completedDonation.animalId,
      animalName,
    });
    setPendingIntents(getPendingIntents());

    setActiveTab('distance');
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.state, location.pathname, navigate, activeCardLabel, en]);

  const firstName =
    (user as any)?.firstName?.trim() ||
    user?.email?.split('@')[0] ||
    'Elena';
  const city = (user as any)?.city?.trim() || 'Iași';

  const submittedAnimalIds = new Set(
    existingRequests.map((req) => String(req.animalId ?? '').trim())
  );
  const submittedAnimalNames = new Set(
    existingRequests.map((req) => String(req.animalName ?? '').trim().toLowerCase())
  );

  const visitIntents = pendingIntents.filter((item) => {
    if (item.type !== 'visit') return false;
    const id = String(item.animalId ?? '').trim();
    const name = String(item.animalName ?? '').trim().toLowerCase();
    return !(id && submittedAnimalIds.has(id)) && !(name && submittedAnimalNames.has(name));
  });
  const donationIntents = pendingIntents.filter((item) => item.type === 'donation');

  const stoppedDonationIds = readStoppedDonationIdsSet();
  const activeDonations = existingDonations.filter(
    (d) => d.status !== 'cancelled' && !stoppedDonationIds.has(String(d.id))
  );

  const hasExistingRequests = existingRequests.length > 0;
  const hasExistingDonations = activeDonations.length > 0;

  const physicalCount = existingRequests.length + visitIntents.length;
  const distanceCount = hasExistingDonations ? activeDonations.length : donationIntents.length;

  const activeRecurringDonations = activeDonations.filter(
    (d) => d.frequency === 'monthly' && d.status === 'active'
  );
  const hasActiveRecurring = activeRecurringDonations.length > 0;
  const monthlyActiveAmount = activeRecurringDonations.reduce(
    (sum, d) => sum + (Number(d.amount) || 0),
    0
  );
  const nextDebitDate =
    activeRecurringDonations.find((d) => d.nextPaymentDate)?.nextPaymentDate || '—';
  const totalDonatedAmount = existingDonations.reduce(
    (sum, d) => sum + (Number(d.totalDonated ?? d.amount) || 0),
    0
  );

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`${API_BASE_URL}/api/animals?adoptionType=fizica&limit=20`).then((r) =>
        r.ok ? r.json() : []
      ),
      fetch(`${API_BASE_URL}/api/animals?adoptionType=distanta&limit=50`).then((r) =>
        r.ok ? r.json() : []
      ),
    ])
      .then(([fizicaData, distantaData]) => {
        const merged = [
          ...(Array.isArray(fizicaData) ? fizicaData : []),
          ...(Array.isArray(distantaData) ? distantaData : []),
        ];
        const uniqueById = Array.from(
          new Map(merged.map((item: any) => [String(item?.id), item])).values()
        );
        setAnimals(uniqueById.length > 0 ? (uniqueById as Animal[]) : (animalsMock as any[]));
        setLoading(false);
      })
      .catch(() => {
        setAnimals(animalsMock as any[]);
        setLoading(false);
      });
  }, []);

  const handleConfirmCancelRequest = async () => {
    if (!cancelTarget || isCancelling) return;
    setIsCancelling(true);

    if (cancelTarget.kind === 'request') {
      const ok = await cancelRequestFromContext(cancelTarget.id);
      setIsCancelling(false);
      if (ok) {
        setCancelSuccessName(cancelTarget.animalName);
        setCancelBannerMessage(
          t(
            `Cererea pentru ${cancelTarget.animalName} a fost anulată.`,
            `The request for ${cancelTarget.animalName} has been cancelled.`
          )
        );
      }
      return;
    }

    if (
      cancelTarget.kind === 'visit_intent' &&
      cancelTarget.intentItem !== undefined &&
      cancelTarget.intentIndex !== undefined
    ) {
      const targetIntent = cancelTarget.intentItem;
      const targetIdx = cancelTarget.intentIndex;
      removeStoredPendingIntent('visit', targetIntent);
      setPendingIntents((prev) => {
        let visitIdx = -1;
        return prev.filter((entry) => {
          if (entry.type !== 'visit') return true;
          visitIdx += 1;
          return visitIdx !== targetIdx;
        });
      });
      setIsCancelling(false);
      setCancelSuccessName(cancelTarget.animalName);
      setCancelBannerMessage(
        t(
          `Programarea nefinalizată pentru ${cancelTarget.animalName} a fost anulată.`,
          `The unfinished visit for ${cancelTarget.animalName} has been cancelled.`
        )
      );
      return;
    }

    if (cancelTarget.kind === 'donation' && cancelTarget.donationItem) {
      const targetDonation = cancelTarget.donationItem;
      const todayFormatted = new Date().toLocaleDateString(en ? 'en-GB' : 'ro-RO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      addStoppedDonationId(String(targetDonation.id));
      setExistingDonations((prev) => {
        const nextList = prev.map((item) =>
          String(item.id) === String(targetDonation.id)
            ? {
                ...item,
                status: 'cancelled' as const,
                statusBadge: t('Anulată', 'Cancelled'),
                stoppedDate: todayFormatted,
                nextPaymentDate: undefined,
              }
            : item
        );
        writeStoredDonations(nextList);
        return nextList;
      });
      clearDonationIntent({
        animalId: targetDonation.animalId,
        animalName: targetDonation.animalName,
      });
      setPendingIntents(getPendingIntents());
      setIsCancelling(false);
      setCancelSuccessName(targetDonation.animalName);
      setCancelBannerMessage(
        t(
          `Susținerea pentru ${cancelTarget.animalName} a fost anulată. Plățile anterioare rămân în istoric.`,
          `Support for ${cancelTarget.animalName} has been cancelled. Past payments remain in history.`
        )
      );
      return;
    }

    if (
      cancelTarget.kind === 'donation_intent' &&
      cancelTarget.intentItem !== undefined &&
      cancelTarget.intentIndex !== undefined
    ) {
      const targetIntent = cancelTarget.intentItem;
      const targetIdx = cancelTarget.intentIndex;
      clearDonationIntent({
        animalId: targetIntent.animalId,
        animalName: targetIntent.animalName,
      });
      removeStoredPendingIntent('donation', targetIntent);
      setPendingIntents((prev) => {
        let donationIdx = -1;
        return prev.filter((entry) => {
          if (entry.type !== 'donation') return true;
          donationIdx += 1;
          return donationIdx !== targetIdx;
        });
      });
      setIsCancelling(false);
      setCancelSuccessName(targetIntent.animalName);
      setCancelBannerMessage(
        t(
          `Donația nefinalizată pentru ${cancelTarget.animalName} a fost anulată.`,
          `The unfinished donation for ${cancelTarget.animalName} has been cancelled.`
        )
      );
    }
  };

  const handleCloseCancelModal = () => {
    if (isCancelling) return;
    setCancelTarget(null);
    setCancelSuccessName(null);
  };

  const handleScroll = (direction: 'left' | 'right') => {
    if (carouselRef.current) {
      const scrollAmount = 280;
      carouselRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  const handleGoToMyRequestsPage = () => {
    navigate('/cereri-adoptie', {
      state: { from: 'panoul-meu' },
    });
  };

  const handleGoToDistanceAdoptionsPage = () => {
    navigate('/adoptii-distanta', {
      state: { initialTab: 'animals', from: 'panoul-meu' },
    });
  };

  const handleCardClick = (animalId: number, animalDataForModal: any) => {
    if (window.innerWidth <= 768) {
      navigate(`/animal/${animalId}`, {
        state: { animal: animalDataForModal, from: 'panoul-meu' },
      });
    } else {
      setSelectedAnimal(animalDataForModal);
    }
  };

  const handleGoToCardPage = () => {
    navigate('/adoptii-distanta', {
      state: {
        initialTab: 'cards',
        from: 'panoul-meu',
      },
    });
  };

  const handleGoToCatalog = (adoptionType?: 'fizica' | 'distanta') => {
    navigate('/catalog', {
      state: {
        ...(adoptionType ? { adoptionType } : {}),
        from: 'panoul-meu',
      },
    });
  };

  const handleOpenRequestDetails = (reqItem: FeatureAdoptionRequestItem) => {
    navigate(`/detalii-cerere/${encodeURIComponent(String(reqItem.id))}`, {
      state: {
        request: reqItem,
        from: 'panoul-meu',
      },
    });
  };

  const handleOpenAllDonationsDetails = () => {
    navigate('/adoptii-distanta', {
      state: {
        initialTab: 'animals',
        donations: existingDonations,
        from: 'panoul-meu',
      },
    });
  };

  const formatUnfinishedCount = (count: number) =>
    count === 1
      ? t('1 nefinalizată', '1 unfinished')
      : t(`${count} nefinalizate`, `${count} unfinished`);

  const physicalEmptyText =
    en ? 'No active request' : 'Nicio cerere activă';
  const distanceEmptyText =
    en ? 'No active donation' : 'Nicio donație activă';

  const physicalSubtitleText =
    en ? 'View requests →' : 'Vezi cererile →';

  const distanceSubtitleText =
    en ? 'View donations →' : 'Vezi donațiile →';

  return (
    <>
      <div className="panoul-meu-page">
        <main className="panoul-meu-container">
          <section className="dashboard-hero-card">
            <span className="dashboard-eyebrow">{p.eyebrow}</span>
            <h1 className="dashboard-welcome">
              {p.welcomeBack}, {firstName}!
            </h1>

            <div className="dashboard-stats-grid">
              <div
                role="button"
                tabIndex={0}
                onClick={handleGoToMyRequestsPage}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleGoToMyRequestsPage();
                  }
                }}
                className="dashboard-stat-box"
                style={{ cursor: 'pointer' }}
              >
                <span className="stat-eyebrow">
                  {t('CERERI ADOPȚIE FIZICĂ', 'PHYSICAL ADOPTION REQUESTS')}
                </span>
                <span className="stat-number">
                  {physicalCount === 0
                    ? '0'
                    : hasExistingRequests
                      ? `${physicalCount}`
                      : formatUnfinishedCount(physicalCount)}
                </span>
                <span className="stat-subtext">{physicalSubtitleText}</span>
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={handleGoToDistanceAdoptionsPage}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleGoToDistanceAdoptionsPage();
                  }
                }}
                className="dashboard-stat-box"
                style={{ cursor: 'pointer' }}
              >
                <span className="stat-eyebrow">
                  {t('ADOPȚII LA DISTANȚĂ', 'REMOTE ADOPTIONS')}
                </span>
                <span className="stat-number">
                  {distanceCount === 0
                    ? '0'
                    : hasExistingDonations
                      ? `${distanceCount}`
                      : formatUnfinishedCount(distanceCount)}
                </span>
                <span className="stat-subtext">{distanceSubtitleText}</span>
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => handleGoToCardPage()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleGoToCardPage();
                  }
                }}
                className="dashboard-stat-box"
                style={{ cursor: 'pointer' }}
              >
                <span className="stat-eyebrow">
                  {t('METODE DE PLATĂ', 'PAYMENT METHODS')}
                </span>
                <span className="stat-number">
                  {savedCardsCount === 0
                    ? t('Niciun card', 'No card')
                    : savedCardsCount === 1
                      ? t('1 card salvat', '1 saved card')
                      : t(`${savedCardsCount} carduri salvate`, `${savedCardsCount} saved cards`)}
                </span>
                <span className="stat-action-link">
                  {savedCardsCount === 0
                    ? t('Adaugă un card bancar →', 'Add a bank card →')
                    : t('Gestionează cardurile →', 'Manage cards →')}
                </span>
              </div>

              <Link to="/profilul-meu" className="dashboard-stat-box">
                <div className="stat-top-row">
                  <span className="stat-eyebrow">
                    {t('PROFIL COMPLETAT', 'PROFILE COMPLETION')}
                  </span>
                  <span className="stat-percent">{profileCompletion}%</span>
                </div>
                <div className="profile-progress-track">
                  <div
                    className="profile-progress-fill"
                    style={{ width: `${Math.min(100, Math.max(0, profileCompletion))}%` }}
                  />
                </div>
              </Link>
            </div>
          </section>

          <section ref={requestsSectionRef} className="my-requests-section">
            <div className="summary-tabs-row">
              <button
                type="button"
                onClick={() => setActiveTab('physical')}
                className={`summary-tab-btn ${activeTab === 'physical' ? 'is-active' : ''}`}
              >
                <span>{t('Adopție fizică', 'Physical adoption')}</span>
                <span className="summary-tab-count">{physicalCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('distance')}
                className={`summary-tab-btn ${activeTab === 'distance' ? 'is-active' : ''}`}
              >
                <span>
                  {t('Adopție la distanță & Donații', 'Remote adoption & Donations')}
                </span>
                <span className="summary-tab-count">{distanceCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('adopted')}
                className={`summary-tab-btn ${activeTab === 'adopted' ? 'is-active' : ''}`}
              >
                <span>{t('Animale adoptate', 'Adopted animals')}</span>
                <span className="summary-tab-count">{adoptedRequests.length}</span>
              </button>
            </div>

            {cancelBannerMessage && (
              <div
                role="status"
                style={{
                  marginBottom: '14px',
                  padding: '12px 16px',
                  borderRadius: '14px',
                  background: '#faeedc',
                  border: '1px solid #e6cda8',
                  color: '#7a4b16',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <span>{cancelBannerMessage}</span>
                <button
                  type="button"
                  onClick={() => setCancelBannerMessage('')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'inherit',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t('Închide', 'Close')}
                </button>
              </div>
            )}

            {activeTab === 'adopted' ? (
              adoptedRequests.length > 0 ? (
                <div className="requests-list-stack">
                  {adoptedRequests.map((reqItem) => (
                    <RequestCard
                      key={reqItem.id}
                      request={reqItem}
                      onOpenDetails={handleOpenRequestDetails}
                      onContactShelter={(item) =>
                        setContactTarget({
                          shelterName: item.shelterName,
                          animalName: item.animalName,
                        })
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="request-tracker-card request-empty-state">
                  <h3 className="request-animal-name">
                    {t('Nu ai încă animale adoptate.', 'You have no adopted animals yet.')}
                  </h3>
                  <p className="request-shelter-name">
                    {t(
                      'După ce o cerere de adopție este aprobată și finalizată de adăpost, animalul adoptat va apărea aici.',
                      'Once an adoption request is approved and completed by the shelter, your adopted pet will appear here.'
                    )}
                  </p>
                  <div className="request-empty-actions">
                    <button
                      type="button"
                      onClick={() => handleGoToCatalog('fizica')}
                      className="request-cta-btn"
                    >
                      {t('Explorează animalele din catalog', 'Explore animals in catalog')}
                    </button>
                  </div>
                </div>
              )
            ) : activeTab === 'physical' ? (
              hasExistingRequests || visitIntents.length > 0 ? (
                <div className="requests-list-stack">
                  {existingRequests.map((reqItem) => (
                    <RequestCard
                      key={reqItem.id}
                      request={reqItem}
                      onOpenDetails={handleOpenRequestDetails}
                      onContactShelter={(item) =>
                        setContactTarget({
                          shelterName: item.shelterName,
                          animalName: item.animalName,
                        })
                      }
                      onRequestCancel={(item) => {
                        setCancelSuccessName(null);
                        setCancelTarget({
                          id: String(item.id),
                          animalName: item.animalName,
                          kind: 'request',
                        });
                      }}
                    />
                  ))}

                  {visitIntents.map((intentItem, index) => {
                    const matchedAnimal =
                      findAnimalInList(animals, intentItem) ||
                      findAnimalInList(animalsMock as any[], intentItem);

                    const itemAnimalId = intentItem.animalId ?? matchedAnimal?.id ?? `animal-${index}`;
                    const itemAnimalName =
                      intentItem.animalName || matchedAnimal?.name || t('Animăluț', 'Pet');
                    const itemShelterName =
                      intentItem.shelterName ||
                      matchedAnimal?.shelter ||
                      matchedAnimal?.location ||
                      'Adăpostul Lăbuțe din Copou';
                    const itemAnimalImage = resolveAnimalPhoto(intentItem, matchedAnimal);
                    const itemAnimalMeta = [
                      matchedAnimal?.species,
                      matchedAnimal?.age,
                      matchedAnimal?.size
                        ? `${t('Talie', 'Size')} ${String(matchedAnimal.size).toLowerCase()}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <div
                        key={(intentItem as any).id || `${String(itemAnimalId)}-${index}`}
                        className="request-tracker-card"
                      >
                        <div className="request-card-header-row">
                          <div className="request-animal-info">
                            <img
                              src={itemAnimalImage || dogIcon}
                              alt={itemAnimalName}
                              className="request-avatar"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = dogIcon;
                              }}
                            />
                            <div>
                              <h3 className="request-animal-name">
                                {t(
                                  `Continuă programarea vizitei pentru ${itemAnimalName}`,
                                  `Continue visit scheduling for ${itemAnimalName}`
                                )}
                              </h3>
                              <p className="request-shelter-name">
                                {itemShelterName}
                                {itemAnimalMeta ? ` · ${itemAnimalMeta}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="request-card-actions">
                            <button
                              type="button"
                              onClick={() => {
                                setCancelSuccessName(null);
                                setCancelTarget({
                                  id: `intent-${index}`,
                                  animalName: itemAnimalName,
                                  kind: 'visit_intent',
                                  intentItem,
                                  intentIndex: index,
                                });
                              }}
                              className="cancel-action-btn"
                            >
                              {t('Anulează', 'Cancel')}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/formular-adoptie/${encodeURIComponent(String(itemAnimalId))}`, {
                                  state: {
                                    animal: matchedAnimal || {
                                      id: itemAnimalId,
                                      name: itemAnimalName,
                                      shelter: itemShelterName,
                                      imageUrl: itemAnimalImage,
                                    },
                                  },
                                })
                              }
                              className="request-cta-btn"
                            >
                              {t(
                                'Completează formularul de pre-adopție →',
                                'Complete pre-adoption form →'
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="request-stepper">
                          <div className="step-item">
                            <span className="step-dot is-green">✓</span>
                            <span className="step-label is-active">
                              {t('Trimite cerere', 'Submit request')}
                            </span>
                          </div>
                          <div className="step-connector" />
                          <div className="step-item">
                            <span className="step-dot">2</span>
                            <span className="step-label">
                              {t('În analiză', 'In review')}
                            </span>
                          </div>
                          <div className="step-connector" />
                          <div className="step-item">
                            <span className="step-dot">3</span>
                            <span className="step-label">
                              {t('Vizitează', 'Visit')}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="request-tracker-card request-empty-state">
                  <h3 className="request-animal-name">
                    {physicalEmptyText}.
                  </h3>
                  <p className="request-shelter-name">
                    {t(
                      'Când ești pregătit să iei un prieten acasă, poți programa rapid o vizită direct din catalogul de animale.',
                      'When you are ready to bring a pet home, you can schedule a visit directly from the animal catalog.'
                    )}
                  </p>
                  <div className="request-empty-actions">
                    <button
                      type="button"
                      onClick={() => handleGoToCatalog('fizica')}
                      className="request-cta-btn"
                    >
                      {t('Explorează animalele din catalog', 'Explore animals in catalog')}
                    </button>
                  </div>
                </div>
              )
            ) : hasExistingDonations ? (
              <div className="donations-summary-card">
                <div className="donations-summary-top">
                  <div>
                    <h3 className="donations-summary-title">
                      {t(
                        'Rezumat donații & adopții la distanță',
                        'Donations & remote adoption summary'
                      )}
                    </h3>
                  </div>

                  {hasActiveRecurring && (
                    <span className="recurring-active-pill">
                      {t('Susținere recurentă activă', 'Active recurring support')}
                    </span>
                  )}
                </div>

                <div className="donations-kpis-grid">
                  <div className="donation-kpi-box">
                    <span className="kpi-eyebrow">
                      {t('DONAȚIE LUNARĂ ACTIVĂ', 'ACTIVE MONTHLY DONATION')}
                    </span>
                    <span className="kpi-value">
                      {monthlyActiveAmount} <span>{t('RON/lună', 'RON/mo')}</span>
                    </span>
                  </div>

                  <div className="donation-kpi-box">
                    <span className="kpi-eyebrow">
                      {t('URMĂTOAREA DEBITARE', 'NEXT CHARGE')}
                    </span>
                    <span className="kpi-value">{nextDebitDate}</span>
                  </div>

                  <div className="donation-kpi-box">
                    <span className="kpi-eyebrow">
                      {t('TOTAL DONAT', 'TOTAL DONATED')}
                    </span>
                    <span className="kpi-value is-green">
                      {totalDonatedAmount} <span>RON</span>
                    </span>
                  </div>

                  <div className="donation-kpi-box">
                    <span className="kpi-eyebrow">
                      {t('CARD ACTIV', 'ACTIVE CARD')}
                    </span>
                    <span className="kpi-value">{activeCardLabel}</span>
                  </div>
                </div>

                <div className="donations-animals-list">
                  {activeDonations.map((donation) => {
                    const currency = donation.currency || 'RON';
                    const isMonthly = donation.frequency === 'monthly';
                    const isActive = donation.status === 'active';
                    const matchedAnimal =
                      findAnimalInList(animals, donation as any) ||
                      findAnimalInList(animalsMock as any[], donation as any);
                    const avatarSrc = resolveAnimalPhoto(donation as any, matchedAnimal);

                    return (
                      <div key={donation.id} className="donation-animal-row">
                        <div className="donation-row-left">
                          <img
                            src={avatarSrc || dogIcon}
                            alt={donation.animalName}
                            className="donation-row-avatar"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = dogIcon;
                            }}
                          />
                          <div>
                            <div className="donation-row-title-line">
                              <strong className="donation-row-animal-name">
                                {donation.animalName}
                              </strong>
                              <span className="donation-row-shelter">
                                · {donation.shelterName}
                              </span>
                            </div>
                            <p className="donation-row-meta">
                              {isMonthly
                                ? `${t('Recurent', 'Recurring')} ${donation.amount} ${currency}/${t('lună', 'mo')}`
                                : `${t('Donație unică', 'One-time donation')} ${donation.amount} ${currency}`}
                              {isMonthly && isActive && donation.nextPaymentDate
                                ? ` · ${t('Următoarea plată', 'Next payment')}: ${donation.nextPaymentDate}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <div className="donation-row-right">
                          <span
                            className={`donation-status-chip ${
                              isActive ? 'is-active' : 'is-completed'
                            }`}
                          >
                            {donation.statusBadge ||
                              (isActive ? t('Activă', 'Active') : t('Finalizată', 'Completed'))}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setCancelSuccessName(null);
                              setCancelTarget({
                                id: donation.id,
                                animalName: donation.animalName,
                                kind: 'donation',
                                donationItem: donation,
                              });
                            }}
                            className="cancel-action-btn cancel-action-btn--compact"
                          >
                            {t('Anulează', 'Cancel')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="donations-summary-actions">
                  <button
                    type="button"
                    onClick={handleOpenAllDonationsDetails}
                    className="donations-primary-btn"
                  >
                    {t(
                      'Vezi detalii donații & animale susținute →',
                      'View donation details & supported animals →'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGoToCardPage()}
                    className="donations-secondary-btn"
                  >
                    {t('Administrează cardurile bancare', 'Manage bank cards')}
                  </button>
                </div>
              </div>
            ) : donationIntents.length > 0 ? (
              <div className="requests-list-stack">
                {donationIntents.map((intentItem, index) => {
                  const matchedAnimal =
                    findAnimalInList(animals, intentItem) ||
                    findAnimalInList(animalsMock as any[], intentItem);

                  const itemAnimalId = intentItem.animalId ?? matchedAnimal?.id ?? `animal-${index}`;
                  const itemAnimalName =
                    intentItem.animalName || matchedAnimal?.name || t('Animăluț', 'Pet');
                  const itemShelterName =
                    intentItem.shelterName ||
                    matchedAnimal?.shelter ||
                    matchedAnimal?.location ||
                    'Adăpostul Lăbuțe din Copou';
                  const itemAnimalImage = resolveAnimalPhoto(intentItem, matchedAnimal);
                  const itemAnimalMeta = [
                    matchedAnimal?.species,
                    matchedAnimal?.gender || matchedAnimal?.sex,
                    matchedAnimal?.age,
                    matchedAnimal?.size
                      ? `${t('Talie', 'Size')} ${String(matchedAnimal.size).toLowerCase()}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <div
                      key={(intentItem as any).id || `${String(itemAnimalId)}-${index}`}
                      className="request-tracker-card"
                    >
                      <div className="request-card-header-row">
                        <div className="request-animal-info">
                          <img
                            src={itemAnimalImage || dogIcon}
                            alt={itemAnimalName}
                            className="request-avatar"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = dogIcon;
                            }}
                          />
                          <div>
                            <h3 className="request-animal-name">
                              {t(
                                `Finalizează donația pentru ${itemAnimalName}`,
                                `Complete donation for ${itemAnimalName}`
                              )}
                            </h3>
                            <p className="request-shelter-name">
                              {itemShelterName}
                              {itemAnimalMeta ? ` · ${itemAnimalMeta}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="request-card-actions">
                          <button
                            type="button"
                            onClick={() => {
                              setCancelSuccessName(null);
                              setCancelTarget({
                                id: `donation-intent-${index}`,
                                animalName: itemAnimalName,
                                kind: 'donation_intent',
                                intentItem,
                                intentIndex: index,
                              });
                            }}
                            className="cancel-action-btn"
                          >
                            {t('Anulează', 'Cancel')}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              navigate('/plata-card', {
                                state: {
                                  animal: matchedAnimal || {
                                    id: itemAnimalId,
                                    name: itemAnimalName,
                                    shelter: itemShelterName,
                                    imageUrl: itemAnimalImage,
                                  },
                                  from: 'panoul-meu',
                                },
                              })
                            }
                            className="request-cta-btn request-cta-btn--accent"
                          >
                            {t(
                              'Continuă spre plată & adaugă cardul →',
                              'Continue to payment & add card →'
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="request-stepper">
                        <div className="step-item">
                          <span className="step-dot is-green">✓</span>
                          <span className="step-label is-active">
                            {t('1. Cont creat', '1. Account created')}
                          </span>
                        </div>
                        <div className="step-connector is-green" />
                        <div className="step-item">
                          <span className="step-dot is-green">2</span>
                          <span className="step-label is-active">
                            {t('2. Sumă & frecvență', '2. Amount & frequency')}
                          </span>
                        </div>
                        <div className="step-connector" />
                        <div className="step-item">
                          <span className="step-dot">3</span>
                          <span className="step-label">
                            {t('3. Date card & plată', '3. Card details & payment')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="request-tracker-card request-empty-state">
                <h3 className="request-animal-name">
                  {distanceEmptyText}.
                </h3>
                <p className="request-shelter-name">
                  {t(
                    'Poți susține oricând un animal senior sau cu nevoi medicale speciale prin o donație unică sau lunară, cu oprire în orice moment.',
                    'You can support a senior animal or one with special medical needs through a one-time or monthly donation, with cancellation anytime.'
                  )}
                </p>
                <div className="request-empty-actions">
                  <button
                    type="button"
                    onClick={() => handleGoToCatalog('distanta')}
                    className="request-cta-btn request-cta-btn--accent"
                  >
                    {t(
                      'Vezi animalele pentru adopție la distanță',
                      'View remote adoption animals'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGoToCardPage()}
                    className="request-secondary-btn"
                  >
                    {t('+ Adaugă un card bancar', '+ Add a bank card')}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="recommendations-section">
            <div className="recommendations-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 className="section-heading">{p.recommendationsTitle(city)}</h2>
              </div>
              <button
                type="button"
                className="request-secondary-btn"
                onClick={() => handleGoToCatalog()}
              >
                {t('Toate →', 'All →')}
              </button>
            </div>

            <div className="recommendations-carousel-wrapper">
              <button
                type="button"
                className="rec-arrow-btn rec-arrow-left"
                aria-label={p.prevRecommendationsAria}
                onClick={() => handleScroll('left')}
              >
                &larr;
              </button>

              <div className="recommendations-track" ref={carouselRef}>
                {loading ? (
                  <p>{t('Se încarcă...', 'Loading...')}</p>
                ) : (
                  animals
                    .filter(
                      (a) =>
                        !submittedAnimalIds.has(String(a.id)) &&
                        !submittedAnimalNames.has(String(a.name || '').trim().toLowerCase())
                    )
                    .map((animal) => {
                      const animalDataForModal = {
                        ...animal,
                        breed: animal.breed || 'Rasă comună',
                        sex: animal.gender || 'Femelă',
                        age: animal.age || '1 an',
                        size: animal.size || 'Medie',
                        temperament: animal.temperament || 'Jucăuș',
                        color: animal.color || 'Portocaliu',
                        location: animal.shelter || 'Centrul Casa lui Azor',
                        locationType: 'Centru',
                        status: animal.status || 'Disponibil',
                        images:
                          animal.images && animal.images.length > 0
                            ? animal.images
                            : [animal.imageUrl && animal.imageUrl.trim() !== '' ? animal.imageUrl : dogIcon],
                        microchipped: animal.microchipped ?? true,
                        petFriendly: animal.petFriendly ?? true,
                        childFriendly: animal.childFriendly ?? false,
                        noAllergies: animal.noAllergies ?? true,
                      };

                      return (
                        <div
                          key={animal.id}
                          className="rec-card-item"
                          onClick={() => handleCardClick(animal.id, animalDataForModal)}
                          style={{ cursor: 'pointer' }}
                        >
                          <AnimalCard
                            animal={
                              {
                                ...animal,
                                imageUrl:
                                  animal.imageUrl && animal.imageUrl.trim() !== ''
                                    ? animal.imageUrl
                                    : dogIcon,
                                image:
                                  animal.imageUrl && animal.imageUrl.trim() !== ''
                                    ? animal.imageUrl
                                    : dogIcon,
                              } as any
                            }
                          />
                        </div>
                      );
                    })
                )}
              </div>
              <button
                type="button"
                className="rec-arrow-btn rec-arrow-right dark"
                aria-label={p.nextRecommendationsAria}
                onClick={() => handleScroll('right')}
              >
                &rarr;
              </button>
            </div>
          </section>
        </main>
      </div>

      {selectedAnimal && (
        <AnimalModal
          animal={selectedAnimal}
          source="panou"
          onClose={() => setSelectedAnimal(null)}
        />
      )}

      <CancelRequestModal
        isOpen={Boolean(cancelTarget)}
        animalName={cancelSuccessName || cancelTarget?.animalName || ''}
        isSuccess={Boolean(cancelSuccessName)}
        isSubmitting={isCancelling}
        onConfirm={handleConfirmCancelRequest}
        onClose={handleCloseCancelModal}
      />

      <ContactShelterModal
        isOpen={Boolean(contactTarget)}
        shelterName={contactTarget?.shelterName || ''}
        animalName={contactTarget?.animalName || ''}
        onClose={() => setContactTarget(null)}
      />

      <Footer />
      <FloatingBtn />
    </>
  );
}