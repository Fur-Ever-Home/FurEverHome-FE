import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
/*Agnes*/
/*import React, { useState } from "react";*/
import { createPortal } from "react-dom";
import { useLanguage } from "../useLanguage";
import { useAuthSession } from "../useAuthSession";
import { translations, translateTemperament, translateColor } from "../translations";
import { addPendingIntent } from "../pendingIntent";
import { mockAnimals as animalsMock } from "../data/animalsMock";
import FavoriteBtn from "./FavoriteBtn";
import "./AnimalModal.css";
import AuthRequiredModal from "./AuthRequiredModal";
import dogIcon from "../assets/dog-icon.svg";

// Importuri pentru iconițele din folderul assets
import chipIcon from "../assets/chip.png";
import clockIcon from "../assets/clock.png";
import deparazitatIcon from "../assets/pill.png";
import dropIcon from "../assets/drop.png";
import leafIcon from "../assets/leaf.png";
import pawIcon from "../assets/paw.png";
import pillIcon from "../assets/pill.png";
import rulerIcon from "../assets/ruler.png";
import shieldIcon from "../assets/shield.png";
import smileIcon from "../assets/smile.png";

interface AnimalModalProps {
  animal: {
    id?: number | string;
    name: string;
    species: string;
    breed?: string;
    sex?: string;
    gender?: string;
    age: string | number;
    size: string;
    temperament?: string;
    color?: string;
    location?: string;
    shelter?: string;
    locationType?: string;
    status?: string;
    description?: string;
    images?: string[];
    imageUrl?: string;
    image?: string;
    vaccinated?: boolean;
    sterilized?: boolean;
    dewormed?: boolean;
    microchipped?: boolean;
    petFriendly?: boolean;
    childFriendly?: boolean;
    noAllergies?: boolean;
    /*Agnes*/

    descriptionRo?: string;
    descriptionEn?: string;
  };
  onClose: () => void;
  isDistanceMode?: boolean;
}

function hasStoredAuthSession(): boolean {
  try {
    const exactKeys = [
      "user",
      "authUser",
      "currentUser",
      "fureverhome_user",
      "fureverhome_session",
      "fureverhome_auth",
      "auth_user",
      "session",
      "token",
      "authToken",
      "accessToken",
    ];

    const storages = [localStorage, sessionStorage];

    for (const store of storages) {
      for (const key of exactKeys) {
        const val = store.getItem(key);
        if (val && val.trim() && val !== "null" && val !== "undefined" && val !== "{}") {
          return true;
        }
      }

      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (!key) continue;
        if (/user|auth|session|token|furever/i.test(key)) {
          const val = store.getItem(key);
          if (val && val.trim() && val !== "null" && val !== "undefined" && val !== "{}") {
            return true;
          }
        }
      }
    }
  } catch {
    // ignoră erorile de storage
  }
  return false;
}

