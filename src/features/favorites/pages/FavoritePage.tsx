import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../../../components/Footer';
import FloatingBtn from '../../../components/floating-btn';
import { AnimalCard } from '../../../components/AnimalCard';
import { AnimalModal } from '../../../components/AnimalModal';
import { API_BASE_URL } from '../../../config';
import { mockAnimals as animalsMock } from '../../../data/animalsMock';
import { useAuthSession } from '../../../useAuthSession';
import { useLanguage } from '../../../useLanguage';
import dogIcon from '../../../assets/dog-icon.svg';
import { useFavorites } from '../context/FavoritesContext';
import {
  normalizeFavoriteId,
  resolveFavoriteAnimalId,
} from '../services/favoritesApi';
import type { FavoriteAnimal } from '../types/favorite.types';
import './FavoritePage.css';

export const FavoritePage: React.FC = () => {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const { user, isCheckingSession } = useAuthSession();
  const { favoriteIds, favoriteAnimals, isLoadingFavorites, toggleFavorite } = useFavorites();

  const [catalogAnimals, setCatalogAnimals] = useState<FavoriteAnimal[]>([]);
  const [selectedAnimal, setSelectedAnimal] = useState<any | null>(null);
  const [removedToast, setRemovedToast] = useState<{
    message: string;
    animal: FavoriteAnimal;
  } | null>(null);
  const prevFavoritesRef = useRef<FavoriteAnimal[]>([]);
  const carouselTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || favoriteIds.length === 0) return;

    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/animals`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data)) {
          setCatalogAnimals(data);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [user, favoriteIds.length]);

  const resolvedFavorites = useMemo(() => {
    const byId = new Map<string, FavoriteAnimal>();

    (animalsMock as unknown as FavoriteAnimal[]).forEach((item) => {
      const id = resolveFavoriteAnimalId(item);
      if (id) byId.set(id, item);
    });

    favoriteAnimals.forEach((item) => {
      const id = resolveFavoriteAnimalId(item);
      if (id) byId.set(id, { ...(byId.get(id) || {}), ...item });
    });

    catalogAnimals.forEach((item) => {
      const id = resolveFavoriteAnimalId(item);
      if (id) byId.set(id, { ...(byId.get(id) || {}), ...item });
    });

    return favoriteIds
      .map((rawId) => {
        const id = normalizeFavoriteId(rawId);
        return byId.get(id);
      })
      .filter((item): item is FavoriteAnimal => {
        if (!item) return false;
        const st = String(item.status || '').trim().toLowerCase();
        return !st.includes('adopt');
      });
  }, [catalogAnimals, favoriteAnimals, favoriteIds]);

  useEffect(() => {
    const prevList = prevFavoritesRef.current;
    if (prevList.length > resolvedFavorites.length) {
      const currentIds = new Set(resolvedFavorites.map((a) => resolveFavoriteAnimalId(a)));
      const removed = prevList.find((a) => !currentIds.has(resolveFavoriteAnimalId(a)));
      if (removed) {
        const name = removed.name || (isEn ? 'The animal' : 'Animalul');
        setRemovedToast({
          message: isEn
            ? `${name} was removed from your favorites.`
            : `${name} a fost scos de la favorite.`,
          animal: removed,
        });
      }
    }
    prevFavoritesRef.current = resolvedFavorites;
  }, [resolvedFavorites, isEn]);

  useEffect(() => {
    if (!removedToast) return;
    const timer = window.setTimeout(() => setRemovedToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [removedToast]);

  const handleUndoRemove = async () => {
    if (!removedToast) return;
    const target = removedToast.animal;
    setRemovedToast(null);
    await toggleFavorite({
      ...target,
      id: resolveFavoriteAnimalId(target),
    });
  };

  const handleCarouselScroll = (direction: 'left' | 'right') => {
    if (!carouselTrackRef.current) return;
    carouselTrackRef.current.scrollBy({
      left: direction === 'left' ? -300 : 300,
      behavior: 'smooth',
    });
  };

  const handleCardClick = (animal: FavoriteAnimal) => {
    const animalId = resolveFavoriteAnimalId(animal);
    const isDistanceMode =
      Boolean(animal.isDistanceAdoption) ||
      Boolean(animal.adoptionType?.toLowerCase().includes('distanta'));

    const resolvedImg =
      (typeof animal.imageUrl === 'string' && animal.imageUrl.trim()) ||
      (typeof animal.image === 'string' && animal.image.trim()) ||
      dogIcon;

    const animalDataForModal = {
      ...animal,
      id: animal.id ?? animalId,
      breed: animal.breed || 'Rasă comună',
      sex: animal.gender || animal.sex || 'Femelă',
      age: animal.age || '1 an',
      size: animal.size || 'Medie',
      temperament: animal.temperament || 'Jucăuș',
      color: animal.color || 'Portocaliu',
      location: animal.shelter || animal.location || 'Centrul Casa lui Azor',
      locationType: animal.locationType || 'Centru',
      status: animal.status || 'Disponibil',
      images:
        Array.isArray(animal.images) && animal.images.length > 0
          ? animal.images
          : [resolvedImg],
      microchipped: animal.microchipped ?? true,
      petFriendly: animal.petFriendly ?? true,
      childFriendly: animal.childFriendly ?? false,
      noAllergies: animal.noAllergies ?? true,
    };

    if (window.innerWidth <= 768) {
      navigate(
        `/animal/${encodeURIComponent(animalId)}${isDistanceMode ? '?tip=la_distanta' : ''}`,
        {
          state: { animal: animalDataForModal, isDistanceMode, from: 'favorite' },
        }
      );
    } else {
      setSelectedAnimal(animalDataForModal);
    }
  };

  return (
    <>
      <div className="favorite-page">
        <main className="favorite-container">
          <header className="favorite-header">
            <span className="favorite-eyebrow">
              {isEn ? 'FAVORITES' : 'FAVORITE'}
            </span>
            <h1 className="favorite-title">
              {isEn
                ? `Your favorite animals (${resolvedFavorites.length})`
                : `Animalele tale favorite (${resolvedFavorites.length})`}
            </h1>
            <p className="favorite-subtitle">
              {isEn
                ? 'Animals saved by you. Click the heart icon to remove them from your list.'
                : 'Animalele salvate de tine. Apasă pe inimă ca să le scoți din listă.'}
            </p>
          </header>

          {removedToast && (
            <div className="favorite-removed-toast" role="status">
              <span>{removedToast.message}</span>
              <button
                type="button"
                className="favorite-undo-btn"
                onClick={handleUndoRemove}
              >
                {isEn ? 'Undo' : 'Anulează (Undo)'}
              </button>
            </div>
          )}

          {!isCheckingSession && !user ? (
            <div className="favorite-empty-card">
              <h2>
                {isEn
                  ? 'Sign in to view your favorite animals'
                  : 'Autentifică-te pentru a vedea animalele favorite'}
              </h2>
              <p>
                {isEn
                  ? 'Your saved favorites are linked to your account.'
                  : 'Animalele salvate la favorite sunt asociate contului tău.'}
              </p>
              <button
                type="button"
                className="favorite-cta-btn"
                onClick={() => navigate('/login')}
              >
                {isEn ? 'Go to Sign In' : 'Mergi la autentificare'}
              </button>
            </div>
          ) : isLoadingFavorites && resolvedFavorites.length === 0 ? (
            <p className="favorite-loading">
              {isEn ? 'Loading favorite animals...' : 'Se încarcă animalele favorite...'}
            </p>
          ) : resolvedFavorites.length === 0 ? (
            <div className="favorite-empty-card">
              <h2>
                {isEn
                  ? 'You have no favorite animals yet'
                  : 'Nu ai încă animale salvate la favorite'}
              </h2>
              <p>
                {isEn
                  ? 'Browse our available animals and click the heart icon on the ones you like.'
                  : 'Explorează animalele disponibile și apasă pe inimioară la cele care îți plac.'}
              </p>
              <button
                type="button"
                className="favorite-cta-btn"
                onClick={() => navigate('/catalog')}
              >
                {isEn ? 'Explore animals' : 'Explorează animalele'}
              </button>
            </div>
          ) : (
            <div className="favorite-carousel-wrapper">
              {resolvedFavorites.length > 1 && (
                <button
                  type="button"
                  className="favorite-mobile-arrow left"
                  onClick={() => handleCarouselScroll('left')}
                  aria-label={isEn ? 'Previous' : 'Anterior'}
                >
                  ‹
                </button>
              )}

              <div className="favorite-cards-grid" ref={carouselTrackRef}>
                {resolvedFavorites.map((animal) => {
                  const resolvedImg =
                    (typeof animal.imageUrl === 'string' &&
                      animal.imageUrl.trim()) ||
                    (typeof animal.image === 'string' && animal.image.trim()) ||
                    dogIcon;
                  const isDistanceMode =
                    Boolean(animal.isDistanceAdoption) ||
                    Boolean(
                      animal.adoptionType?.toLowerCase().includes('distanta')
                    );

                  return (
                    <div
                      key={resolveFavoriteAnimalId(animal)}
                      className="favorite-card-wrapper"
                      onClick={() => handleCardClick(animal)}
                      style={{ cursor: 'pointer' }}
                    >
                      <AnimalCard
                        animal={
                          {
                            ...animal,
                            age: animal.age ?? '1 an',
                            size: animal.size ?? 'Medie',
                            species: animal.species ?? 'Câine',
                            imageUrl: resolvedImg,
                            image: resolvedImg,
                          } as any
                        }
                        isDistanceMode={isDistanceMode}
                      />
                    </div>
                  );
                })}
              </div>

              {resolvedFavorites.length > 1 && (
                <button
                  type="button"
                  className="favorite-mobile-arrow right"
                  onClick={() => handleCarouselScroll('right')}
                  aria-label={isEn ? 'Next' : 'Următor'}
                >
                  ›
                </button>
              )}
            </div>
          )}
        </main>
      </div>

      {selectedAnimal && (
        <AnimalModal
          animal={selectedAnimal}
          onClose={() => setSelectedAnimal(null)}
          source="favorite"
          isDistanceMode={
            Boolean(selectedAnimal.isDistanceAdoption) ||
            Boolean(
              selectedAnimal.adoptionType?.toLowerCase().includes('distanta')
            )
          }
        />
      )}

      <Footer />
      <FloatingBtn />
    </>
  );
};

export default FavoritePage;