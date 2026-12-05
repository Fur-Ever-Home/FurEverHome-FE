import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import HeaderLogin from '../components/headerLogin';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { AnimalCard } from '../components/AnimalCard';
import { AnimalModal } from '../components/AnimalModal';
import { mockAnimals as animalsMock } from '../data/animalsMock';
import dogIcon from '../assets/dog-icon.svg';
import { useLanguage } from '../useLanguage';
import { panoulMeuTranslations } from '../panoulMeuTranslations';
import { useAuthSession } from '../useAuthSession';
import { API_BASE_URL } from '../config';
import './PanoulMeu.css';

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

type RequestStatus = 'pending' | 'approved' | 'rejected';

interface AdoptionRequestItem {
  id: number | string;
  animalName: string;
  shelterName: string;
  status: RequestStatus;
  // 1 = Trimis, 2 = În analiză, 3 = Vizită
  currentStep: 1 | 2 | 3;
}

export default function PanoulMeu() {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const p = panoulMeuTranslations[lang as keyof typeof panoulMeuTranslations] || panoulMeuTranslations.ro;
  const { user } = useAuthSession();

  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnimal, setSelectedAnimal] = useState<any | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  // Date utilizator (pregătite să vină din backend prin useAuthSession)
  const firstName =
    (user as any)?.firstName?.trim() ||
    user?.email?.split('@')[0] ||
    'Andrei';
  const city = (user as any)?.city?.trim() || 'Iași';

  // Contoarele din cardul maro (înlocuiește cu datele reale din backend / context)
  const activeRequestsCount = 1;
  const favoritesCount = 3;
  const profileCompletion = 100;

  // Cererile mele (stările și pașii sunt pregătiți pentru update din backend)
  const [adoptionRequests] = useState<AdoptionRequestItem[]>([
    {
      id: 1,
      animalName: 'Bruno',
      shelterName: 'Adăpostul Lăbuțe din Copou',
      status: 'pending', // 'pending' | 'approved' | 'rejected'
      currentStep: 2, // 1 = Trimis, 2 = În analiză, 3 = Vizită
    },
  ]);

  useEffect(() => {
    const url = `${API_BASE_URL}/api/animals?adoptionType=fizica&limit=10`;
    setLoading(true);
    fetch(url)
      .then((response) => response.json())
      .then((data) => {
        setAnimals(Array.isArray(data) ? data : (animalsMock as any[]));
        setLoading(false);
      })
      .catch(() => {
        setAnimals(animalsMock as any[]);
        setLoading(false);
      });
  }, []);

  const handleScroll = (direction: 'left' | 'right') => {
    if (carouselRef.current) {
      const scrollAmount = 280;
      carouselRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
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

  const getStatusLabel = (status: RequestStatus) => {
    if (status === 'approved') return p.statusApproved;
    if (status === 'rejected') return p.statusRejected;
    return p.statusPending;
  };

  const steps = [
    { stepNumber: 1 as const, label: p.stepSubmitted },
    { stepNumber: 2 as const, label: p.stepInReview },
    { stepNumber: 3 as const, label: p.stepVisit },
  ];

  return (
    <>
      <div className="panoul-meu-page">
        <HeaderLogin />

        <main className="panoul-meu-container">
          {/* Cardul maro de sus cu chenarele albe clicabile */}
          <section className="dashboard-hero-card">
            <span className="dashboard-eyebrow">{p.eyebrow}</span>
            <h1 className="dashboard-welcome">
              {p.welcomeBack}, {firstName}!
            </h1>
            <p className="dashboard-subtitle">{p.subtitle(city)}</p>

            <div className="dashboard-stats-grid">
              <Link to="/cereri-adoptie" className="dashboard-stat-box">
                <span className="stat-number">{activeRequestsCount}</span>
                <span className="stat-label">
                  {activeRequestsCount === 1
                    ? p.activeAdoptionRequestSingular
                    : p.activeAdoptionRequestsPlural}
                </span>
              </Link>

              <Link to="/favorite" className="dashboard-stat-box">
                <span className="stat-number">{favoritesCount}</span>
                <span className="stat-label">{p.favoriteAnimalsLabel}</span>
              </Link>

              <Link to="/profilul-meu" className="dashboard-stat-box">
                <span className="stat-number">{profileCompletion}%</span>
                <span className="stat-label">{p.profileCompletedLabel}</span>
                <div className="profile-progress-track">
                  <div
                    className="profile-progress-fill"
                    style={{ width: `${Math.min(100, Math.max(0, profileCompletion))}%` }}
                  />
                </div>
              </Link>
            </div>
          </section>

          {/* Secțiunea Cererile mele */}
          <section className="my-requests-section">
            <div className="section-header-row">
              <h2 className="section-heading">{p.myRequestsTitle}</h2>
              <Link to="/cereri-adoptie" className="view-all-link">
                {p.viewAllRequests}
              </Link>
            </div>

            {adoptionRequests.map((req) => {
              const isApproved = req.status === 'approved';
              const isRejected = req.status === 'rejected';
              const initial = req.animalName.charAt(0).toUpperCase();

              return (
                <div key={req.id} className="request-tracker-card">
                  <div className="request-card-top">
                    <div className="request-animal-info">
                      <div className="request-avatar">{initial}</div>
                      <div>
                        <h3 className="request-animal-name">{req.animalName}</h3>
                        <p className="request-shelter-name">{req.shelterName}</p>
                      </div>
                    </div>

                    <span
                      className={`request-status-badge ${
                        isApproved ? 'approved' : isRejected ? 'rejected' : 'pending'
                      }`}
                    >
                      {isApproved && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                      <span>{getStatusLabel(req.status)}</span>
                    </span>
                  </div>

                  {/* Bulinuțe care devin verzi în funcție de etapa / aprobare */}
                  <div className="request-stepper">
                    {steps.map((s, idx) => {
                      const isCompleted = isApproved || req.currentStep > s.stepNumber;
                      const isCurrent = !isApproved && req.currentStep === s.stepNumber;
                      const isGreen = isCompleted || isCurrent;

                      return (
                        <React.Fragment key={s.stepNumber}>
                          <div className="step-item">
                            <span className={`step-dot ${isGreen ? 'is-green' : ''}`}>
                              {isCompleted ? '✓' : s.stepNumber}
                            </span>
                            <span className={`step-label ${isGreen ? 'is-active' : ''}`}>
                              {s.label}
                            </span>
                          </div>

                          {idx < steps.length - 1 && (
                            <div
                              className={`step-connector ${
                                isApproved || req.currentStep > s.stepNumber ? 'is-green' : ''
                              }`}
                            />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Secțiunea Recomandări pentru tine */}
          <section className="recommendations-section">
            <div className="recommendations-header">
              <div>
                <h2 className="section-heading">{p.recommendationsTitle(city)}</h2>
                <p className="recommendations-subtitle">{p.recommendationsSubtitle(city)}</p>
              </div>

              <div className="recommendations-arrows">
                <button
                  type="button"
                  className="rec-arrow-btn"
                  aria-label={p.prevRecommendationsAria}
                  onClick={() => handleScroll('left')}
                >
                  &larr;
                </button>
                <button
                  type="button"
                  className="rec-arrow-btn dark"
                  aria-label={p.nextRecommendationsAria}
                  onClick={() => handleScroll('right')}
                >
                  &rarr;
                </button>
              </div>
            </div>

            <div className="recommendations-track" ref={carouselRef}>
              {loading ? (
                <p>Se încarcă...</p>
              ) : (
                animals.map((animal) => {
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
          </section>
        </main>
      </div>

      {selectedAnimal && (
        <AnimalModal animal={selectedAnimal} onClose={() => setSelectedAnimal(null)} />
      )}

      <Footer />
      <FloatingBtn />
    </>
  );
}