export const AnimalModal: React.FC<AnimalModalProps> = ({ animal: initialAnimal, onClose, isDistanceMode }) => {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const t = translations[lang as keyof typeof translations] || translations.ro;

  // [Agnes] Pastram numele "animal" pentru datele complete aduse din backend
  const [animal, setAnimal] = useState(initialAnimal);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState("");

  // [Agnes] La deschiderea pop-up-ului, aducem toate pozele, fisa medicala si descrierile RO/EN
  useEffect(() => {
    setAnimal(initialAnimal);
    setCurrentImageIndex(0);

    if (!initialAnimal?.id) return;

    const currentLang = lang?.toLowerCase() === "en" ? "en" : "ro";

    fetch(`${API_BASE_URL}/api/animals/${initialAnimal.id}?lang=${currentLang}`)
      .then((res) => {
        if (!res.ok) throw new Error("Eroare la incarcarea detaliilor animalului");
        return res.json();
      })
      .then((data) => {
        setAnimal((prev) => ({ ...prev, ...data }));
      })
      .catch((err) => console.error("[Agnes] Eroare fetch detalii animal:", err));
  }, [initialAnimal, lang]);

  const { user } = useAuthSession();
  const isLoggedIn = Boolean(user) || hasStoredAuthSession();

  if (!animal) return null;

  // Preluăm lista de imagini (cu fallback la imageUrl/image dacă arrays lipsește)
  const imagesList: string[] =
    animal.images && animal.images.length > 0
      ? animal.images
      : [animal.imageUrl || animal.image || dogIcon];

  const getResolvedAnimalImage = () => {
    const mockMatch = (animalsMock as any[]).find(
      (item) =>
        (animal.id !== undefined && String(item?.id) === String(animal.id)) ||
        (animal.name &&
          String(item?.name || "").trim().toLowerCase() ===
            String(animal.name).trim().toLowerCase())
    );

    const candidates = [
      animal.imageUrl,
      animal.image,
      Array.isArray(animal.images) ? animal.images[0] : "",
      mockMatch?.imageUrl,
      mockMatch?.image,
      Array.isArray(mockMatch?.images) ? mockMatch.images[0] : "",
    ];

    const validUrl = candidates.find(
      (src) => typeof src === "string" && src.trim() !== "" && src !== dogIcon
    );

    return validUrl ? validUrl.trim() : "";
  };

  const handleNextImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentImageIndex((prev) => (prev + 1) % imagesList.length);
  };

  const handlePrevImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentImageIndex((prev) => (prev - 1 + imagesList.length) % imagesList.length);
  };

  // Funcție ajutătoare pentru traducerea speciei venite din baza de date
  const translateSpecies = (species: string) => {
    if (!species) return t.speciesOther || "Altele";
    const lower = species.toLowerCase();
    if (lower.includes("pis") || lower.includes("cat")) return t.speciesCat || "Pisică";
    if (lower.includes("cain") || lower.includes("dog") || lower.includes("câin")) return t.speciesDog || "Câine";
    if (lower.includes("iepur") || lower.includes("rabbit")) return t.speciesRabbit || "Iepure";
    if (lower.includes("papag") || lower.includes("parrot")) return t.speciesParrot || "Papagal";
    if (lower.includes("broasc") || lower.includes("turtle")) return t.speciesTurtle || "Broască țestoasă";
    if (lower.includes("alt") || lower.includes("other")) return t.speciesOther || "Other";
    return species;
  };

  const translateAge = (age: string | number) => {
    if (!age) return "";
    const str = String(age);
    if (lang?.toLowerCase() !== "en") return str;
    return str
      .replace(/\bani\b/gi, t.yearsOld || "years old")
      .replace(/\ban\b/gi, t.yearOld || "year old")
      .replace(/\bluni\b/gi, t.months || "months")
      .replace(/\blună\b|\bluna\b/gi, "month");
  };

  const translateSize = (size: string) => {
    if (!size) return "";
    const lower = size.toLowerCase();
    if (lower.includes("mic") || lower.includes("small")) return t.small || "Small";
    if (lower.includes("med")) return t.medium || "Medium";
    if (lower.includes("mar") || lower.includes("large")) return t.large || "Large";
    return size;
  };

  const translateLocationType = (locType?: string) => {
    const isEn = lang?.toLowerCase() === "en";
    const val = locType || "Centru";
    const lower = val.toLowerCase();

    if (lower.includes("foster")) {
      return "Foster";
    }
    if (
      lower.includes("centr") ||
      lower.includes("center") ||
      lower.includes("adapost") ||
      lower.includes("adăpost") ||
      lower.includes("shelter")
    ) {
      return isEn ? "Shelter" : "Centru";
    }
    return val;
  };

  const handleDonatieClick = () => {
    const animalId = animal.id ?? animal.name;
    const shelterName = animal.shelter || animal.location || "Fundația Sky";
    const resolvedImage = getResolvedAnimalImage();

    if (!isLoggedIn) {
      addPendingIntent("donation", {
        id: animalId,
        name: animal.name,
        shelter: shelterName,
        imageUrl: resolvedImage,
        images: resolvedImage ? [resolvedImage] : animal.images,
      });
      setAuthMessage(
        lang?.toLowerCase() === "en"
          ? `To donate for ${animal.name}, you need to be logged in`
          : `Dacă vrei să donezi pentru ${animal.name} trebuie să fii logat`
      );
      setIsAuthModalOpen(true);
      return;
    }

    const sexLabel =
      (animal.sex || animal.gender || "").toLowerCase().includes("masc") ||
      (animal.sex || animal.gender || "").toLowerCase().includes("male")
        ? "Mascul"
        : "Femelă";

    const detailsLine = `${sexLabel} · ${animal.age} · ${animal.size} · ${shelterName}`;
    const storyText =
      lang?.toLowerCase() === "en"
        ? animal.descriptionEn || animal.description
        : animal.descriptionRo || animal.description;

    const donationPayload = {
      id: `don-${String(animalId).toLowerCase()}`,
      animalId,
      animalName: animal.name,
      shelterName,
      animalImage: resolvedImage || dogIcon,
      detailsLine,
      description:
        storyText ||
        "Senior blând cu afecțiune cardiacă cronică — tratament zilnic și cazare încălzită.",
      badgeLabel: isDistanceMode ? "Cazare permanentă" : "Donație",
      amount: 50,
      currency: "RON",
      frequency: "monthly" as const,
      status: "active" as const,
      statusBadge: "Activă",
      monthlyGoal: 500,
      monthlyRaised: 100,
    };

    onClose();
    navigate("/plata-card", {
      state: {
        from: "catalog",
        animalId,
        animalName: animal.name,
        shelterName,
        animalImage: resolvedImage || dogIcon,
        amount: 50,
        frequency: "monthly",
        animal,
        donation: donationPayload,
      },
    });
  };

  const handleProgrameazaVizitaClick = () => {
    const animalId = animal.id ?? animal.name;
    const shelterName = animal.location || animal.shelter || "Adăpostul Lăbuțe din Copou";
    const resolvedImage = getResolvedAnimalImage();

    if (!isLoggedIn) {
      addPendingIntent("visit", {
        id: animalId,
        name: animal.name,
        shelter: shelterName,
        imageUrl: resolvedImage,
        images: resolvedImage ? [resolvedImage] : animal.images,
      });
      setAuthMessage(
        lang?.toLowerCase() === "en"
          ? `To schedule a visit with ${animal.name}, you need to be logged in`
          : `Pentru a programa o vizită alături de ${animal.name} trebuie să fii logat`
      );
      setIsAuthModalOpen(true);
      return;
    }

    addPendingIntent("visit", {
      id: animalId,
      name: animal.name,
      shelter: shelterName,
      imageUrl: resolvedImage,
      images: resolvedImage ? [resolvedImage] : animal.images,
    });

    onClose();
    navigate(`/formular-adoptie/${encodeURIComponent(String(animalId))}`, {
      state: { animal },
    });
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>

        {/* Buton X pentru MOBIL (Stânga sus) */}
        <button
          type="button"
          className="modal-close-btn mobile-only-left-close"
          onClick={onClose}
          aria-label="Închide"
        >
          ✕
        </button>

        {/* Buton X pentru DESKTOP (Dreapta sus) */}
        <button
          type="button"
          className="modal-close-btn desktop-only-close"
          onClick={onClose}
          aria-label="Închide"
        >
          ✕
        </button>

        <div className="modal-body-grid">
          {/* COLOANA STÂNGA: Galeria foto */}
          <div className="modal-gallery-section">
            <div className="main-image-container">
              {/* Inimioara de Favorite integrată peste poză */}
              <div className="gallery-favorite-wrapper">
                <FavoriteBtn animal={animal} isLoggedIn={isLoggedIn} />
              </div>

              {imagesList.length > 1 && (
                <>
                  <button type="button" className="gallery-arrow left" onClick={handlePrevImage}>‹</button>
                  <button type="button" className="gallery-arrow right" onClick={handleNextImage}>›</button>
                </>
              )}

              <img
                src={imagesList[currentImageIndex] || dogIcon}
                alt={animal.name}
                className="modal-main-img"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = dogIcon;
                }}
              />

              <div className="image-dots">
                {imagesList.map((_, idx) => (
                  <span
                    key={idx}
                    className={`dot ${idx === currentImageIndex ? "active" : ""}`}
                    onClick={() => setCurrentImageIndex(idx)}
                  />
                ))}
              </div>
            </div>

            <div className="thumbnails-row">
              {imagesList.map((img, idx) => (
                <img
                  key={idx}
                  src={img || dogIcon}
                  alt={`thumbnail-${idx}`}
                  className={`thumb ${idx === currentImageIndex ? "selected" : ""}`}
                  onClick={() => setCurrentImageIndex(idx)}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = dogIcon;
                  }}
                />
              ))}
            </div>
          </div>

          {/* COLOANA DREAPTA: Detalii animăluț */}
          <div className="modal-details-section">

            {/* Zona cu scroll pentru informații */}
            <div className="modal-details-scrollable">
              <h2 className="animal-name">{animal.name}</h2>

              {!isDistanceMode && (
                <span className="status-badge available">
                  {lang?.toLowerCase() === "en"
                    ? (animal.status?.toLowerCase().includes("rezerv") ? "Reserved" : animal.status?.toLowerCase().includes("adopt") ? "Adopted" : "Available")
                    : (animal.status || "Disponibil")}
                </span>
              )}

              <p className="location-info">
                <strong>{t.locationLabel || "Locație"}:</strong> {animal.location || animal.shelter || "Adăpostul Lăbuțe din Copou"}
              </p>
              <p className="location-info">
                <strong>{t.locationTypeLabel || "Tip locație"}:</strong> {translateLocationType(animal.locationType)}
              </p>

              <div className="details-columns-container">
                {/* Detalii cheie */}
                <div className="details-group">
                  <h3>{t.keyDetails || "Detalii cheie"}</h3>
                  <ul>
                    <li>
                      <img src={pawIcon} alt="species" className="detail-icon-img" />
                      <strong>{t.species || "Specie"}:</strong> {translateSpecies(animal.species)}
                    </li>
                    <li>
                      <img src={pawIcon} alt="sex" className="detail-icon-img" />
                      <strong>{t.sex || "Sex"}:</strong> {(animal.sex || animal.gender || '')?.toLowerCase().includes('masc') || (animal.sex || animal.gender || '')?.toLowerCase().includes('male') ? (t.male || "Mascul") : (t.female || "Femelă")}
                    </li>
                    <li>
                      <img src={clockIcon} alt="age" className="detail-icon-img" />
                      <strong>{t.age || "Vârstă"}:</strong> {translateAge(animal.age)}
                    </li>
                    <li>
                      <img src={rulerIcon} alt="size" className="detail-icon-img" />
                      <strong>{t.size || "Talie"}:</strong> {translateSize(animal.size)}
                    </li>
                    <li>
                      <img src={smileIcon} alt="temperament" className="detail-icon-img" />
                      <strong>{t.temperament || "Temperament"}:</strong> {translateTemperament(animal.temperament, lang)}
                    </li>
                    <li>
                      <img src={dropIcon} alt="color" className="detail-icon-img" />
                      <strong>{t.color || "Culoare"}:</strong> {translateColor(animal.color, lang)}
                    </li>
                  </ul>
                </div>

                {/* Sănătate & Compatibilitate */}
                <div className="details-group">
                  <h3>{t.healthAndCompatibility || "Sănătate & Compatibilitate"}</h3>
                  <ul>
                    <li>
                      <img src={pillIcon} alt="vaccinated" className="detail-icon-img" />
                      {t.vaccinated || "Vaccinat"}: <span className={animal.vaccinated !== false ? "yes" : "no"}>{animal.vaccinated !== false ? `✓ ${t.yes || "Da"}` : `✕ ${t.no || "Nu"}`}</span>
                    </li>
                    <li>
                      <img src={shieldIcon} alt="sterilized" className="detail-icon-img" />
                      {t.sterilized || "Sterilizat"}: <span className={animal.sterilized !== false ? "yes" : "no"}>{animal.sterilized !== false ? `✓ ${t.yes || "Da"}` : `✕ ${t.no || "Nu"}`}</span>
                    </li>
                    <li>
                      <img src={deparazitatIcon} alt="dewormed" className="detail-icon-img" />
                      {t.dewormed || "Deparazitat"}: <span className={animal.dewormed !== false ? "yes" : "no"}>{animal.dewormed !== false ? `✓ ${t.yes || "Da"}` : `✕ ${t.no || "Nu"}`}</span>
                    </li>
                    <li>
                      <img src={chipIcon} alt="microchipped" className="detail-icon-img" />
                      {t.microchipped || "Microcipat"}: <span className={animal.microchipped !== false ? "yes" : "no"}>{animal.microchipped !== false ? `✓ ${t.yes || "Da"}` : `✕ ${t.no || "Nu"}`}</span>
                    </li>
                    <li>
                      <img src={pawIcon} alt="petFriendly" className="detail-icon-img" />
                      {t.petFriendly || "Pet friendly"}: <span className={animal.petFriendly !== false ? "yes" : "no"}>{animal.petFriendly !== false ? `✓ ${t.yes || "Da"}` : `✕ ${t.no || "Nu"}`}</span>
                    </li>
                    <li>
                      <img src={smileIcon} alt="childFriendly" className="detail-icon-img" />
                      {t.childFriendly || "Child friendly"}: <span className={animal.childFriendly !== false ? "yes" : "no"}>{animal.childFriendly !== false ? `✓ ${t.yes || "Da"}` : `✕ ${t.no || "Nu"}`}</span>
                    </li>
                    <li>
                      <img src={leafIcon} alt="noAllergies" className="detail-icon-img" />
                      {t.noAllergies || "Fără alergii"}: <span className={animal.noAllergies !== false ? "yes" : "no"}>{animal.noAllergies !== false ? `✓ ${t.yes || "Da"}` : `✕ ${t.no || "Nu"}`}</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* SECȚIUNE NOUĂ: Descriere și informații extra pentru scroll */}
              <div className="animal-description-section" style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #e8e2d8" }}>
                <h3 style={{ fontSize: "1.05rem", color: "#3F2C20", marginBottom: "8px" }}>
                  {lang?.toLowerCase() === "en" ? `${animal.name}'s Story` : `Povestea lui ${animal.name}`}
                </h3>
                <p style={{ fontSize: "0.92rem", lineHeight: "1.6", color: "#5d534a", marginBottom: isDistanceMode ? "0" : "14px", whiteSpace: "pre-line" }}>
                  {lang?.toLowerCase() === "en"
                    ? (animal.descriptionEn || animal.description || `${animal.name} is a gentle and lively soul eagerly waiting for a loving family.`)
                    : (animal.descriptionRo || animal.description || `${animal.name} este un suflet blând și plin de viață care așteaptă cu nerăbdare o familie iubitoare.`)}
                </p>

                {!isDistanceMode && (
                  <div style={{ backgroundColor: "#f7f3ed", padding: "12px 14px", borderRadius: "10px", fontSize: "0.88rem", color: "#5d534a" }}>
                    <strong style={{ color: "#3F2C20", display: "block", marginBottom: "4px" }}>
                      🐾 {lang?.toLowerCase() === "en" ? "Adoption process:" : "Procesul de adopție:"}
                    </strong>
                    {lang?.toLowerCase() === "en"
                      ? "Adoption is free and involves a short meet-and-greet visit at the center, followed by signing the adoption contract."
                      : "Adopția este gratuită și presupune o scurtă vizită de cunoaștere la centru, urmată de semnarea contractului de adopție."}
                  </div>
                )}
              </div>
            </div>

            {/* Secțiunea de butoane (fixă jos) */}
            <div className="modal-actions-container">

              {isDistanceMode ? (
                <button
                  type="button"
                  className="btn-schedule"
                  onClick={handleDonatieClick}
                  style={{
                    backgroundColor: "#A66E38",
                    color: "#FFFDF8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  <span style={{ fontSize: "14px", lineHeight: 1 }}>🤍</span>
                  {lang === "en" ? "Donate" : "Donează"}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-schedule"
                  onClick={handleProgrameazaVizitaClick}
                >
                  {t.scheduleVisit || (lang === "en" ? "Schedule a visit" : "Programează o vizită")}
                </button>
              )}

              <button
                type="button"
                className="btn-share"
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: animal.name,
                      text: `Vezi-l pe ${animal.name} pe FurEverHome!`,
                      url: window.location.href,
                    }).catch(() => {});
                  } else {
                    navigator.clipboard.writeText(window.location.href);
                    alert("Link-ul a fost copiat în clipboard!");
                  }
                }}
                title="Distribuie profilul"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                  <polyline points="16 6 12 2 8 6"></polyline>
                  <line x1="12" y1="2" x2="12" y2="15"></line>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        message={authMessage}
        buttonText={t.favModalLoginBtn}
      />
    </div>,
    document.body
  );
};

export default AnimalModal;