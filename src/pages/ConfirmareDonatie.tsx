import React, { useEffect, useMemo } from "react";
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
    navigate("/detalii-donatie", {
      state: {
        from: "confirmare-donatie",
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