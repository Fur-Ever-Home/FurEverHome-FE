import React, { useEffect, useMemo, useRef } from "react";
import { API_BASE_URL } from "../config";
import { useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import FloatingBtn from "../components/floating-btn";
import { useAuthSession } from "../useAuthSession";
import "./ConfirmareDonatie.css";

interface ConfirmationState {
  animalId?: string | number;
  animalName?: string;
  shelterName?: string;
  animalImage?: string;
  amount?: number;
  frequency?: "monthly" | "once";
  cardBrand?: string;
  last4?: string;
  cardHolder?: string;
  expiryDate?: string;
  saveCard?: boolean;
  receiptNumber?: string;
}

export default function ConfirmareDonatie() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthSession();

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  const userName = useMemo(() => {
    const rawName =
      (user as any)?.firstName?.trim() ||
      (user as any)?.name?.trim() ||
      user?.email?.split("@")[0] ||
      "Utilizator";
    return rawName.charAt(0).toUpperCase() + rawName.slice(1);
  }, [user]);

  const summary = useMemo(() => {
    const state = (location.state as ConfirmationState) || {};
    const amount = Number(state.amount) > 0 ? Math.round(Number(state.amount)) : 50;
    const frequency: "monthly" | "once" = state.frequency === "once" ? "once" : "monthly";
    const animalName = state.animalName || "Barika";
    const shelterName = state.shelterName || "Fundația Sky";
    const cardBrand = state.cardBrand && state.cardBrand !== "CARD" ? state.cardBrand : "Visa";
    const last4 = state.last4 && /^\d{4}$/.test(state.last4) ? state.last4 : "4242";
    const saveCard = state.saveCard ?? true;
    const receiptNumber = state.receiptNumber || "FH-2026-9860";

    return {
      animalId: state.animalId,
      animalName,
      shelterName,
      animalImage: state.animalImage,
      amount,
      frequency,
      amountLabel: frequency === "monthly" ? `${amount} RON / lună` : `${amount} RON`,
      cardLabel: `${cardBrand.charAt(0) + cardBrand.slice(1).toLowerCase()} •••• ${last4}`,
      saveCard,
      receiptNumber,
    };
  }, [location.state]);

  const hasSavedDonationRef = useRef(false);

  useEffect(() => {
    if (!user) return;
    const state = (location.state as ConfirmationState) || {};
    if (!state.saveCard) return;
    if (
      !state.last4 ||
      !/^\d{4}$/.test(state.last4) ||
      !state.cardHolder ||
      !state.expiryDate
    ) return;

    const storageKey = "fureverhome_saved_cards_list";

    try {
      const raw = localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      const existingCards = Array.isArray(parsed) ? parsed : [];

      const brand =
        state.cardBrand?.toUpperCase() === "VISA"
          ? "Visa"
          : state.cardBrand?.toUpperCase() === "MASTERCARD"
            ? "Mastercard"
            : "Card";

      const existingCard = existingCards.find(
        (card: any) =>
          card.last4 === state.last4 &&
          card.brand === brand &&
          card.expiry === state.expiryDate &&
          card.holder === state.cardHolder
      );

      const newCard = {
        id: existingCard?.id || crypto.randomUUID(),
        brand,
        last4: state.last4,
        holder: state.cardHolder.trim().toUpperCase(),
        expiry: state.expiryDate,
        isDefault: existingCard?.isDefault ?? (existingCards.length === 0),
      };

      const updatedCards = [
        ...existingCards.filter((card: any) => card.id !== newCard.id),
        newCard,
      ];

      localStorage.setItem(storageKey, JSON.stringify(updatedCards));
      sessionStorage.setItem(storageKey, JSON.stringify(updatedCards));
      window.dispatchEvent(new Event("storage"));
    } catch (error) {
      console.error("Eroare la salvarea cardului:", error);
    }
  }, [user, location.state]);

  useEffect(() => {
    if (!user || hasSavedDonationRef.current) return;
    const state = (location.state as any) || {};
    if (!state.amount && !state.animalName && !state.shelterName) return;

    hasSavedDonationRef.current = true;
    const storageKey = `saved_donatie_${summary.receiptNumber}`;
    if (sessionStorage.getItem(storageKey)) return;

    const parsedAnimalId =
      summary.animalId != null && !Number.isNaN(Number(summary.animalId))
        ? Number(summary.animalId)
        : null;

    const parsedShelterId =
      state.shelterId != null && !Number.isNaN(Number(state.shelterId))
        ? Number(state.shelterId)
        : state.idCentru != null && !Number.isNaN(Number(state.idCentru))
          ? Number(state.idCentru)
          : null;

    fetch(`${API_BASE_URL}/api/donatii`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idCentru: parsedShelterId,
        idAnimal: parsedAnimalId,
        suma: summary.amount,
        esteRecurenta: summary.frequency === "monthly",
        numeDonator: userName,
        emailDonator: user?.email || "",
      }),
    })
      .then((res) => {
        if (res.ok) {
          sessionStorage.setItem(storageKey, "1");
        }
      })
      .catch(() => {
        hasSavedDonationRef.current = false;
      });
  }, [user, location.state, summary, userName]);

  if (!user) {
    return null;
  }

  const buildDonationPayload = () => ({
    id: summary.receiptNumber,
    animalId: summary.animalId,
    animalName: summary.animalName,
    shelterName: summary.shelterName,
    animalImage: summary.animalImage,
    amount: summary.amount,
    currency: "RON",
    frequency: summary.frequency,
    status: "active" as const,
    statusBadge: summary.frequency === "monthly" ? "Activă" : "Finalizată",
    cardLabel: summary.cardLabel,
    savedCard: summary.saveCard,
    receiptNumber: summary.receiptNumber,
  });

  const handleGoToDonationDetails = () => {
    navigate("/adoptii-distanta", {
      state: {
        from: "confirmare-donatie",
        initialTab: "animals",
        latestDonation: buildDonationPayload(),
      },
    });
  };

  const handleGoToDashboard = () => {
    navigate("/panoul-meu", {
      state: {
        from: "confirmare-donatie",
        donationCompleted: true,
        latestDonation: buildDonationPayload(),
      },
    });
  };

  return (
    <div className="confirmare-donatie-page">
      <main className="confirmare-donatie-container">
        <section className="confirmation-card">
          <div className="confirmation-check-box" aria-hidden="true">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>

          <span className="confirmation-eyebrow">PLATĂ CONFIRMATĂ · 3D SECURE</span>

          <h1 className="confirmation-title">Îți mulțumim, {userName}!</h1>

          <p className="confirmation-subtitle">
            Donația ta de <strong>{summary.amountLabel}</strong> pentru{" "}
            <strong>{summary.animalName}</strong> a fost înregistrată și transmisă către{" "}
            {summary.shelterName}.
          </p>

          <div className="receipt-details-box">
            <div className="receipt-row">
              <span className="receipt-label">Chitanță nr.:</span>
              <strong className="receipt-value">{summary.receiptNumber}</strong>
            </div>

            <div className="receipt-row">
              <span className="receipt-label">Animal susținut:</span>
              <strong className="receipt-value">
                {summary.animalName} ({summary.shelterName})
              </strong>
            </div>

            <div className="receipt-row">
              <span className="receipt-label">Card folosit:</span>
              <strong className="receipt-value">{summary.cardLabel}</strong>
            </div>

            <div className="receipt-row">
              <span className="receipt-label">Card salvat în cont:</span>
              <strong className="receipt-saved-status">
                {summary.saveCard ? "Da ✓" : "Nu"}
              </strong>
            </div>
          </div>

          <div className="confirmation-actions">
            <button
              type="button"
              onClick={handleGoToDonationDetails}
              className="btn-donation-details"
            >
              Vezi în Detalii donații &rarr;
            </button>

            <button
              type="button"
              onClick={handleGoToDashboard}
              className="btn-back-dashboard"
            >
              Înapoi la Panoul meu
            </button>
          </div>
        </section>
      </main>

      <Footer />
      <FloatingBtn />
    </div>
  );
}