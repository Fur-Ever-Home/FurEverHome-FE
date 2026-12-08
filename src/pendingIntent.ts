export type PendingActionType = 'visit' | 'donation';

export interface PendingIntent {
  id: string;
  type: PendingActionType;
  animalId: number | string;
  animalName: string;
  shelterName?: string;
  animalImage?: string;
  createdAt: number;
}

export interface PendingIntentAnimalInput {
  id: number | string;
  name: string;
  shelter?: string;
  location?: string;
  imageUrl?: string;
  image?: string;
  photo?: string;
  images?: string[];
}

const STORAGE_KEY = 'fureverhome_pending_intents';

function resolveAnimalImage(animal: PendingIntentAnimalInput): string {
  if (typeof animal.imageUrl === 'string' && animal.imageUrl.trim() !== '') {
    return animal.imageUrl.trim();
  }
  if (typeof animal.image === 'string' && animal.image.trim() !== '') {
    return animal.image.trim();
  }
  if (typeof animal.photo === 'string' && animal.photo.trim() !== '') {
    return animal.photo.trim();
  }
  if (Array.isArray(animal.images)) {
    const firstValid = animal.images.find((img) => typeof img === 'string' && img.trim() !== '');
    if (firstValid) return firstValid.trim();
  }
  return '';
}

function writePendingIntents(items: PendingIntent[]): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignorăm erorile de storage
  }
}

export function getPendingIntents(): PendingIntent[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addPendingIntent(
  type: PendingActionType,
  animal: PendingIntentAnimalInput
): PendingIntent[] {
  const current = getPendingIntents();
  const resolvedImage = resolveAnimalImage(animal);
  const resolvedShelter = animal.shelter || animal.location || '';

  const existingIndex = current.findIndex(
    (item) => item.type === type && String(item.animalId) === String(animal.id)
  );

  if (existingIndex !== -1) {
    const existing = current[existingIndex];
    const updatedItem: PendingIntent = {
      ...existing,
      shelterName: existing.shelterName || resolvedShelter,
      animalImage: existing.animalImage || resolvedImage,
    };

    if (
      updatedItem.shelterName !== existing.shelterName ||
      updatedItem.animalImage !== existing.animalImage
    ) {
      const nextExisting = [...current];
      nextExisting[existingIndex] = updatedItem;
      writePendingIntents(nextExisting);
      return nextExisting;
    }

    return current;
  }

  const next: PendingIntent[] = [
    ...current,
    {
      id: `${type}-${animal.id}-${Date.now()}`,
      type,
      animalId: animal.id,
      animalName: animal.name,
      shelterName: resolvedShelter,
      animalImage: resolvedImage,
      createdAt: Date.now(),
    },
  ];

  writePendingIntents(next);
  return next;
}

export function clearDonationIntent(match?: {
  animalId?: string | number | null;
  animalName?: string | null;
}): PendingIntent[] {
  const current = getPendingIntents();
  const targetId = match?.animalId != null ? String(match.animalId).trim() : '';
  const targetName = match?.animalName ? String(match.animalName).trim().toLowerCase() : '';

  const next = current.filter((item) => {
    if (item.type !== 'donation') return true;
    if (!targetId && !targetName) return false;

    const sameId = targetId !== '' && String(item.animalId ?? '').trim() === targetId;
    const sameName =
      targetName !== '' &&
      String(item.animalName ?? '').trim().toLowerCase() === targetName;

    return !sameId && !sameName;
  });

  writePendingIntents(next);
  return next;
}