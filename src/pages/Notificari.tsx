import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { AnimalModal } from '../components/AnimalModal';
import dogIcon from '../assets/dog-icon.svg';
import { API_BASE_URL } from '../config';
import { CSRF_HEADER, useAuthSession } from '../useAuthSession';
import { useLanguage } from '../useLanguage';
import { useFavorites } from '../features/favorites';
import {
  fetchAllUserNotifications,
  readDismissedNotifIds,
  writeDismissedNotifIds,
  type NotificationCategory,
  type UnifiedNotificationItem,
} from '../utils/userNotifications';
import './Notificari.css';

type FilterTab = 'all' | NotificationCategory;

function formatAnimalForModal(animal: any) {
  return {
    ...animal,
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
        : [
            animal.imageUrl && animal.imageUrl.trim() !== ''
              ? animal.imageUrl
              : dogIcon,
          ],
    microchipped: animal.microchipped ?? true,
    petFriendly: animal.petFriendly ?? true,
    childFriendly: animal.childFriendly ?? false,
    noAllergies: animal.noAllergies ?? true,
  };
}

export default function Notificari() {
  const navigate = useNavigate();
  const { user, isCheckingSession, csrfToken } = useAuthSession();
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const favoritesHook = useFavorites() as any;
  const favoriteItems: any[] = Array.isArray(favoritesHook?.favorites)
    ? favoritesHook.favorites
    : Array.isArray(favoritesHook?.favoriteAnimals)
      ? favoritesHook.favoriteAnimals
      : [];
  const favoriteIdsList: string[] = Array.isArray(favoritesHook?.favoriteIds)
    ? favoritesHook.favoriteIds.map(String)
    : favoriteItems.map((f) => String(f?.id ?? f?.id_animal ?? f));

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [items, setItems] = useState<UnifiedNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnimalModal, setSelectedAnimalModal] = useState<any | null>(null);

  useEffect(() => {
    if (!user?.email) return;
    const controller = new AbortController();
    setLoading(true);

    fetchAllUserNotifications({
      email: user.email,
      lang: isEn ? 'en' : 'ro',
      favoriteIds: favoriteIdsList,
      signal: controller.signal,
    })
      .then((list) => {
        if (!controller.signal.aborted) {
          setItems(list);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [user?.email, isEn, favoriteIdsList.join(',')]);

  if (isCheckingSession) {
    return <div style={{ minHeight: '80vh', background: '#FDFBF7' }} />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const markSingleRead = (notif: UnifiedNotificationItem) => {
    const readIds = readDismissedNotifIds(user.email);
    readIds.add(notif.id);
    writeDismissedNotifIds(readIds, user.email);

    setItems((prev) =>
      prev.map((entry) =>
        entry.id === notif.id ? { ...entry, unread: false } : entry
      )
    );

    if (notif.isRemote && notif.remoteId) {
      fetch(`${API_BASE_URL}/api/notifications/${notif.remoteId}/read`, {
        method: 'PATCH',
        credentials: 'include',
        headers: csrfToken ? { [CSRF_HEADER]: csrfToken } : {},
      }).catch(() => {});
    }
  };

  const openAnimal = (rawAnimal: any) => {
    const formatted = formatAnimalForModal(rawAnimal);
    if (window.innerWidth <= 768 && formatted.id) {
      navigate(`/animal/${encodeURIComponent(String(formatted.id))}`, {
        state: { animal: formatted, from: 'notificari' },
      });
    } else {
      setSelectedAnimalModal(formatted);
    }
  };

  const handleOpenNotification = (notif: UnifiedNotificationItem) => {
    markSingleRead(notif);

    if (notif.actionPath) {
      const targetPath =
        notif.actionPath === '/detalii-donatie' ? '/adoptii-distanta' : notif.actionPath;
      navigate(targetPath, {
        state: {
          ...(notif.actionState || {}),
          ...(targetPath === '/adoptii-distanta' && !notif.actionState?.initialTab
            ? { initialTab: 'animals' }
            : {}),
          from: 'notificari',
        },
      });
      return;
    }

    if (notif.animalData) {
      openAnimal(notif.animalData);
      return;
    }

    if (notif.animalId) {
      fetch(`${API_BASE_URL}/api/animals/${encodeURIComponent(String(notif.animalId))}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) openAnimal(data);
        })
        .catch(() => {});
    }
  };

  const handleMarkAllRead = () => {
    const readIds = readDismissedNotifIds(user.email);
    for (const entry of items) {
      readIds.add(entry.id);
      if (entry.isRemote && entry.remoteId) {
        fetch(`${API_BASE_URL}/api/notifications/${entry.remoteId}/read`, {
          method: 'PATCH',
          credentials: 'include',
          headers: csrfToken ? { [CSRF_HEADER]: csrfToken } : {},
        }).catch(() => {});
      }
    }
    writeDismissedNotifIds(readIds, user.email);
    setItems((prev) => prev.map((entry) => ({ ...entry, unread: false })));
  };

  const physicalCount = items.filter((i) => i.category === 'physical').length;
  const distanceCount = items.filter((i) => i.category === 'distance').length;
  const favoritesCount = items.filter((i) => i.category === 'favorites').length;
  const unreadCount = items.filter((i) => i.unread).length;

  const filteredItems = items.filter((i) =>
    activeTab === 'all' ? true : i.category === activeTab
  );

  const categoryLabel = (cat: NotificationCategory) => {
    if (cat === 'physical') return isEn ? 'Physical adoption' : 'Adopție fizică';
    if (cat === 'distance')
      return isEn ? 'Distance & Donations' : 'Adopție la distanță & Donații';
    return isEn ? 'Favorites' : 'Favorite';
  };

  return (
    <>
      <div className="notificari-page">
        <main className="notificari-container">
          <span className="notificari-eyebrow">
            {isEn ? 'NOTIFICATIONS' : 'NOTIFICĂRI'}
          </span>
          <h1 className="notificari-title">
            {isEn
              ? `My notifications (${items.length})`
              : `Notificările mele (${items.length})`}
          </h1>
          <p className="notificari-subtitle">
            {isEn
              ? 'Track your physical adoption requests, distance donations, and updates about your favorite animals.'
              : 'Urmărește statusul cererilor de adopție fizică, al donațiilor la distanță și noutățile despre animalele favorite.'}
          </p>

          <div className="notificari-toolbar">
            <div className="notificari-tabs">
              <button
                type="button"
                className={`notificari-tab-btn ${activeTab === 'all' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                {isEn ? `All (${items.length})` : `Toate (${items.length})`}
              </button>

              <button
                type="button"
                className={`notificari-tab-btn ${activeTab === 'physical' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('physical')}
              >
                {isEn
                  ? `Physical adoption (${physicalCount})`
                  : `Adopție fizică (${physicalCount})`}
              </button>

              <button
                type="button"
                className={`notificari-tab-btn ${activeTab === 'distance' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('distance')}
              >
                {isEn
                  ? `Distance & Donations (${distanceCount})`
                  : `Adopție la distanță & Donații (${distanceCount})`}
              </button>

              <button
                type="button"
                className={`notificari-tab-btn ${activeTab === 'favorites' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('favorites')}
              >
                {isEn
                  ? `Favorites (${favoritesCount})`
                  : `Favorite (${favoritesCount})`}
              </button>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                className="notificari-mark-all-btn"
                onClick={handleMarkAllRead}
              >
                ✓ {isEn ? 'Mark all as read' : 'Marchează toate ca citite'}
              </button>
            )}
          </div>

          <section className="notificari-list-card">
            {loading ? (
              <div className="notificari-empty">
                {isEn ? 'Loading notifications...' : 'Se încarcă notificările...'}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="notificari-empty">
                {isEn
                  ? 'No notifications in this category.'
                  : 'Nu ai notificări în această categorie.'}
              </div>
            ) : (
              filteredItems.map((notif) => (
                <article
                  key={notif.id}
                  className={`notificari-row ${notif.unread ? 'is-unread' : ''}`}
                  onClick={() => markSingleRead(notif)}
                >
                  <div className="notificari-row-left">
                    <span
                      className={`notificari-dot ${notif.unread ? 'is-unread' : ''}`}
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="notificari-row-title">{notif.title}</h2>
                      <p className="notificari-row-desc">{notif.description}</p>
                      <span className="notificari-row-meta">
                        {categoryLabel(notif.category)} · {notif.timeLabel} · {notif.statusTag}
                      </span>
                    </div>
                  </div>

                  {notif.actionLabel && (
                    <div className="notificari-row-actions">
                      <button
                        type="button"
                        className="notificari-action-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenNotification(notif);
                        }}
                      >
                        {notif.actionLabel}
                      </button>
                    </div>
                  )}
                </article>
              ))
            )}
          </section>
        </main>
      </div>

      {selectedAnimalModal && (
        <AnimalModal
          animal={selectedAnimalModal}
          onClose={() => setSelectedAnimalModal(null)}
        />
      )}

      <Footer />
      <FloatingBtn />
    </>
  );
}