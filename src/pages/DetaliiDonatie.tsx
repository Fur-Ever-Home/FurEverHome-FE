import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import FloatingBtn from "../components/floating-btn";
import dogIcon from "../assets/dog-icon.svg";
import { API_BASE_URL } from "../config";
import { useAuthSession } from "../useAuthSession";
import "./DetaliiDonatie.css";

type ActiveTabKey = "animals" | "cards" | "history";

interface DonationRecord {
  id: string;
  animalId: string | number;
  animalName: string;
  animalImage: string;
  shelterName: string;
  detailsLine?: string;
  description?: string;
  badgeLabel?: string;
  amount: number;
  currency?: string;
  frequency: "monthly" | "once";
  status: "active" | "paused" | "stopped" | "completed";
  statusBadge?: string;
  nextPaymentDate?: string;
  pausedUntilDate?: string;
  totalDonated?: number;
  monthlyGoal?: number;
  monthlyRaised?: number;
  cardLabel?: string;
  receiptNumber?: string;
  dateLabel?: string;
}

interface SavedCardItem {
  id: string;
  brand: "Visa" | "Mastercard" | "Card";
  last4: string;
  holder: string;
  expiry: string;
  isDefault: boolean;
}

const DONATIONS_STORAGE_KEY = "fureverhome_completed_donations";
const SAVED_CARDS_COUNT_KEY = "fureverhome_saved_cards_count";
const ACTIVE_CARD_LABEL_KEY = "fureverhome_active_card_label";
const CARDS_LIST_STORAGE_KEY = "fureverhome_saved_cards_list";

const AMOUNT_PRESETS = [30, 50, 75, 100, 150];

function resolveDonationPhoto(dbAnimal: any, fallbackImage?: string): string {
  const candidates = [
    Array.isArray(dbAnimal?.images)
      ? dbAnimal.images.find((img: any) => typeof img === "string" && img.trim() !== "")
      : undefined,
    dbAnimal?.imageUrl,
    dbAnimal?.image,
    fallbackImage,
  ];

  for (const raw of candidates) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.includes("dog-icon")) continue;
    if (
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("data:image/") ||
      trimmed.startsWith("blob:") ||
      trimmed.startsWith("/assets/")
    ) {
      return trimmed;
    }
    const base = API_BASE_URL.replace(/\/+$/, "");
    const path = trimmed.replace(/^\/+/, "");
    return `${base}/${path}`;
  }

  return dogIcon;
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
    safeTotal > 0 ? ((shelterAmount / safeTotal) * 100).toFixed(1) : "95.2";

  return {
    total: safeTotal,
    netopiaFee,
    platformFee,
    shelterAmount,
    shelterPct,
  };
}

