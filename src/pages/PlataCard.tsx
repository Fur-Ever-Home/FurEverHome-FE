import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import FloatingBtn from "../components/floating-btn";
import dogIcon from "../assets/dog-icon.svg";
import { API_BASE_URL } from "../config";
import { useLanguage } from "../useLanguage";
import { useAuthSession } from "../useAuthSession";
import { getPendingIntents, clearDonationIntent } from "../pendingIntent";
import "./PlataCard.css";

type FrequencyType = "monthly" | "once";

interface CheckoutAnimalInfo {
  id: string | number;
  name: string;
  shelter: string;
  detailsLine: string;
  imageUrl: string;
  badgeLabel: string;
  monthlyGoal: number;
  monthlyRaised: number;
  fundingPercent?: number;
}

interface AccountSavedCard {
  id: string;
  brand: "VISA" | "MASTERCARD" | "CARD";
  last4: string;
  holderName: string;
  expiry: string;
  isPrimary?: boolean;
}

const PRESET_AMOUNTS = [30, 50, 100, 200];
const CARDS_STORAGE_KEY = "fureverhome_saved_cards";
const CARDS_LIST_STORAGE_KEY = "fureverhome_saved_cards_list";
const PENDING_INTENTS_STORAGE_KEY = "fureverhome_pending_intents";

const DEFAULT_ANIMAL: CheckoutAnimalInfo = {
  id: "barika",
  name: "Barika",
  shelter: "Fundația Sky",
  detailsLine: "Femelă · 13 ani · Fundația Sky",
  imageUrl: dogIcon,
  badgeLabel: "Cazare permanentă",
  monthlyGoal: 500,
  monthlyRaised: 0,
};

function saveDonationIntent(info: {
  animalId: string | number;
  animalName: string;
  shelterName?: string;
  animalImage?: string;
  amount?: number;
  frequency?: FrequencyType;
}): void {
  try {
    const existing = getPendingIntents();
    const idKey = String(info.animalId ?? "").replace(/^catalog-/, "").trim();
    const nameKey = String(info.animalName ?? "").trim().toLowerCase();

    const filtered = existing.filter((item: any) => {
      if (item?.type !== "donation") return true;
      const itemId = String(item?.animalId ?? "").replace(/^catalog-/, "").trim();
      const itemName = String(item?.animalName ?? "").trim().toLowerCase();
      if (idKey && itemId && idKey === itemId) return false;
      if (nameKey && itemName && nameKey === itemName) return false;
      return true;
    });

    const record = {
      id: `donation-${idKey || nameKey || Date.now()}`,
      type: "donation",
      animalId: info.animalId,
      animalName: info.animalName,
      shelterName: info.shelterName || "Adăpost FurEverHome",
      animalImage: info.animalImage || dogIcon,
      amount: info.amount,
      frequency: info.frequency || "monthly",
      createdAt: new Date().toISOString(),
    };

    const next = [...filtered, record];
    localStorage.setItem(PENDING_INTENTS_STORAGE_KEY, JSON.stringify(next));
    sessionStorage.setItem(PENDING_INTENTS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("storage"));
  } catch {
    // ignoră erorile de storage
  }
}

function readAccountSavedCards(): AccountSavedCard[] {
  const result: AccountSavedCard[] = [];
  const seen = new Set<string>();

  try {
    const rawPrimary = localStorage.getItem(CARDS_STORAGE_KEY);
    if (rawPrimary) {
      const parsed = JSON.parse(rawPrimary);
      if (Array.isArray(parsed)) {
        for (const c of parsed) {
          if (!c || !c.last4) continue;
          const last4 = String(c.last4).slice(-4);
          const brandUpper = String(c.brand || "CARD").toUpperCase();
          const brand: "VISA" | "MASTERCARD" | "CARD" =
            brandUpper === "VISA"
              ? "VISA"
              : brandUpper === "MASTERCARD"
                ? "MASTERCARD"
                : "CARD";
          const key = `${brand}-${last4}`;
          if (seen.has(key)) continue;
          seen.add(key);
          result.push({
            id: String(c.id || `card-${last4}`),
            brand,
            last4,
            holderName: String(c.holderName || c.holder || "TITULAR CARD").toUpperCase(),
            expiry: String(c.expiry || "09/29"),
            isPrimary: Boolean(c.isPrimary ?? c.isDefault),
          });
        }
      }
    }

    const rawLegacy =
      localStorage.getItem(CARDS_LIST_STORAGE_KEY) ||
      sessionStorage.getItem(CARDS_LIST_STORAGE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy);
      if (Array.isArray(parsed)) {
        for (const c of parsed) {
          if (!c || !c.last4) continue;
          const last4 = String(c.last4).slice(-4);
          const brandUpper = String(c.brand || "CARD").toUpperCase();
          const brand: "VISA" | "MASTERCARD" | "CARD" =
            brandUpper === "VISA"
              ? "VISA"
              : brandUpper === "MASTERCARD"
                ? "MASTERCARD"
                : "CARD";
          const key = `${brand}-${last4}`;
          if (seen.has(key)) continue;
          seen.add(key);
          result.push({
            id: String(c.id || `card-${last4}`),
            brand,
            last4,
            holderName: String(c.holderName || c.holder || "TITULAR CARD").toUpperCase(),
            expiry: String(c.expiry || "09/29"),
            isPrimary: Boolean(c.isPrimary ?? c.isDefault),
          });
        }
      }
    }
  } catch {
    // ignoră erorile de storage
  }

  return result;
}

