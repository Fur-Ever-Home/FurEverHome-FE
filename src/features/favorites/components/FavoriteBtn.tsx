import React, { useState } from 'react';
import FavoriteAuthModal from './FavoriteAuthModal';
import { useAuthSession } from '../../../useAuthSession';
import { useLanguage } from '../../../useLanguage';
import { useFavorites } from '../context/FavoritesContext';
import { resolveFavoriteAnimalId } from '../services/favoritesApi';
import type { FavoriteAnimal } from '../types/favorite.types';
import './FavoriteBtn.css';

interface FavoriteBtnProps {
  animal: FavoriteAnimal;
  isLoggedIn?: boolean;
}

export const FavoriteBtn: React.FC<FavoriteBtnProps> = ({
  animal,
  isLoggedIn,
}) => {
  const { user, csrfToken } = useAuthSession();
  const { lang } = useLanguage();
  const { isFavorite, isToggling, toggleFavorite } = useFavorites();
  const [showAuthModal, setShowAuthModal] = useState(false);

  const animalId = resolveFavoriteAnimalId(animal);
  const active = isFavorite(animalId);
  const toggling = isToggling(animalId);
  const authenticated = Boolean(user) && Boolean(csrfToken) && (isLoggedIn ?? true);

  const ariaLabel =
    lang === 'en'
      ? active
        ? 'Remove from favorites'
        : 'Add to favorites'
      : active
        ? 'Scoate de la favorite'
        : 'Adaugă la favorite';

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!authenticated) {
      setShowAuthModal(true);
      return;
    }

    if (!animalId || toggling) return;
    await toggleFavorite({
      ...animal,
      id: animalId,
    });
  };

  return (
    <>
      <button
        type="button"
        className={`fav-card-btn ${active ? 'is-active' : ''}`}
        onClick={handleFavoriteClick}
        aria-label={ariaLabel}
        aria-pressed={active}
        title={ariaLabel}
        disabled={toggling}
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill={active ? '#e74c3c' : 'none'}
          stroke={active ? '#e74c3c' : '#3f2c20'}
          strokeWidth="2"
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </button>

      <FavoriteAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        animalName={animal.name || animal.nume || ''}
        gender={animal.gender || animal.sex}
      />
    </>
  );
};

export default FavoriteBtn;
