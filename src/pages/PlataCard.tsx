import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import FloatingBtn from "../components/floating-btn";
import dogIcon from "../assets/dog-icon.svg";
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
}

const PRESET_AMOUNTS = [30, 50, 100, 200];

const DEFAULT_ANIMAL: CheckoutAnimalInfo = {
  id: "barika",
  name: "Barika",
  shelter: "Fundația Sky",
  detailsLine: "Femelă · 13 ani · Fundația Sky",
  imageUrl: dogIcon,
  badgeLabel: "Cazare permanentă",
  monthlyGoal: 500,
  monthlyRaised: 50,
};

function getImpactQuoteWithoutEmoji(amount: number, frequency: FrequencyType): string {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 30;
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
  const { user } = useAuthSession();

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  const animalInfo = useMemo<CheckoutAnimalInfo>(() => {
    const stateObj = (location.state as any) || {};
    const stateAnimal = stateObj.animal;
    const pendingList = getPendingIntents();
    const latestDonationIntent = [...pendingList]
      .reverse()
      .find((item) => item.type === "donation") as any;

    const source = stateAnimal || latestDonationIntent;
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
        source.images.find((img: any) => typeof img === "string" && img.trim() !== "")) ||
      (typeof source.imageUrl === "string" && source.imageUrl.trim() !== ""
        ? source.imageUrl.trim()
        : typeof source.animalImage === "string" && source.animalImage.trim() !== ""
          ? source.animalImage.trim()
          : dogIcon);

    const monthlyGoal = Number(source.monthlyGoal) > 0 ? Number(source.monthlyGoal) : 500;
    const monthlyRaised =
      Number(source.monthlyRaised) >= 0 ? Number(source.monthlyRaised) : 50;

    return {
      id: source.id ?? source.animalId ?? DEFAULT_ANIMAL.id,
      name: resolvedName,
      shelter: resolvedShelter,
      detailsLine:
        metaParts.length > 0 ? metaParts.join(" · ") : DEFAULT_ANIMAL.detailsLine,
      imageUrl: resolvedImage,
      badgeLabel: source.badgeLabel || DEFAULT_ANIMAL.badgeLabel,
      monthlyGoal,
      monthlyRaised,
    };
  }, [location.state]);

  const [frequency, setFrequency] = useState<FrequencyType>("monthly");
  const [selectedPreset, setSelectedPreset] = useState<number | null>(30);
  const [customAmountInput, setCustomAmountInput] = useState<string>("");

  const [cardNumber, setCardNumber] = useState<string>("");
  const [cardHolder, setCardHolder] = useState<string>("");
  const [expiryDate, setExpiryDate] = useState<string>("");
  const [cvv, setCvv] = useState<string>("");
  const [saveCard, setSaveCard] = useState<boolean>(true);
  const [formError, setFormError] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  if (!user) {
    return null;
  }

  const parsedCustomAmount = Number(customAmountInput.replace(",", "."));
  const activeAmount =
    customAmountInput.trim() !== "" &&
    Number.isFinite(parsedCustomAmount) &&
    parsedCustomAmount > 0
      ? Math.round(parsedCustomAmount)
      : selectedPreset ?? 30;

  const impactMessage = getImpactQuoteWithoutEmoji(activeAmount, frequency);
  const nextDebitFormatted = formatNextDebitDate();
  const cardBrand = detectCardBrand(cardNumber);

  const goalPercentage = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        ((animalInfo.monthlyRaised + (frequency === "monthly" ? activeAmount : 0)) /
          Math.max(1, animalInfo.monthlyGoal)) *
          100
      )
    )
  );

  const handleSelectPreset = (amount: number) => {
    setSelectedPreset(amount);
    setCustomAmountInput("");
    setFormError("");
  };

  const handleCustomAmountChange = (value: string) => {
    const cleaned = value.replace(/[^0-9.,]/g, "");
    setCustomAmountInput(cleaned);
    setFormError("");

    const numeric = Number(cleaned.replace(",", "."));
    if (cleaned.trim() === "") {
      if (selectedPreset === null) {
        setSelectedPreset(30);
      }
    } else if (PRESET_AMOUNTS.includes(Math.round(numeric))) {
      setSelectedPreset(Math.round(numeric));
    } else {
      setSelectedPreset(null);
    }
  };

  const handleFillDemoData = () => {
    setCardNumber("4532 1488 0099 4242");
    setCardHolder("RADU MARIN");
    setExpiryDate("09/29");
    setCvv("742");
    setSaveCard(true);
    setFormError("");
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const digitsOnly = cardNumber.replace(/\s+/g, "");

    if (digitsOnly.length < 13) {
      setFormError("Introdu un număr de card valid (minimum 13 cifre).");
      return;
    }
    if (cardHolder.trim().length < 3) {
      setFormError("Introdu numele titularului exact cum apare pe card.");
      return;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiryDate.trim())) {
      setFormError("Introdu data expirării în formatul LL/AA.");
      return;
    }
    if (cvv.trim().length < 3) {
      setFormError("Introdu codul CVV / CVC (3-4 cifre).");
      return;
    }

    setFormError("");
    setIsSubmitting(true);

    clearDonationIntent({
      animalId: animalInfo.id,
      animalName: animalInfo.name,
    });

    const last4 = digitsOnly.slice(-4);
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
          frequency,
          cardBrand,
          last4,
          saveCard,
          receiptNumber,
        },
      });
    }, 350);
  };

  const visualCardDigits = cardNumber.trim() || "•••• •••• •••• ••••";
  const visualCardHolder = cardHolder.trim().toUpperCase() || "RADU MARIN";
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
          {/* Coloana stângă: pașii 1, 2 și 3 */}
          <div className="plata-card-left">
            {/* 1. Alege frecvența donației */}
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

            {/* 2. Alege suma */}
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
                    inputMode="numeric"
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

            {/* 3. Introduceți datele cardului bancar */}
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
                  onClick={handleFillDemoData}
                  className="fill-demo-btn"
                >
                  Completează date demo
                </button>
              </div>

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
                        inputMode="numeric"
                        autoComplete="cc-number"
                        placeholder="0000 0000 0000 0000"
                        value={cardNumber}
                        onChange={(e) => {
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
                      placeholder="EX: RADU MARIN"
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

            {/* Buton confirmare fără sumă afișată */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="confirm-donation-submit-btn"
            >
              {isSubmitting ? "Se procesează..." : "Confirmă donația →"}
            </button>
          </div>

          {/* Coloana dreaptă: cardul animalului și sumarul transparent */}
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
                      {animalInfo.monthlyRaised} / {animalInfo.monthlyGoal} RON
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
                  <span>Sumă aleasă:</span>
                  <strong>{activeAmount} RON</strong>
                </div>

                <div className="summary-line-row">
                  <span>Frecvență:</span>
                  <strong>
                    {frequency === "monthly" ? "Lunar (recurent)" : "O singură dată"}
                  </strong>
                </div>

                {frequency === "monthly" && (
                  <div className="summary-line-row">
                    <span>Următoarea debitare:</span>
                    <strong>{nextDebitFormatted}</strong>
                  </div>
                )}

                <div className="summary-line-row">
                  <span>Comision platformă:</span>
                  <strong className="summary-zero-fee">0 RON</strong>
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