function calculateDonationBreakdown(totalAmount: number) {
  const safeTotal =
    Number.isFinite(totalAmount) && totalAmount > 0 ? totalAmount : 0;
  const netopiaFee =
    safeTotal > 0 ? Math.round((safeTotal * 0.0119 + 0.3) * 100) / 100 : 0;
  const platformFee =
    safeTotal > 0 ? Math.round(safeTotal * 0.03 * 100) / 100 : 0;
  const shelterAmount =
    safeTotal > 0
      ? Math.max(
          0,
          Math.round((safeTotal - netopiaFee - platformFee) * 100) / 100
        )
      : 0;
  const shelterPct =
    safeTotal > 0 ? ((shelterAmount / safeTotal) * 100).toFixed(1) : "95.2";

  return {
    total: safeTotal,
    netopiaFee,
    platformFee,
    shelterAmount,
    shelterPct,
  };
}

function extractGoalMetrics(source: Record<string, any> | null | undefined): {
  monthlyGoal: number;
  monthlyRaised: number;
  fundingPercent?: number;
} {
  if (!source) {
    return { monthlyGoal: 0, monthlyRaised: 0 };
  }

  const rawGoal = Number(
    source.monthlyDonationTarget ??
      source.necesar_donatii_lunar ??
      source.necesarDonatiiLunar ??
      source.monthlyGoal ??
      source.necesarLunar ??
      source.necesar_lunar ??
      source.monthlyNeed ??
      source.targetAmount ??
      source.fundingGoal ??
      0
  );
  const rawRaised = Number(
    source.monthlyRaised ??
      source.sumaStransa ??
      source.suma_stransa ??
      source.currentAmount ??
      source.raisedAmount ??
      0
  );
  const rawPctSource =
    source.procent_sustinere_lunara ??
    source.procentSustinereLunara ??
    source.fundingPercent ??
    source.procentFinantare;

  const rawPct =
    rawPctSource !== undefined && rawPctSource !== null
      ? Number(rawPctSource)
      : undefined;

  const monthlyGoal = Number.isFinite(rawGoal) && rawGoal > 0 ? rawGoal : 0;
  const monthlyRaised =
    Number.isFinite(rawRaised) && rawRaised > 0
      ? rawRaised
      : monthlyGoal > 0 && rawPct !== undefined && Number.isFinite(rawPct)
        ? Math.round((monthlyGoal * rawPct) / 100)
        : 0;

  return {
    monthlyGoal,
    monthlyRaised,
    fundingPercent:
      rawPct !== undefined && Number.isFinite(rawPct) ? rawPct : undefined,
  };
}

function getImpactQuoteWithoutEmoji(
  amount: number,
  frequency: FrequencyType
): string {
  const safeAmount =
    Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 30;
  const modeSuffix =
    frequency === "monthly"
      ? " Sprijinul tău lunar menține continuitatea îngrijirii."
      : " Contribuția ta unică ajunge direct la nevoile imediate ale animalului.";

  if (safeAmount < 50) {
    return `${safeAmount} RON asigură hrană de calitate și vitamine timp de câteva zile.${modeSuffix}`;
  }
  if (safeAmount < 100) {
    return `${safeAmount} RON acoperă porții zilnice de hrană și suplimente nutritive pentru o săptămână.${modeSuffix}`;
  }
  if (safeAmount < 200) {
    return `${safeAmount} RON susține controale veterinare de rutină, deparazitare și hrană specializată.${modeSuffix}`;
  }
  return `${safeAmount} RON oferă un sprijin amplu pentru îngrijire medicală, tratamente și hrană de calitate.${modeSuffix}`;
}