function getDatePlusMonthsFormatted(monthsToAdd: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() + monthsToAdd);
  return date.toLocaleDateString("ro-RO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTodayFormatted(): string {
  return new Date().toLocaleDateString("ro-RO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function readStoredDonations(): DonationRecord[] {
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

function writeStoredDonations(items: DonationRecord[]): void {
  try {
    const serialized = JSON.stringify(items);
    localStorage.setItem(DONATIONS_STORAGE_KEY, serialized);
    sessionStorage.setItem(DONATIONS_STORAGE_KEY, serialized);
    window.dispatchEvent(new Event("storage"));
  } catch {
    // ignoră erorile de storage
  }
}

function parseCardLabel(label?: string): {
  brand: "Visa" | "Mastercard" | "Card";
  last4: string;
} {
  const clean = (label || "").trim();
  const match4 = clean.match(/(\d{4})\s*$/);
  const last4 = match4 ? match4[1] : "••••";
  if (/mastercard/i.test(clean)) return { brand: "Mastercard", last4 };
  if (/visa/i.test(clean)) return { brand: "Visa", last4 };
  return { brand: "Card", last4 };
}

function formatCardDisplay(brand: string, last4: string): string {
  const normalizedBrand =
    brand.charAt(0).toUpperCase() + brand.slice(1).toLowerCase();
  return `${normalizedBrand} •••• ${last4}`;
}

export default function DetaliiDonatie() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthSession();

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  const initialCardLabel = useMemo(() => {
    try {
      const fromStorage =
        localStorage.getItem(ACTIVE_CARD_LABEL_KEY) ||
        sessionStorage.getItem(ACTIVE_CARD_LABEL_KEY);
      if (fromStorage && fromStorage.trim()) return fromStorage.trim();
    } catch {
      // ignoră
    }
    const stateObj = (location.state as any) || {};
    return (
      stateObj?.donation?.cardLabel ||
      stateObj?.latestDonation?.cardLabel ||
      "Visa •••• 4242"
    );
  }, [location.state]);

  const [dbAnimalsById, setDbAnimalsById] = useState<Record<string, any>>({});
  const [donorNewsByAnimal, setDonorNewsByAnimal] = useState<Record<string, any[]>>({});

  const [donations, setDonations] = useState<DonationRecord[]>(() => {
    const stateObj = (location.state as any) || {};
    const stored = readStoredDonations();
    const incomingList: DonationRecord[] = Array.isArray(stateObj.donations)
      ? stateObj.donations
      : [];
    const singleIncoming: DonationRecord | null =
      stateObj.donation || stateObj.latestDonation || null;

    const merged: DonationRecord[] = [...stored];

    const pushIfNew = (item: any) => {
      if (!item) return;
      const amount = Number(item.amount) > 0 ? Math.round(Number(item.amount)) : 50;
      const frequency: "monthly" | "once" =
        item.frequency === "once" ? "once" : "monthly";
      const animalName = item.animalName || "Animal susținut";
      const shelterName = item.shelterName || "Adăpost partener";
      const id = String(item.id || item.receiptNumber || `don-${animalName.toLowerCase()}`);

      const exists = merged.some(
        (existing) =>
          existing.id === id ||
          (existing.animalName === animalName &&
            existing.frequency === frequency &&
            existing.amount === amount)
      );

      if (!exists) {
        merged.push({
          id,
          animalId: item.animalId ?? animalName.toLowerCase(),
          animalName,
          animalImage: item.animalImage || dogIcon,
          shelterName,
          detailsLine: item.detailsLine || `${shelterName}`,
          description: item.description || "",
          badgeLabel: item.badgeLabel || "Adopție la distanță",
          amount,
          currency: item.currency || "RON",
          frequency,
          status:
            item.status === "paused" || item.status === "stopped"
              ? item.status
              : item.status === "cancelled"
                ? "stopped"
                : "active",
          statusBadge:
            item.statusBadge || (frequency === "monthly" ? "Activă" : "Finalizată"),
          nextPaymentDate:
            item.nextPaymentDate ||
            (frequency === "monthly" ? getDatePlusMonthsFormatted(1) : undefined),
          totalDonated: Number(item.totalDonated ?? item.amount) || amount,
          monthlyGoal: Number(item.monthlyGoal) > 0 ? Number(item.monthlyGoal) : 0,
          monthlyRaised: Number(item.monthlyRaised) >= 0 ? Number(item.monthlyRaised) : amount,
          cardLabel: item.cardLabel || initialCardLabel,
          receiptNumber: item.receiptNumber || item.id || "FH-2026-9860",
          dateLabel: item.dateLabel || formatTodayFormatted(),
        });
      }
    };

    incomingList.forEach(pushIfNew);
    pushIfNew(singleIncoming);

    if (merged.length > 0) {
      writeStoredDonations(merged);
    }

    return merged;
  });

  useEffect(() => {
    const animalIds = Array.from(
      new Set(
        donations
          .map((d) => String(d.animalId ?? "").replace(/^catalog-/, ""))
          .filter((id) => /^\d+$/.test(id))
      )
    );
    if (animalIds.length === 0) return;

    const controller = new AbortController();

    Promise.all(
      animalIds.map(async (animalId) => {
        try {
          const res = await fetch(
            `${API_BASE_URL}/api/noutati-donatori/animal/${animalId}`,
            {
              credentials: "include",
              signal: controller.signal,
            }
          );
          if (!res.ok) return [animalId, []] as const;
          const data = await res.json();
          const list = Array.isArray(data)
            ? data
            : Array.isArray(data?.noutati)
              ? data.noutati
              : [];
          return [animalId, list] as const;
        } catch {
          return [animalId, []] as const;
        }
      })
    ).then((entries) => {
      if (controller.signal.aborted) return;
      const nextMap: Record<string, any[]> = {};
      for (const [id, list] of entries) {
        if (list.length > 0) nextMap[id] = list;
      }
      setDonorNewsByAnimal(nextMap);
    });

    return () => controller.abort();
  }, [donations]);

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
          if (a?.id != null) map[String(a.id)] = a;
          if (a?.name) map[`name:${String(a.name).trim().toLowerCase()}`] = a;
        }
        setDbAnimalsById(map);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const [cards, setCards] = useState<SavedCardItem[]>(() => {
    try {
      const raw =
        localStorage.getItem(CARDS_LIST_STORAGE_KEY) ||
        sessionStorage.getItem(CARDS_LIST_STORAGE_KEY);

      if (raw) {
        const parsed = JSON.parse(raw);

        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (error) {
      console.error("Eroare la citirea cardurilor:", error);
    }

    return [];
  });

  const [activeTab, setActiveTab] = useState<ActiveTabKey>("animals");
  const [editingDonationId, setEditingDonationId] = useState<string | null>(null);
  const [draftAmountInput, setDraftAmountInput] = useState<string>("");
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [draftCardHolder, setDraftCardHolder] = useState<string>("");
  const [draftCardExpiry, setDraftCardExpiry] = useState<string>("");
  const [draftCardLast4, setDraftCardLast4] = useState<string>("");
  const [draftCardBrand, setDraftCardBrand] = useState<"Visa" | "Mastercard" | "Card">("Visa");
  const [toastMessage, setToastMessage] = useState<string>("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(""), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    writeStoredDonations(donations);
  }, [donations]);

  useEffect(() => {
    try {
      localStorage.setItem(CARDS_LIST_STORAGE_KEY, JSON.stringify(cards));
      sessionStorage.setItem(CARDS_LIST_STORAGE_KEY, JSON.stringify(cards));
      sessionStorage.setItem(SAVED_CARDS_COUNT_KEY, String(cards.length));
      const defaultCard = cards.find((c) => c.isDefault) || cards[0];
      if (defaultCard) {
        sessionStorage.setItem(
          ACTIVE_CARD_LABEL_KEY,
          formatCardDisplay(defaultCard.brand, defaultCard.last4)
        );
      } else {
        sessionStorage.setItem(ACTIVE_CARD_LABEL_KEY, "Niciun card activ");
      }
    } catch {
      // ignoră
    }
  }, [cards]);

  if (!user) {
    return null;
  }

  const activeDefaultCard = cards.find((c) => c.isDefault) || cards[0];
  const activeCardDisplay = activeDefaultCard
    ? formatCardDisplay(activeDefaultCard.brand, activeDefaultCard.last4)
    : "Niciun card";

  const activeMonthlyTotal = donations
    .filter((d) => d.frequency === "monthly" && d.status === "active")
    .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  const totalDonatedAll = donations.reduce(
    (sum, d) => sum + (Number(d.totalDonated ?? d.amount) || 0),
    0
  );

  const startEditingAmount = (donation: DonationRecord) => {
    setEditingDonationId(donation.id);
    setDraftAmountInput(String(donation.amount));
  };

  const cancelEditingAmount = () => {
    setEditingDonationId(null);
    setDraftAmountInput("");
  };

  const saveModifiedAmount = (donationId: string) => {
    const numeric = Math.round(Number(draftAmountInput.replace(",", ".")));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      showToast("Introdu o sumă validă mai mare de 0 RON.");
      return;
    }

    setDonations((prev) =>
      prev.map((item) => {
        if (item.id !== donationId) return item;
        const isOneTime = item.frequency === "once";
        const delta = isOneTime ? numeric - item.amount : 0;
        return {
          ...item,
          amount: numeric,
          totalDonated: isOneTime
            ? Math.max(numeric, (Number(item.totalDonated ?? item.amount) || 0) + delta)
            : Number(item.totalDonated ?? item.amount) || numeric,
          status: isOneTime ? "active" : item.status === "stopped" ? "active" : item.status,
          statusBadge:
            item.frequency === "monthly"
              ? item.status === "paused"
                ? "În pauză (1 lună)"
                : "Activă"
              : "Donație unică actualizată",
        };
      })
    );

    const target = donations.find((d) => d.id === donationId);
    setEditingDonationId(null);
    setDraftAmountInput("");
    showToast(
      `Suma pentru ${target?.animalName || "animal"} a fost actualizată la ${numeric} RON.`
    );
  };

  const handleTogglePauseOneMonth = (donationId: string) => {
    let targetName = "animal";
    let isNowPaused = false;

    setDonations((prev) =>
      prev.map((item) => {
        if (item.id !== donationId || item.frequency !== "monthly") return item;
        targetName = item.animalName;
        if (item.status === "paused") {
          isNowPaused = false;
          return {
            ...item,
            status: "active",
            statusBadge: "Activă",
            pausedUntilDate: undefined,
            nextPaymentDate: getDatePlusMonthsFormatted(1),
          };
        } else {
          isNowPaused = true;
          return {
            ...item,
            status: "paused",
            statusBadge: "În pauză (1 lună)",
            pausedUntilDate: getDatePlusMonthsFormatted(1),
            nextPaymentDate: getDatePlusMonthsFormatted(2),
          };
        }
      })
    );

    showToast(
      isNowPaused
        ? `Donația pentru ${targetName} a fost pusă pe pauză 1 lună.`
        : `Donația recurentă pentru ${targetName} a fost reluată.`
    );
  };

  const handleStopPayment = (donationId: string) => {
    const target = donations.find((d) => d.id === donationId);
    setDonations((prev) =>
      prev.map((item) =>
        item.id === donationId
          ? {
              ...item,
              status: "stopped",
              statusBadge: "Oprită",
              nextPaymentDate: undefined,
            }
          : item
      )
    );
    if (editingDonationId === donationId) {
      cancelEditingAmount();
    }
    showToast(`Plata pentru ${target?.animalName || "animal"} a fost oprită.`);
  };

  const startEditingCard = (card: SavedCardItem) => {
    setEditingCardId(card.id);
    setDraftCardBrand(card.brand);
    setDraftCardLast4(card.last4);
    setDraftCardHolder(card.holder);
    setDraftCardExpiry(card.expiry);
  };

  const saveEditedCard = (cardId: string) => {
    const cleanedLast4 = draftCardLast4.replace(/\D/g, "").slice(-4);
    if (cleanedLast4.length !== 4) {
      showToast("Introdu ultimele 4 cifre ale cardului.");
      return;
    }
    if (draftCardHolder.trim().length < 2) {
      showToast("Introdu numele titularului cardului.");
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(draftCardExpiry.trim())) {
      showToast("Introdu data expirării în formatul LL/AA.");
      return;
    }

    const updatedLabel = formatCardDisplay(draftCardBrand, cleanedLast4);

    setCards((prev) =>
      prev.map((card) =>
        card.id === cardId
          ? {
              ...card,
              brand: draftCardBrand,
              last4: cleanedLast4,
              holder: draftCardHolder.trim().toUpperCase(),
              expiry: draftCardExpiry.trim(),
            }
          : card
      )
    );

    setDonations((prev) =>
      prev.map((d) =>
        d.status === "active" || d.status === "paused"
          ? { ...d, cardLabel: updatedLabel }
          : d
      )
    );

    setEditingCardId(null);
    showToast(`Cardul ${updatedLabel} a fost actualizat.`);
  };

  const handleDeleteCard = (cardId: string) => {
    const target = cards.find((c) => c.id === cardId);
    const remaining = cards.filter((c) => c.id !== cardId);
    if (remaining.length > 0 && !remaining.some((c) => c.isDefault)) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    setCards(remaining);
    if (editingCardId === cardId) {
      setEditingCardId(null);
    }
    showToast(
      target
        ? `Cardul ${formatCardDisplay(target.brand, target.last4)} a fost șters.`
        : "Cardul a fost șters."
    );
  };

  const handleSetDefaultCard = (cardId: string) => {
    const chosen = cards.find((c) => c.id === cardId);
    setCards((prev) =>
      prev.map((c) => ({
        ...c,
        isDefault: c.id === cardId,
      }))
    );
    if (chosen) {
      const label = formatCardDisplay(chosen.brand, chosen.last4);
      setDonations((prev) =>
        prev.map((d) =>
          d.status === "active" || d.status === "paused"
            ? { ...d, cardLabel: label }
            : d
        )
      );
      showToast(`Cardul ${label} este acum cardul principal.`);
    }
  };

  return (
    <div className="detalii-donatie-page">
      <main className="detalii-donatie-container">
        <header className="detalii-header-row">
          <div>
            <span className="detalii-eyebrow">ADOPȚIE LA DISTANȚĂ &amp; PLĂȚI</span>
            <h1 className="detalii-title">
              Detalii donații, animale susținute &amp; carduri
            </h1>
            <p className="detalii-subtitle">
              Administrează animalele pe care le susții, metodele tale de plată și chitanțele fiscale.
            </p>
          </div>

          <div className="detalii-top-kpis">
            <div className="detalii-mini-kpi">
              <span className="mini-kpi-label">Activ lunar</span>
              <strong className="mini-kpi-value">{activeMonthlyTotal} RON/lună</strong>
            </div>

            <div className="detalii-mini-kpi">
              <span className="mini-kpi-label">Total donat</span>
              <strong className="mini-kpi-value is-green">{totalDonatedAll} RON</strong>
            </div>
          </div>
        </header>

        <nav className="detalii-tabs-bar" aria-label="Secțiuni detalii donații">
          <button
            type="button"
            onClick={() => setActiveTab("animals")}
            className={`detalii-tab-btn ${activeTab === "animals" ? "is-active" : ""}`}
          >
            1. Animalele susținute ({donations.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("cards")}
            className={`detalii-tab-btn ${activeTab === "cards" ? "is-active" : ""}`}
          >
            2. Metode de plată &amp; Carduri ({cards.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`detalii-tab-btn ${activeTab === "history" ? "is-active" : ""}`}
          >
            3. Istoric plăți &amp; Chitanțe ({donations.length})
          </button>
        </nav>

        {activeTab === "animals" && (
          <section className="detalii-animals-section">
            {donations.length === 0 ? (
              <div className="detalii-empty-card">
                <h2>Nu există încă donații înregistrate</h2>
                <p>
                  Poți alege un animal din catalog pentru a începe o donație lunară sau unică.
                </p>
                <button
                  type="button"
                  onClick={() => navigate("/catalog", { state: { adoptionType: "distanta" } })}
                  className="btn-brown-primary"
                >
                  Vezi animalele pentru adopție la distanță
                </button>
              </div>
            ) : (
              <div className="detalii-animals-grid">
                {donations.map((donation) => {
                  const isMonthly = donation.frequency === "monthly";
                  const isPaused = donation.status === "paused";
                  const isStopped = donation.status === "stopped";
                  const isEditing = editingDonationId === donation.id;

                  const cleanId = String(donation.animalId ?? "")
                    .replace(/^catalog-/, "")
                    .trim();
                  const dbAnimal =
                    dbAnimalsById[cleanId] ||
                    dbAnimalsById[String(donation.animalId)] ||
                    dbAnimalsById[`name:${donation.animalName.trim().toLowerCase()}`];

                  const resolvedImg = resolveDonationPhoto(dbAnimal, donation.animalImage);

                  const activeAmount = isEditing
                    ? Math.max(0, Number(draftAmountInput.replace(",", ".")) || 0)
                    : Number(donation.amount) || 0;

                  const breakdown = calculateDonationBreakdown(activeAmount);

                  const goal = Number(
                    dbAnimal?.monthlyGoal ??
                      dbAnimal?.necesarLunar ??
                      dbAnimal?.targetAmount ??
                      donation.monthlyGoal ??
                      0
                  );
                  const baseRaised = Number(
                    dbAnimal?.monthlyRaised ??
                      dbAnimal?.sumaStransa ??
                      dbAnimal?.currentAmount ??
                      donation.monthlyRaised ??
                      0
                  );
                  const raised = Math.max(0, baseRaised + (activeAmount - donation.amount));
                  const percent =
                    goal > 0
                      ? Math.min(100, Math.max(0, Math.round((raised / goal) * 100)))
                      : 0;

                  const detailsText =
                    donation.detailsLine ||
                    [
                      dbAnimal?.gender || dbAnimal?.sex,
                      dbAnimal?.age,
                      dbAnimal?.size ? `Talie ${String(dbAnimal.size).toLowerCase()}` : null,
                      dbAnimal?.shelter || donation.shelterName,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                  const descriptionText =
                    donation.description ||
                    dbAnimal?.description ||
                    dbAnimal?.descriere ||
                    "";

                  const topPillText = isMonthly
                    ? isPaused
                      ? `În pauză · ${activeAmount} RON/lună`
                      : isStopped
                        ? `Oprit · ${activeAmount} RON/lună`
                        : `Recurent · ${activeAmount} RON/lună`
                    : `Donație unică · ${activeAmount} RON`;

                  return (
                    <article key={donation.id} className="supported-animal-card">
                      <div className="supported-animal-media">
                        <img
                          src={resolvedImg}
                          alt={donation.animalName}
                          className="supported-animal-photo"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = dogIcon;
                          }}
                        />

                        <span
                          className={`supported-freq-badge ${
                            isPaused ? "is-paused" : isStopped ? "is-stopped" : ""
                          }`}
                        >
                          {topPillText}
                        </span>

                        <span className="supported-category-badge">
                          {donation.badgeLabel || dbAnimal?.specialNeed || "Adopție la distanță"}
                        </span>
                      </div>

                      <div className="supported-animal-body">
                        <h2 className="supported-animal-name">{donation.animalName}</h2>
                        <p className="supported-animal-meta">{detailsText}</p>

                        {descriptionText && (
                          <div className="supported-animal-note-box">
                            <p>{descriptionText}</p>
                          </div>
                        )}

                        {goal > 0 && (
                          <>
                            <div className="supported-goal-row">
                              <span>{percent}% din necesarul lunar acoperit</span>
                              <strong>
                                {raised} / {goal} RON
                              </strong>
                            </div>
                            <div className="supported-goal-track">
                              <div
                                className="supported-goal-fill"
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </>
                        )}

                        <div
                          className="supported-animal-note-box"
                          style={{ marginTop: "12px", background: "#FAF6EE" }}
                        >
                          <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: "12.5px" }}>
                            Transparența donației ({activeAmount} RON):
                          </p>
                          <div style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "12.5px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                              <span>Ajung efectiv la adăpost ({breakdown.shelterPct}%):</span>
                              <strong style={{ color: "#2D7A47" }}>
                                {breakdown.shelterAmount.toFixed(2)} RON
                              </strong>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                              <span>Comision platformă (3%):</span>
                              <strong>{breakdown.platformFee.toFixed(2)} RON</strong>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                              <span>Procesator plăți Netopia (1.19% + 0.30 lei):</span>
                              <strong>{breakdown.netopiaFee.toFixed(2)} RON</strong>
                            </div>
                          </div>
                        </div>

                        {(() => {
                          const animalNewsList =
                            donorNewsByAnimal[cleanId] ||
                            donorNewsByAnimal[String(donation.animalId)] ||
                            donorNewsByAnimal[String(dbAnimal?.id ?? "")] ||
                            [];
                          if (animalNewsList.length === 0) return null;

                          return (
                            <div
                              className="supported-animal-note-box"
                              style={{ marginTop: "10px", background: "#F4F8F5", borderLeft: "3px solid #2D7A47" }}
                            >
                              <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: "12.5px", color: "#1E5631" }}>
                                Noutăți de la adăpost:
                              </p>
                              {animalNewsList.map((entry, idx) => (
                                <div key={entry?.id ?? idx} style={{ marginBottom: idx < animalNewsList.length - 1 ? "6px" : 0 }}>
                                  <p style={{ margin: 0, fontSize: "12.5px" }}>
                                    {entry?.mesaj || entry?.continut || entry?.update || ""}
                                  </p>
                                  {(entry?.dataActualizare || entry?.data_actualizare || entry?.createdAt) && (
                                    <small style={{ color: "#5A655E", fontSize: "11px" }}>
                                      {new Date(
                                        entry?.dataActualizare || entry?.data_actualizare || entry?.createdAt
                                      ).toLocaleDateString("ro-RO")}
                                    </small>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}

                        <hr className="supported-divider" />

                        <div className="supported-meta-lines">
                          {isMonthly ? (
                            <div className="supported-meta-line">
                              <span>Următoarea debitare:</span>
                              <strong>
                                {isStopped ? "Oprit" : donation.nextPaymentDate || "—"}
                              </strong>
                            </div>
                          ) : (
                            <div className="supported-meta-line">
                              <span>Tip contribuție:</span>
                              <strong>O singură dată ({activeAmount} RON)</strong>
                            </div>
                          )}

                          <div className="supported-meta-line">
                            <span>Card asociat:</span>
                            <strong>{donation.cardLabel || activeCardDisplay}</strong>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="modify-amount-panel">
                            <label className="modify-amount-label">
                              {isMonthly
                                ? `Noua sumă lunară pentru ${donation.animalName} (RON):`
                                : `Noua sumă unică pentru ${donation.animalName} (RON):`}
                            </label>

                            <div className="modify-presets-row">
                              {AMOUNT_PRESETS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setDraftAmountInput(String(preset))}
                                  className={`modify-preset-btn ${
                                    Number(draftAmountInput) === preset ? "is-selected" : ""
                                  }`}
                                >
                                  {preset} RON
                                </button>
                              ))}
                            </div>

                            <div className="modify-input-actions">
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={draftAmountInput}
                                onChange={(e) => setDraftAmountInput(e.target.value)}
                                className="modify-amount-input"
                                aria-label="Sumă nouă în RON"
                              />
                              <button
                                type="button"
                                onClick={() => saveModifiedAmount(donation.id)}
                                className="btn-save-amount"
                              >
                                Salvează
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditingAmount}
                                className="btn-cancel-amount"
                              >
                                Anulează
                              </button>
                            </div>
                          </div>
                        )}

                        <hr className="supported-divider" />

                        <div className="supported-card-actions">
                          <div className="supported-left-actions">
                            <button
                              type="button"
                              onClick={() =>
                                isEditing
                                  ? cancelEditingAmount()
                                  : startEditingAmount(donation)
                              }
                              className="btn-modify-amount"
                            >
                              Modifică suma
                            </button>

                            {isMonthly && !isStopped && (
                              <button
                                type="button"
                                onClick={() => handleTogglePauseOneMonth(donation.id)}
                                className="btn-pause-month"
                              >
                                {isPaused ? "▶ Reia donația" : "❚❚ Pauză 1 lună"}
                              </button>
                            )}
                          </div>

                          {!isStopped && (
                            <button
                              type="button"
                              onClick={() => handleStopPayment(donation.id)}
                              className="btn-stop-payment"
                            >
                              Oprește plata
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === "cards" && (
          <section className="detalii-panel-card">
            <div className="panel-card-header">
              <div>
                <h2 className="panel-card-title">Metode de plată &amp; Carduri salvate</h2>
                <p className="panel-card-desc">
                  Modifică datele cardului asociat donațiilor, setează un card principal sau șterge un card.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/plata-card", { state: { from: "detalii-donatie" } })}
                className="btn-brown-primary"
              >
                + Adaugă card nou
              </button>
            </div>

            {cards.length === 0 ? (
              <div className="panel-empty-box">
                <p>Nu ai niciun card salvat momentan.</p>
                <button
                  type="button"
                  onClick={() => navigate("/plata-card", { state: { from: "detalii-donatie" } })}
                  className="btn-brown-primary"
                >
                  Adaugă un card bancar
                </button>
              </div>
            ) : (
              <div className="cards-list-stack">
                {cards.map((card) => {
                  const isEditingThis = editingCardId === card.id;
                  return (
                    <div key={card.id} className="saved-card-item">
                      <div className="saved-card-main">
                        <div className="saved-card-top">
                          <strong className="saved-card-title">
                            {formatCardDisplay(card.brand, card.last4)}
                          </strong>
                          {card.isDefault && (
                            <span className="default-card-badge">Card principal</span>
                          )}
                        </div>
                        <p className="saved-card-meta">
                          Titular: {card.holder} · Expiră: {card.expiry}
                        </p>
                      </div>

                      {isEditingThis ? (
                        <div className="edit-card-inline-form">
                          <select
                            value={draftCardBrand}
                            onChange={(e) =>
                              setDraftCardBrand(
                                e.target.value as "Visa" | "Mastercard" | "Card"
                              )
                            }
                            className="card-inline-input"
                          >
                            <option value="Visa">Visa</option>
                            <option value="Mastercard">Mastercard</option>
                            <option value="Card">Card</option>
                          </select>

                          <input
                            type="text"
                            maxLength={4}
                            placeholder="Ultimele 4 cifre"
                            value={draftCardLast4}
                            onChange={(e) => setDraftCardLast4(e.target.value)}
                            className="card-inline-input card-inline-short"
                          />

                          <input
                            type="text"
                            placeholder="Nume titular"
                            value={draftCardHolder}
                            onChange={(e) => setDraftCardHolder(e.target.value)}
                            className="card-inline-input"
                          />

                          <input
                            type="text"
                            placeholder="LL/AA"
                            value={draftCardExpiry}
                            onChange={(e) => setDraftCardExpiry(e.target.value)}
                            className="card-inline-input card-inline-short"
                          />

                          <button
                            type="button"
                            onClick={() => saveEditedCard(card.id)}
                            className="btn-save-amount"
                          >
                            Salvează
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCardId(null)}
                            className="btn-cancel-amount"
                          >
                            Anulează
                          </button>
                        </div>
                      ) : (
                        <div className="saved-card-actions">
                          {!card.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultCard(card.id)}
                              className="btn-outline-action"
                            >
                              Setează principal
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => startEditingCard(card)}
                            className="btn-outline-action"
                          >
                            Modifică cardul
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCard(card.id)}
                            className="btn-delete-card"
                          >
                            Șterge cardul
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === "history" && (
          <section className="detalii-panel-card">
            <div className="panel-card-header">
              <div>
                <h2 className="panel-card-title">Istoric plăți &amp; Chitanțe</h2>
                <p className="panel-card-desc">
                  Evidența plăților efectuate și a chitanțelor aferente donațiilor tale.
                </p>
              </div>
            </div>

            {donations.length === 0 ? (
              <div className="panel-empty-box">
                <p>Nu există încă plăți în istoric.</p>
              </div>
            ) : (
              <div className="history-list-stack">
                {donations.map((item) => {
                  const breakdown = calculateDonationBreakdown(item.amount);
                  return (
                    <div key={item.id} className="history-row-card">
                      <div>
                        <div className="history-row-title">
                          <strong>{item.animalName}</strong>
                          <span>· {item.shelterName}</span>
                          <span className="history-receipt-code">
                            Chitanță: {item.receiptNumber || item.id}
                          </span>
                        </div>
                        <p className="history-row-sub">
                          {item.dateLabel || formatTodayFormatted()} ·{" "}
                          {item.frequency === "monthly" ? "Donație lunară" : "Donație unică"} ·{" "}
                          {item.cardLabel || activeCardDisplay}
                        </p>
                        <p className="history-row-sub">
                          Adăpost: {breakdown.shelterAmount.toFixed(2)} RON ({breakdown.shelterPct}%) · Platformă (3%):{" "}
                          {breakdown.platformFee.toFixed(2)} RON · Netopia: {breakdown.netopiaFee.toFixed(2)} RON
                        </p>
                      </div>

                      <div className="history-row-right">
                        <strong className="history-amount">
                          {item.totalDonated ?? item.amount} RON
                        </strong>
                        <span className="history-status-pill">
                          {item.status === "paused"
                            ? "În pauză"
                            : item.status === "stopped"
                              ? "Oprită"
                              : "Confirmată"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {toastMessage && (
        <div className="detalii-toast" role="status" aria-live="polite">
          <span className="detalii-toast-dot" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <Footer />
      <FloatingBtn />
    </div>
  );
}
