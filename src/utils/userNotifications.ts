import { API_BASE_URL } from '../config';
import { getPendingIntents } from '../pendingIntent';

export type NotificationCategory = 'physical' | 'distance' | 'favorites';

export interface UnifiedNotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  timeLabel: string;
  statusTag: string;
  unread: boolean;
  actionLabel?: string;
  actionPath?: string;
  actionState?: Record<string, any>;
  animalId?: number | string;
  animalData?: any;
  isRemote?: boolean;
  remoteId?: string;
  sortTs?: number;
}

const READ_NOTIFS_KEY = 'fureverhome_read_notifications';
const DONATIONS_STORAGE_KEY = 'fureverhome_completed_donations';

export function readDismissedNotifIds(email?: string): Set<string> {
  try {
    const key = email ? `${READ_NOTIFS_KEY}_${email}` : READ_NOTIFS_KEY;
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

export function writeDismissedNotifIds(ids: Set<string>, email?: string): void {
  try {
    const key = email ? `${READ_NOTIFS_KEY}_${email}` : READ_NOTIFS_KEY;
    window.localStorage.setItem(key, JSON.stringify(Array.from(ids)));
    window.dispatchEvent(new Event('fureverhome:notifications-updated'));
  } catch {
    // ignore storage errors
  }
}

function readStoredDonations(): any[] {
  try {
    const raw =
      window.localStorage.getItem(DONATIONS_STORAGE_KEY) ||
      window.sessionStorage.getItem(DONATIONS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function fetchAllUserNotifications(options: {
  email: string;
  lang: 'ro' | 'en';
  favoriteIds?: string[];
  signal?: AbortSignal;
}): Promise<UnifiedNotificationItem[]> {
  const { email, lang, favoriteIds = [], signal } = options;
  const isEn = lang === 'en';
  const readIds = readDismissedNotifIds(email);

  const [remoteNotifs, allAnimals, adoptionRequests] = await Promise.all([
    fetch(`${API_BASE_URL}/api/notifications`, {
      credentials: 'include',
      signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []),
    fetch(`${API_BASE_URL}/api/animals`, { signal })
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []),
    fetch(`${API_BASE_URL}/api/adoption-requests`, {
      credentials: 'include',
      signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []),
  ]);

  if (signal?.aborted) return [];

  const animalsList = Array.isArray(allAnimals) ? allAnimals : [];
  const merged: UnifiedNotificationItem[] = [];

  // 1. Notificări din backend (/api/notifications) — cele mai noi primele
  if (Array.isArray(remoteNotifs)) {
    for (const n of remoteNotifs) {
      const remoteId = String(n.id);
      const notifId = `api-${remoteId}`;
      const rawAnimalId = n.animalId ?? n.animal_id;
      const matchedAnimal =
        rawAnimalId !== undefined && rawAnimalId !== null
          ? animalsList.find(
              (a) => String(a?.id ?? a?.id_animal ?? '') === String(rawAnimalId)
            )
          : null;

      const titleLower = String(n.titlu ?? '').toLowerCase();
      const category: NotificationCategory =
        n.sursa === 'notificari_animale'
          ? 'favorites'
          : titleLower.includes('noutate') || titleLower.includes('dona')
            ? 'distance'
            : 'physical';

      const statusTag =
        category === 'favorites'
          ? isEn ? 'Favorite' : 'Favorit'
          : category === 'distance'
            ? isEn ? 'Donor update' : 'Noutate donator'
            : isEn ? 'Adoption' : 'Adopție';

      const parsedTs = n.createdAt ? new Date(n.createdAt).getTime() : Number(remoteId) || 0;

      merged.push({
        id: notifId,
        category,
        title: n.titlu || (isEn ? 'Notification' : 'Notificare'),
        description: n.mesaj || '',
        timeLabel: n.createdAt ? String(n.createdAt).slice(0, 10) : (isEn ? 'Recent' : 'Recent'),
        statusTag,
        unread: !n.citita,
        actionLabel:
          matchedAnimal || rawAnimalId
            ? (isEn ? 'View animal' : 'Vezi animal')
            : category === 'distance'
              ? (isEn ? 'View remote adoptions' : 'Vezi adopții la distanță')
              : (isEn ? 'View requests' : 'Vezi cereri'),
        actionPath:
          matchedAnimal || rawAnimalId
            ? undefined
            : category === 'distance'
              ? '/adoptii-distanta'
              : '/cereri-adoptie',
        actionState:
          category === 'distance' && !matchedAnimal && !rawAnimalId
            ? { initialTab: 'animals' }
            : undefined,
        animalId: rawAnimalId,
        animalData: matchedAnimal,
        isRemote: true,
        remoteId,
        sortTs: Number.isFinite(parsedTs) ? parsedTs : 0,
      });
    }
  }

  // 2. Cereri adopție fizică (în analiză / aprobată / respinsă-anulată / finalizată)
  if (Array.isArray(adoptionRequests)) {
    for (const req of adoptionRequests) {
      const reqId = String(req.id ?? req.idCerere ?? '');
      if (!reqId) continue;

      const animalName =
        req.animalName || req.animal_nume || (isEn ? 'the animal' : 'animalul ales');
      const shelterName =
        req.shelterName || req.adapost_nume || (isEn ? 'Shelter' : 'Adăpost');
      const rawStatus = String(req.status ?? 'in_review').toLowerCase().trim();
      const submittedDate = req.submittedDate || req.data_trimitere || '';
      const visitDate = req.visitDate || req.data_vizita || '';
      const visitTime = req.visitTime || req.ora_vizita || '';
      const visitSlot =
        req.proposedVisit ||
        [visitDate, visitTime].filter(Boolean).join(', ');
      const reviewNote =
        req.approvedNote ||
        req.reviewNote ||
        req.observatii_status ||
        req.mesaj_adapost ||
        '';

      const notifId = `req-${reqId}-${rawStatus}`;
      const numReqId = Number(reqId) || 0;

      if (rawStatus === 'approved' || rawStatus === 'aprobat' || rawStatus === 'aprobata') {
        merged.push({
          id: notifId,
          category: 'physical',
          title: isEn
            ? `Adoption request for ${animalName} approved`
            : `Cererea de adopție pentru ${animalName} a fost aprobată`,
          description:
            reviewNote ||
            (isEn
              ? `Your adoption request for ${animalName} (${shelterName}) has been approved${visitSlot ? ` · Visit: ${visitSlot}` : ''}.`
              : `Cererea ta de adopție pentru ${animalName} (${shelterName}) a fost aprobată${visitSlot ? ` · Vizită: ${visitSlot}` : ''}.`),
          timeLabel: submittedDate || (isEn ? 'Approved' : 'Aprobată'),
          statusTag: isEn ? 'Approved' : 'Aprobată',
          unread: !readIds.has(notifId),
          actionLabel: isEn ? 'View details' : 'Vezi detalii',
          actionPath: `/detalii-cerere/${encodeURIComponent(reqId)}`,
          sortTs: numReqId,
        });
      } else if (
        rawStatus === 'rejected' ||
        rawStatus === 'respins' ||
        rawStatus === 'respinsa' ||
        rawStatus === 'cancelled' ||
        rawStatus === 'anulata'
      ) {
        const isRejected = rawStatus.startsWith('respin') || rawStatus === 'rejected';
        merged.push({
          id: notifId,
          category: 'physical',
          title: isRejected
            ? isEn
              ? `Adoption request for ${animalName} was declined`
              : `Cererea de adopție pentru ${animalName} a fost respinsă`
            : isEn
              ? `Adoption request for ${animalName} was cancelled`
              : `Cererea de adopție pentru ${animalName} a fost anulată`,
          description:
            reviewNote ||
            (isRejected
              ? isEn
                ? `The shelter (${shelterName}) could not approve your request for ${animalName}.`
                : `Adăpostul (${shelterName}) nu a putut aproba cererea pentru ${animalName}.`
              : isEn
                ? `Your adoption request for ${animalName} (${shelterName}) was cancelled.`
                : `Cererea ta de adopție pentru ${animalName} (${shelterName}) a fost anulată.`),
          timeLabel: submittedDate || (isEn ? 'Status updated' : 'Status actualizat'),
          statusTag: isRejected
            ? isEn
              ? 'Declined'
              : 'Respinsă'
            : isEn
              ? 'Cancelled'
              : 'Anulată',
          unread: !readIds.has(notifId),
          actionLabel: isEn ? 'View details' : 'Vezi detalii',
          actionPath: `/detalii-cerere/${encodeURIComponent(reqId)}`,
          sortTs: numReqId,
        });
      } else if (rawStatus === 'completed' || rawStatus === 'finalizata') {
        const isNotAdopted = /neadopt|fără adopție|fara adoptie|not adopted/i.test(reviewNote);
        merged.push({
          id: notifId,
          category: 'physical',
          title: isNotAdopted
            ? isEn
              ? `Completed - Not adopted — ${animalName}`
              : `Finalizată - Neadoptat — ${animalName}`
            : isEn
              ? `Completed - Adopted — ${animalName}`
              : `Finalizată - Adoptat — ${animalName}`,
          description: isNotAdopted
            ? isEn
              ? `The adoption process for ${animalName} (${shelterName}) ended without adoption.`
              : `Procesul de adopție pentru ${animalName} (${shelterName}) s-a încheiat fără adopție.`
            : isEn
              ? `Congratulations! The adoption process for ${animalName} (${shelterName}) is complete.`
              : `Felicitări! Procesul de adopție pentru ${animalName} (${shelterName}) a fost finalizat.`,
          timeLabel: submittedDate || (isEn ? 'Completed' : 'Finalizată'),
          statusTag: isNotAdopted
            ? isEn
              ? 'Completed - Not adopted'
              : 'Finalizată - Neadoptat'
            : isEn
              ? 'Completed - Adopted'
              : 'Finalizată - Adoptat',
          unread: !readIds.has(notifId),
          actionLabel: isEn ? 'View details' : 'Vezi detalii',
          actionPath: `/detalii-cerere/${encodeURIComponent(reqId)}`,
          sortTs: numReqId,
        });
      } else {
        merged.push({
          id: notifId,
          category: 'physical',
          title: isEn
            ? `Adoption request in review — ${animalName}`
            : `Cerere de adopție în analiză — ${animalName}`,
          description:
            reviewNote ||
            (isEn
              ? `Your pre-adoption request for ${animalName} (${shelterName}) is currently under review.`
              : `Cererea ta de pre-adopție pentru ${animalName} (${shelterName}) este în analiză la adăpost.`),
          timeLabel: submittedDate || (isEn ? 'In review' : 'În analiză'),
          statusTag: isEn ? 'In review' : 'În analiză',
          unread: !readIds.has(notifId),
          actionLabel: isEn ? 'View details' : 'Vezi detalii',
          actionPath: `/detalii-cerere/${encodeURIComponent(reqId)}`,
          sortTs: numReqId,
        });
      }
    }
  }

  // 3. Donații & adopții la distanță (toate duc la /adoptii-distanta)
  const completedDonations = readStoredDonations();
  for (const don of completedDonations) {
    const donId = String(don.id || don.receiptNumber || '');
    if (!donId) continue;

    const animalName = don.animalName || 'Animal';
    const shelterName = don.shelterName || (isEn ? 'Partner shelter' : 'Adăpost partener');
    const amount = Number(don.amount) || 0;
    const isMonthly = don.frequency === 'monthly';
    const status = String(don.status || 'active');
    const notifId = `don-${donId}-${status}`;

    if (status === 'cancelled' || status === 'stopped') {
      merged.push({
        id: notifId,
        category: 'distance',
        title: isEn
          ? `Distance support stopped — ${animalName}`
          : `Susținere oprită — ${animalName}`,
        description: isEn
          ? `Recurring support for ${animalName} (${shelterName}) has been stopped.`
          : `Susținerea pentru ${animalName} (${shelterName}) a fost oprită. Chitanțele rămân în istoric.`,
        timeLabel: don.stoppedDate || (isEn ? 'Stopped' : 'Oprită'),
        statusTag: isEn ? 'Stopped' : 'Oprită',
        unread: !readIds.has(notifId),
        actionLabel: isEn ? 'View history' : 'Vezi istoric',
        actionPath: '/adoptii-distanta',
        actionState: { initialTab: 'history' },
      });
    } else if (status === 'paused') {
      merged.push({
        id: notifId,
        category: 'distance',
        title: isEn
          ? `Donation paused (1 month) — ${animalName}`
          : `Donație pusă pe pauză — ${animalName}`,
        description: isEn
          ? `Monthly donation of ${amount} RON for ${animalName} (${shelterName}) is paused for 1 month.`
          : `Donația lunară de ${amount} RON pentru ${animalName} (${shelterName}) este în pauză timp de 1 lună.`,
        timeLabel: don.nextPaymentDate || (isEn ? 'Paused' : 'În pauză'),
        statusTag: isEn ? 'Paused' : 'În pauză',
        unread: !readIds.has(notifId),
        actionLabel: isEn ? 'Manage' : 'Gestionează',
        actionPath: '/adoptii-distanta',
        actionState: { initialTab: 'animals' },
      });
    } else {
      merged.push({
        id: notifId,
        category: 'distance',
        title: isMonthly
          ? isEn
            ? `Distance adoption confirmed — ${animalName}`
            : `Donație lunară confirmată — ${animalName}`
          : isEn
            ? `Donation confirmed — ${animalName}`
            : `Donație confirmată — ${animalName}`,
        description: isMonthly
          ? isEn
            ? `Your recurring support of ${amount} RON/month for ${animalName} (${shelterName}) is active.`
            : `Plata recurentă de ${amount} RON/lună pentru ${animalName} (${shelterName}) a fost confirmată cu succes.`
          : isEn
            ? `Your one-time donation of ${amount} RON for ${animalName} (${shelterName}) was confirmed.`
            : `Donația ta unică de ${amount} RON pentru ${animalName} (${shelterName}) a fost confirmată cu succes.`,
        timeLabel: don.dateLabel || (isEn ? 'Confirmed' : 'Confirmată'),
        statusTag: isEn ? 'Confirmed' : 'Confirmată',
        unread: !readIds.has(notifId),
        actionLabel: isEn ? 'View details' : 'Vezi detalii',
        actionPath: '/adoptii-distanta',
        actionState: { initialTab: 'animals' },
      });
    }
  }

  const donationIntents = getPendingIntents().filter((i) => i.type === 'donation');
  donationIntents.forEach((intent, idx) => {
    const animalName = intent.animalName || 'Animal';
    const notifId = `don-intent-${intent.animalId ?? animalName}-${idx}`;
    merged.push({
      id: notifId,
      category: 'distance',
      title: isEn
        ? `Unfinished donation — ${animalName}`
        : `Donație nefinalizată — ${animalName}`,
      description: isEn
        ? `Complete your payment to support ${animalName}${intent.shelterName ? ` (${intent.shelterName})` : ''}.`
        : `Finalizează plata pentru a-l susține pe ${animalName}${intent.shelterName ? ` (${intent.shelterName})` : ''}.`,
      timeLabel: isEn ? 'Action needed' : 'Necesită finalizare',
      statusTag: isEn ? 'Pending' : 'Nefinalizată',
      unread: !readIds.has(notifId),
      actionLabel: isEn ? 'Continue' : 'Continuă plata',
      actionPath: '/plata-card',
      actionState: {
        animalId: intent.animalId,
        animalName: intent.animalName,
        shelterName: intent.shelterName,
        animalImage: intent.animalImage,
      },
    });
  });

  // 4. Verificare live: animale din Favorite care au status Rezervat / Adoptat
  const favIdSet = new Set(favoriteIds.filter(Boolean));
  if (favIdSet.size > 0 && animalsList.length > 0) {
    for (const animal of animalsList) {
      const aId = String(animal?.id ?? animal?.id_animal ?? '');
      if (!aId || !favIdSet.has(aId)) continue;

      const statusLower = String(animal?.status ?? '').toLowerCase().trim();
      const isReserved =
        statusLower.includes('rezervat') || statusLower.includes('reserved');
      const isAdopted =
        statusLower.includes('adoptat') || statusLower.includes('adopted');

      if (!isReserved && !isAdopted) continue;

      const animalName = animal?.name || 'Animalul';
      const shelterName = animal?.shelter ? ` (${animal.shelter})` : '';
      const synthId = `fav-${aId}-${isReserved ? 'reserved' : 'adopted'}`;

      const alreadyFromApi = merged.some(
        (m) =>
          m.category === 'favorites' &&
          (String(m.animalId ?? '') === aId ||
            m.description.toLowerCase().includes(animalName.toLowerCase()))
      );
      if (alreadyFromApi) continue;

      merged.push({
        id: synthId,
        category: 'favorites',
        title: isReserved
          ? isEn
            ? `${animalName} has been reserved`
            : `${animalName} a fost rezervat`
          : isEn
            ? `${animalName} has been adopted`
            : `${animalName} a fost adoptat`,
        description: isReserved
          ? isEn
            ? `One of your favorite animals${shelterName} is currently reserved for adoption.`
            : `Unul dintre animalele tale favorite${shelterName} este momentan rezervat pentru adopție.`
          : isEn
            ? `Good news! One of your favorite animals${shelterName} found a home.`
            : `Vești bune! Unul dintre animalele tale favorite${shelterName} și-a găsit o casă.`,
        timeLabel: isEn ? 'Status updated' : 'Status actualizat',
        statusTag: isEn ? 'Favorite' : 'Favorit',
        unread: !readIds.has(synthId),
        actionLabel: isEn ? 'View animal' : 'Vezi animal',
        animalId: aId,
        animalData: animal,
        isRemote: false,
      });
    }
  }

  return merged.sort((a, b) => (b.sortTs ?? 0) - (a.sortTs ?? 0));
}