function formatNextDebitDate(): string {
  const nextDate = new Date();
  nextDate.setMonth(nextDate.getMonth() + 1);

  return nextDate.toLocaleDateString("ro-RO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatCardNumberInput(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, "").slice(0, 16);
  const groups = digitsOnly.match(/.{1,4}/g);
  return groups ? groups.join(" ") : "";
}

function formatExpiryInput(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, "").slice(0, 4);
  if (digitsOnly.length <= 2) {
    return digitsOnly;
  }
  return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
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

function detectCardBrand(cardNumber: string): "VISA" | "MASTERCARD" | "CARD" {
  const digits = cardNumber.replace(/\s+/g, "");
  if (digits.startsWith("4")) return "VISA";
  if (
    /^5[1-5]/.test(digits) ||
    /^2(?:2[2-9]|[3-6]\d|7[01])/.test(digits)
  ) {
    return "MASTERCARD";
  }
  return "CARD";
}

export default function PlataCard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useLanguage();
  const en = lang === "en";
  const { user } = useAuthSession();

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  const initialAnimalInfo = useMemo<CheckoutAnimalInfo>(() => {
    const stateObj = (location.state as any) || {};
    const stateAnimal = stateObj.animal;
    const pendingList = getPendingIntents();
    const latestDonationIntent = [...pendingList]
      .reverse()
      .find((item) => item.type === "donation") as any;

    const source =
      stateAnimal ||
      (stateObj.animalId || stateObj.animalName
        ? {
            id: stateObj.animalId,
            name: stateObj.animalName,
            shelter: stateObj.shelterName,
            imageUrl: stateObj.animalImage,
          }
        : null) ||
      latestDonationIntent;

    if (!source) {
      return DEFAULT_ANIMAL;
    }

    const resolvedName =
      source.name || source.animalName || DEFAULT_ANIMAL.name;
    const resolvedShelter =
      source.shelter ||
      source.shelterName ||
      source.location ||
      DEFAULT_ANIMAL.shelter;

    const metaParts = [
      source.gender || source.sex,
      source.age,
      resolvedShelter,
    ]
      .map((part: any) => (typeof part === "string" ? part.trim() : ""))
      .filter(Boolean);

    const resolvedImage =
      (Array.isArray(source.images) &&
        source.images.find(
          (img: any) => typeof img === "string" && img.trim() !== ""
        )) ||
      (typeof source.imageUrl === "string" && source.imageUrl.trim() !== ""
        ? source.imageUrl.trim()
        : typeof source.animalImage === "string" &&
            source.animalImage.trim() !== ""
          ? source.animalImage.trim()
          : dogIcon);

    const metrics = extractGoalMetrics(source);

    return {
      id: source.id ?? source.animalId ?? DEFAULT_ANIMAL.id,
      name: resolvedName,
      shelter: resolvedShelter,
      detailsLine:
        metaParts.length > 0
          ? metaParts.join(" · ")
          : DEFAULT_ANIMAL.detailsLine,
      imageUrl: resolvedImage,
      badgeLabel:
        source.needType || source.badgeLabel || DEFAULT_ANIMAL.badgeLabel,
      monthlyGoal: metrics.monthlyGoal > 0 ? metrics.monthlyGoal : 500,
      monthlyRaised: metrics.monthlyRaised,
      fundingPercent: metrics.fundingPercent,
    };
  }, [location.state]);

  const [dbAnimal, setDbAnimal] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const numericId = String(initialAnimalInfo.id ?? "").trim();

    if (/^\d+$/.test(numericId)) {
      fetch(`${API_BASE_URL}/api/animals/${encodeURIComponent(numericId)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!controller.signal.aborted && data && typeof data === "object") {
            setDbAnimal(data);
          }
        })
        .catch(() => {});
    } else if (initialAnimalInfo.name) {
      fetch(`${API_BASE_URL}/api/animals?adoptionType=la_distanta`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : []))
        .then((list) => {
          if (controller.signal.aborted || !Array.isArray(list)) return;
          const targetName = initialAnimalInfo.name.trim().toLowerCase();
          const found = list.find(
            (a: any) =>
              String(a?.name ?? "")
                .trim()
                .toLowerCase() === targetName
          );
          if (found) setDbAnimal(found);
        })
        .catch(() => {});
    }

    return () => controller.abort();
  }, [initialAnimalInfo.id, initialAnimalInfo.name]);

  const animalInfo = useMemo<CheckoutAnimalInfo>(() => {
    if (!dbAnimal) return initialAnimalInfo;

    const dbMetrics = extractGoalMetrics(dbAnimal);
    const resolvedShelter =
      dbAnimal.shelter || dbAnimal.location || initialAnimalInfo.shelter;
    const metaParts = [
      dbAnimal.gender || dbAnimal.sex,
      dbAnimal.age,
      resolvedShelter,
    ]
      .map((part: any) => (typeof part === "string" ? part.trim() : ""))
      .filter(Boolean);

    const resolvedImage =
      (Array.isArray(dbAnimal.images) &&
        dbAnimal.images.find(
          (img: any) => typeof img === "string" && img.trim() !== ""
        )) ||
      (typeof dbAnimal.imageUrl === "string" && dbAnimal.imageUrl.trim() !== ""
        ? dbAnimal.imageUrl.trim()
        : initialAnimalInfo.imageUrl);

    const resolvedGoal =
      dbMetrics.monthlyGoal > 0
        ? dbMetrics.monthlyGoal
        : initialAnimalInfo.monthlyGoal > 0
          ? initialAnimalInfo.monthlyGoal
          : 500;

    const resolvedRaised =
      dbMetrics.monthlyGoal > 0 || dbMetrics.monthlyRaised > 0
        ? dbMetrics.monthlyRaised
        : dbMetrics.fundingPercent !== undefined
          ? Math.round((resolvedGoal * dbMetrics.fundingPercent) / 100)
          : initialAnimalInfo.monthlyRaised;

    return {
      id: dbAnimal.id ?? initialAnimalInfo.id,
      name: dbAnimal.name || initialAnimalInfo.name,
      shelter: resolvedShelter,
      detailsLine:
        metaParts.length > 0
          ? metaParts.join(" · ")
          : initialAnimalInfo.detailsLine,
      imageUrl: resolvedImage,
      badgeLabel:
        dbAnimal.needType ||
        dbAnimal.badgeLabel ||
        initialAnimalInfo.badgeLabel,
      monthlyGoal: resolvedGoal,
      monthlyRaised: resolvedRaised,
      fundingPercent:
        dbMetrics.fundingPercent ?? initialAnimalInfo.fundingPercent,
    };
  }, [dbAnimal, initialAnimalInfo]);

  const [savedAccountCards, setSavedAccountCards] = useState<AccountSavedCard[]>(
    () => readAccountSavedCards()
  );
  const [selectedAccountCardId, setSelectedAccountCardId] = useState<string>("");
  const [isCardPickerOpen, setIsCardPickerOpen] = useState<boolean>(false);

  useEffect(() => {
    const syncCards = () => setSavedAccountCards(readAccountSavedCards());
    window.addEventListener("focus", syncCards);
    window.addEventListener("storage", syncCards);
    return () => {
      window.removeEventListener("focus", syncCards);
      window.removeEventListener("storage", syncCards);
    };
  }, []);

  const [frequency, setFrequency] = useState<FrequencyType>("monthly");
  const [selectedPreset, setSelectedPreset] = useState<number | null>(50);
  const [customAmountInput, setCustomAmountInput] = useState<string>("");

  const [cardNumber, setCardNumber] = useState<string>("");
  const [cardHolder, setCardHolder] = useState<string>("");
  const [expiryDate, setExpiryDate] = useState<string>("");
  const [cvv, setCvv] = useState<string>("");
  const [saveCard, setSaveCard] = useState<boolean>(true);
  const [formError, setFormError] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const parsedCustomAmount = parseFloat(customAmountInput.replace(",", "."));
  const activeAmount =
    customAmountInput.trim() !== "" &&
    Number.isFinite(parsedCustomAmount) &&
    parsedCustomAmount > 0
      ? Math.round(parsedCustomAmount * 100) / 100
      : selectedPreset ?? 50;

  useEffect(() => {
    if (!user) return;
    saveDonationIntent({
      animalId: animalInfo.id,
      animalName: animalInfo.name,
      shelterName: animalInfo.shelter,
      animalImage: animalInfo.imageUrl,
      amount: activeAmount,
      frequency,
    });
  }, [user, animalInfo.id, animalInfo.name, animalInfo.shelter, animalInfo.imageUrl, activeAmount, frequency]);

  if (!user) {
    return null;
  }

  const breakdown = calculateDonationBreakdown(activeAmount);
  const impactMessage = getImpactQuoteWithoutEmoji(activeAmount, frequency);
  const nextDebitFormatted = formatNextDebitDate();

  const selectedAccountCard = savedAccountCards.find(
    (c) => c.id === selectedAccountCardId
  );
  const cardBrand = selectedAccountCard
    ? selectedAccountCard.brand
    : detectCardBrand(cardNumber);

  const displayGoal = animalInfo.monthlyGoal > 0 ? animalInfo.monthlyGoal : 500;
  const effectiveRaised = animalInfo.monthlyRaised + activeAmount;
  const goalPercentage = Math.min(
    100,
    Math.max(0, Math.round((effectiveRaised / displayGoal) * 100))
  );
  const monthlyCommitmentDelta = frequency === "monthly" ? activeAmount : 0;

  const handleApplySavedCard = (card: AccountSavedCard) => {
    const prefix =
      card.brand === "VISA" ? "4532" : card.brand === "MASTERCARD" ? "5412" : "4000";
    setSelectedAccountCardId(card.id);
    setCardNumber(`${prefix} •••• •••• ${card.last4}`);
    setCardHolder(card.holderName);
    setExpiryDate(card.expiry);
    setCvv("");
    setSaveCard(false);
    setIsCardPickerOpen(false);
    setFormError("");
  };

  const handleSelectPreset = (amount: number) => {
    setSelectedPreset(amount);
    setCustomAmountInput("");
    setFormError("");
  };

  const handleCustomAmountChange = (value: string) => {
    const cleaned = value.replace(/[^0-9.,]/g, "");
    setCustomAmountInput(cleaned);
    setFormError("");

    const numeric = parseFloat(cleaned.replace(",", "."));
    if (cleaned.trim() === "") {
      if (selectedPreset === null) {
        setSelectedPreset(50);
      }
    } else if (
      Number.isInteger(numeric) &&
      PRESET_AMOUNTS.includes(numeric)
    ) {
      setSelectedPreset(numeric);
    } else {
      setSelectedPreset(null);
    }
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const digitsOnly = cardNumber.replace(/\D/g, "");

    if (!selectedAccountCard && digitsOnly.length < 13) {
      setFormError("Introdu un număr de card valid (minimum 13 cifre) sau selectează un card din cont.");
      return;
    }
    if (cardHolder.trim().length < 3) {
      setFormError("Introdu numele titularului exact cum apare pe card.");
      return;
    }
    if (!isValidFutureExpiry(expiryDate)) {
      setFormError("Introdu o dată de expirare validă din prezent sau viitor (LL/AA).");
      return;
    }
    if (cvv.trim().length < 3) {
      setFormError("Introdu codul CVV / CVC (3-4 cifre) pentru confirmare.");
      return;
    }

    setFormError("");
    setIsSubmitting(true);

    clearDonationIntent({
      animalId: animalInfo.id,
      animalName: animalInfo.name,
    });

    const last4 = selectedAccountCard
      ? selectedAccountCard.last4
      : digitsOnly.slice(-4);
    const receiptNumber = `FH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    setTimeout(() => {
      setIsSubmitting(false);
      navigate("/confirmare-donatie", {
        state: {
          animalId: animalInfo.id,
          animalName: animalInfo.name,
          shelterName: animalInfo.shelter,
          animalImage: animalInfo.imageUrl,
          amount: activeAmount,
          shelterAmount: breakdown.shelterAmount,
          platformFee: breakdown.platformFee,
          netopiaFee: breakdown.netopiaFee,
          monthlyGoal: displayGoal,
          monthlyRaised: effectiveRaised,
          frequency,
          cardBrand,
          last4,
          saveCard: selectedAccountCard ? false : saveCard,
          receiptNumber,
        },
      });
    }, 350);
  };

  const visualCardDigits = cardNumber.trim() || "•••• •••• •••• ••••";
  const visualCardHolder = cardHolder.trim().toUpperCase() || "TITULAR CARD";
  const visualCardExpiry = expiryDate.trim() || "LL/AA";

  return (
    <div className="plata-card-page">
      <main className="plata-card-container">
        <header className="plata-card-header">
          <span className="plata-card-eyebrow">CHECKOUT SECURIZAT DONAȚIE</span>
          <h1 className="plata-card-title">
            Finalizează donația pentru {animalInfo.name}
          </h1>
        </header>

        <form className="plata-card-grid" onSubmit={handleConfirmPayment} noValidate>
          <div className="plata-card-left">
            <section className="checkout-card-box">
              <h2 className="checkout-step-heading">1. Alege frecvența donației</h2>

              <div className="frequency-options-grid">
                <button
                  type="button"
                  onClick={() => setFrequency("monthly")}
                  className={`frequency-option-card ${
                    frequency === "monthly" ? "is-selected" : ""
                  }`}
                >
                  <div className="frequency-option-top">
                    <span className="frequency-option-title">Lunar (recurent)</span>
                    <span className="frequency-badge-recommended">Recomandat</span>
                  </div>
                  <p className="frequency-option-desc">
                    Sprijin constant pentru tratament. Poți modifica suma sau opri oricând din Panoul meu.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setFrequency("once")}
                  className={`frequency-option-card ${
                    frequency === "once" ? "is-selected" : ""
                  }`}
                >
                  <div className="frequency-option-top">
                    <span className="frequency-option-title">O singură dată</span>
                    <span className="frequency-badge-once">Plată unică</span>
                  </div>
                  <p className="frequency-option-desc">
                    O contribuție punctuală pentru hrana și îngrijirea lui {animalInfo.name}.
                  </p>
                </button>
              </div>
            </section>

            <section className="checkout-card-box">
              <h2 className="checkout-step-heading">2. Alege suma</h2>

              <div className="preset-amounts-grid">
                {PRESET_AMOUNTS.map((amount) => {
                  const isActive =
                    customAmountInput.trim() === "" && selectedPreset === amount;
                  return (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => handleSelectPreset(amount)}
                      className={`preset-amount-btn ${isActive ? "is-active" : ""}`}
                    >
                      {amount} RON
                    </button>
                  );
                })}
              </div>

              <div className="custom-amount-row">
                <label htmlFor="custom-donation-amount" className="custom-amount-label">
                  Sau introdu altă sumă:
                </label>

                <div className="custom-amount-input-wrap">
                  <input
                    id="custom-donation-amount"
                    type="text"
                    inputMode="decimal"
                    placeholder="ex: 75"
                    value={customAmountInput}
                    onChange={(e) => handleCustomAmountChange(e.target.value)}
                    className="custom-amount-input"
                  />
                  <span className="custom-amount-currency">RON</span>
                </div>
              </div>

              <div className="impact-quote-banner" role="status" aria-live="polite">
                <span className="impact-quote-dot" aria-hidden="true" />
                <p className="impact-quote-text">{impactMessage}</p>
              </div>
            </section>

            <section className="checkout-card-box">
              <div className="card-section-header">
                <div>
                  <h2 className="checkout-step-heading">
                    Introduceți datele cardului bancar
                  </h2>
                  <p className="card-section-subtitle">
                    Toate câmpurile sunt validate automat. Suportă carduri Visa și Mastercard.
                  </p>
                </div>

                <button
                  type="button"
                  className="fill-demo-btn"
                  onClick={() => {
                    const latestCards = readAccountSavedCards();
                    setSavedAccountCards(latestCards);
                    if (latestCards.length === 0) {
                      navigate("/adoptii-distanta", {
                        state: { initialTab: "cards", from: "plata-card" },
                      });
                      return;
                    }
                    if (latestCards.length === 1) {
                      handleApplySavedCard(latestCards[0]);
                    } else {
                      setIsCardPickerOpen((prev) => !prev);
                    }
                  }}
                >
                  💳{" "}
                  {selectedAccountCard
                    ? `Card selectat (•••• ${selectedAccountCard.last4})`
                    : savedAccountCards.length > 0
                      ? "Selectează cardul din cont"
                      : "Selectează / Adaugă card din cont"}
                </button>
              </div>

              {isCardPickerOpen && savedAccountCards.length > 0 && (
                <div
                  style={{
                    marginBottom: "14px",
                    padding: "10px 12px",
                    borderRadius: "12px",
                    background: "#FAF6EE",
                    border: "1px solid #DFCEB8",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#3F2C20" }}>
                    Alege un card salvat în contul tău:
                  </span>
                  {savedAccountCards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleApplySavedCard(card)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "8px 12px",
                        borderRadius: "10px",
                        border:
                          selectedAccountCardId === card.id
                            ? "1.5px solid #3F2C20"
                            : "1px solid #DFCEB8",
                        background: "#FFFDF8",
                        color: "#3F2C20",
                        cursor: "pointer",
                        fontSize: "13px",
                      }}
                    >
                      <span>
                        <strong>{card.brand}</strong> •••• {card.last4} · {card.holderName}
                      </span>
                      <span style={{ fontSize: "12px", color: "#6E5D50" }}>
                        Exp. {card.expiry}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="card-details-layout">
                <div className="card-inputs-column">
                  <div className="field-group">
                    <label htmlFor="card-number-input" className="field-label">
                      Număr card
                    </label>
                    <div className="input-with-badge">
                      <input
                        id="card-number-input"
                        type="text"
                        autoComplete="cc-number"
                        placeholder="0000 0000 0000 0000"
                        value={cardNumber}
                        onChange={(e) => {
                          setSelectedAccountCardId("");
                          setCardNumber(formatCardNumberInput(e.target.value));
                          setFormError("");
                        }}
                        className="text-field"
                      />
                      <span className="card-brand-tag">{cardBrand}</span>
                    </div>
                  </div>

                  <div className="field-group">
                    <label htmlFor="card-holder-input" className="field-label">
                      Nume titular (exact ca pe card)
                    </label>
                    <input
                      id="card-holder-input"
                      type="text"
                      autoComplete="cc-name"
                      placeholder="EX: POPESCU MARIA"
                      value={cardHolder}
                      onChange={(e) => {
                        setCardHolder(e.target.value);
                        setFormError("");
                      }}
                      className="text-field"
                    />
                  </div>

                  <div className="expiry-cvv-row">
                    <div className="field-group">
                      <label htmlFor="card-expiry-input" className="field-label">
                        Data expirării (LL/AA)
                      </label>
                      <input
                        id="card-expiry-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        placeholder="LL/AA"
                        value={expiryDate}
                        onChange={(e) => {
                          setExpiryDate(formatExpiryInput(e.target.value));
                          setFormError("");
                        }}
                        className="text-field"
                      />
                    </div>

                    <div className="field-group">
                      <label htmlFor="card-cvv-input" className="field-label">
                        CVV / CVC
                      </label>
                      <input
                        id="card-cvv-input"
                        type="password"
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        maxLength={4}
                        placeholder="•••"
                        value={cvv}
                        onChange={(e) => {
                          setCvv(e.target.value.replace(/\D/g, "").slice(0, 4));
                          setFormError("");
                        }}
                        className="text-field"
                      />
                    </div>
                  </div>

                  {!selectedAccountCard && (
                    <label className="save-card-checkbox-row">
                      <input
                        type="checkbox"
                        checked={saveCard}
                        onChange={(e) => setSaveCard(e.target.checked)}
                      />
                      <span>
                        Salvează cardul în cont pentru plăți viitoare / donații recurente
                      </span>
                    </label>
                  )}
                </div>

                <div className="card-preview-column">
                  <div className="virtual-card-preview">
                    <div className="virtual-card-top">
                      <span className="virtual-card-chip" />
                      <span className="virtual-card-network">{cardBrand}</span>
                    </div>

                    <div className="virtual-card-number-block">
                      <span className="virtual-card-micro-label">NUMĂR CARD</span>
                      <p className="virtual-card-number">{visualCardDigits}</p>
                    </div>

                    <div className="virtual-card-bottom">
                      <div>
                        <span className="virtual-card-micro-label">TITULAR</span>
                        <p className="virtual-card-holder">{visualCardHolder}</p>
                      </div>
                      <div className="virtual-card-expiry-wrap">
                        <span className="virtual-card-micro-label">EXPIRĂ</span>
                        <p className="virtual-card-expiry">{visualCardExpiry}</p>
                      </div>
                    </div>
                  </div>

                  <div className="security-info-box">
                    <p className="security-info-title">
                      Procesare securizată SSL 256-bit · 3D Secure
                    </p>
                    <p className="security-info-desc">
                      Nu stocăm niciodată codul CVV. Datele cardului sunt tokenizate conform standardului PCI-DSS.
                    </p>
                  </div>
                </div>
              </div>

              {formError && (
                <p className="checkout-error-message" role="alert">
                  {formError}
                </p>
              )}
            </section>

            <button
              type="submit"
              disabled={isSubmitting}
              className="confirm-donation-submit-btn"
            >
              {isSubmitting ? "Se procesează..." : "Confirmă donația →"}
            </button>
          </div>

          <aside className="plata-card-right">
            <div className="animal-summary-card">
              <div className="animal-summary-photo-wrap">
                <img
                  src={animalInfo.imageUrl || dogIcon}
                  alt={animalInfo.name}
                  className="animal-summary-photo"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = dogIcon;
                  }}
                />
                <span className="animal-summary-badge">{animalInfo.badgeLabel}</span>
              </div>

              <div className="animal-summary-body">
                <h2 className="animal-summary-name">{animalInfo.name}</h2>
                <p className="animal-summary-meta">{animalInfo.detailsLine}</p>

                <div className="animal-goal-block">
                  <div className="animal-goal-labels">
                    <span>{goalPercentage}% din necesarul lunar</span>
                    <strong>
                      {Math.round(effectiveRaised)} / {displayGoal} RON
                    </strong>
                  </div>
                  <div className="animal-goal-track">
                    <div
                      className="animal-goal-fill"
                      style={{ width: `${goalPercentage}%` }}
                    />
                  </div>
                </div>

                <hr className="summary-divider" />

                <h3 className="summary-section-title">SUMAR TRANSPARENT PLATĂ</h3>

                <div className="summary-line-row">
                  <span>Necesar lunar animal:</span>
                  <strong>{displayGoal} RON / lună</strong>
                </div>

                <div className="summary-line-row">
                  <span>Sumă totală aleasă:</span>
                  <strong>{activeAmount} RON</strong>
                </div>

                <div className="summary-line-row">
                  <span>Frecvență:</span>
                  <strong>
                    {frequency === "monthly" ? "Lunar (recurent)" : "O singură dată"}
                  </strong>
                </div>

                <div className="summary-line-row">
                  <span>Total lunar nou adăugat:</span>
                  <strong>
                    {monthlyCommitmentDelta > 0
                      ? `+${monthlyCommitmentDelta} RON / lună`
                      : "0 RON / lună (plată unică)"}
                  </strong>
                </div>

                {frequency === "monthly" && (
                  <div className="summary-line-row">
                    <span>Următoarea debitare:</span>
                    <strong>{nextDebitFormatted}</strong>
                  </div>
                )}

                <div className="summary-line-row">
                  <span>Ajung efectiv la adăpost ({breakdown.shelterPct}%):</span>
                  <strong className="summary-zero-fee">
                    {breakdown.shelterAmount.toFixed(2)} RON
                  </strong>
                </div>

                <div className="summary-line-row">
                  <span>Comision platformă (3%):</span>
                  <strong>{breakdown.platformFee.toFixed(2)} RON</strong>
                </div>

                <div className="summary-line-row">
                  <span>Procesator plăți Netopia (1.19% + 0.30 lei):</span>
                  <strong>{breakdown.netopiaFee.toFixed(2)} RON</strong>
                </div>

                <div
                  style={{
                    marginTop: "10px",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "#FAF6EE",
                    border: "1px solid #E5D7C3",
                    fontSize: "12px",
                    lineHeight: 1.45,
                    color: "#5A4A3F",
                  }}
                >
                  {en ? (
                    <>
                      From your donation of <strong>{activeAmount} RON</strong>:{" "}
                      <strong>{breakdown.shelterAmount.toFixed(2)} RON</strong> ({breakdown.shelterPct}%) goes directly to the shelter for animal care and food,{" "}
                      <strong>{breakdown.platformFee.toFixed(2)} RON</strong> (3%) supports platform maintenance, and{" "}
                      <strong>{breakdown.netopiaFee.toFixed(2)} RON</strong> covers the Netopia Payments fee (1.19% + 0.30 RON/transaction).
                    </>
                  ) : (
                    <>
                      Din suma de <strong>{activeAmount} RON</strong>:{" "}
                      <strong>{breakdown.shelterAmount.toFixed(2)} RON</strong> ({breakdown.shelterPct}%) ajung direct la adăpost pentru hrana și îngrijirea lui {animalInfo.name},{" "}
                      <strong>{breakdown.platformFee.toFixed(2)} RON</strong> (3%) susțin mentenanța platformei, iar{" "}
                      <strong>{breakdown.netopiaFee.toFixed(2)} RON</strong> acoperă tariful Netopia Payments (1.19% + 0.30 lei/tranzacție).
                    </>
                  )}
                </div>

                <hr className="summary-divider" />

                <p className="summary-footnote">
                  Poți modifica suma, pune pe pauză sau opri oricând donația direct din{" "}
                  <strong>Panoul meu</strong>.
                </p>
              </div>
            </div>
          </aside>
        </form>
      </main>

      <Footer />
      <FloatingBtn />
    </div>
  );
}