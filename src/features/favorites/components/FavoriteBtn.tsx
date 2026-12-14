import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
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

function isFemaleGender(gender?: string): boolean {
  if (!gender) return false;
  const g = gender.trim().toLowerCase();
  return g.startsWith('fem') || g === 'f';
}

export const FavoriteBtn: React.FC<FavoriteBtnProps> = ({
  animal,
  isLoggedIn,
}) => {
  const navigate = useNavigate();
  const { user, csrfToken } = useAuthSession();
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const { isFavorite, isToggling, toggleFavorite } = useFavorites();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [feedbackModal, setFeedbackModal] = useState<{
    type: 'added' | 'removed';
    animalName: string;
    isFemale: boolean;
  } | null>(null);

  const animalId = resolveFavoriteAnimalId(animal);
  const active = isFavorite(animalId);
  const toggling = isToggling(animalId);
  const authenticated = Boolean(user) && Boolean(csrfToken) && (isLoggedIn ?? true);

  useEffect(() => {
    if (!feedbackModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFeedbackModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [feedbackModal]);

  const ariaLabel = isEn
    ? active
      ? 'Remove from favorites'
      : 'Add to favorites'
    : active
      ? 'Scoate de la favorite'
      : 'Adaugă la favorite';

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const displayName =
      (animal.name || animal.nume || '').trim() ||
      (isEn ? 'this pet' : 'acest animăluț');
    const female = isFemaleGender(animal.gender || animal.sex);

    if (!authenticated) {
      setShowAuthModal(true);
      return;
    }

    if (!animalId || toggling) return;
    const wasActive = active;

    await toggleFavorite({
      ...animal,
      id: animalId,
    });

    setFeedbackModal({
      type: wasActive ? 'removed' : 'added',
      animalName: displayName,
      isFemale: female,
    });
  };

  const modalTitle = feedbackModal
    ? feedbackModal.type === 'added'
      ? isEn
        ? `You added ${feedbackModal.animalName} to favorites!`
        : feedbackModal.isFemale
          ? `Ai adăugat-o pe ${feedbackModal.animalName} la favorite!`
          : `L-ai adăugat pe ${feedbackModal.animalName} la favorite!`
      : isEn
        ? `You removed ${feedbackModal.animalName} from favorites`
        : feedbackModal.isFemale
          ? `Ai scos-o pe ${feedbackModal.animalName} de la favorite`
          : `L-ai scos pe ${feedbackModal.animalName} de la favorite`
    : '';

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

      {feedbackModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              e.stopPropagation();
              setFeedbackModal(null);
            }}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(43, 29, 20, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              zIndex: 2147483647,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'relative',
                backgroundColor: '#FFFDF8',
                borderRadius: '22px',
                padding: '32px 26px 28px',
                maxWidth: '370px',
                width: '100%',
                textAlign: 'center',
                boxShadow: '0 20px 50px rgba(43, 29, 20, 0.25)',
                color: '#3F2C20',
              }}
            >
              <button
                type="button"
                aria-label={isEn ? 'Close' : 'Închide'}
                onClick={(e) => {
                  e.stopPropagation();
                  setFeedbackModal(null);
                }}
                style={{
                  position: 'absolute',
                  top: '14px',
                  right: '14px',
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: '#EFECE4',
                  color: '#6E5D50',
                  fontSize: '16px',
                  lineHeight: 1,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ×
              </button>

              <div
                aria-hidden="true"
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  backgroundColor: '#D69E52',
                  margin: '0 auto 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg viewBox="0 0 24 24" width="26" height="26" fill="#3F2C20">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </div>

              <h2
                style={{
                  fontFamily: 'Georgia, serif',
                  fontSize: '20px',
                  fontWeight: 700,
                  lineHeight: 1.3,
                  color: '#3F2C20',
                  margin: '0 0 22px',
                }}
              >
                {modalTitle}
              </h2>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const isAdded = feedbackModal.type === 'added';
                  setFeedbackModal(null);
                  if (isAdded) {
                    navigate('/favorite');
                  }
                }}
                style={{
                  backgroundColor: '#3F2C20',
                  color: '#FFFDF8',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '11px 28px',
                  fontSize: '14.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  minWidth: '170px',
                }}
              >
                {feedbackModal.type === 'added'
                  ? isEn
                    ? 'View favorites'
                    : 'Vezi favorite'
                  : isEn
                    ? 'Close'
                    : 'Închide'}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default FavoriteBtn;