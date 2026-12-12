import { API_BASE_URL } from '../../config';
import { CSRF_HEADER } from '../../useAuthSession';
import { defaultSchedule, type CenterSchedule, type CenterVisitCalendar, type VisitHours } from './centerData';

const calendarUrl = `${API_BASE_URL}/api/shelter/me/calendar`;

type CalendarResponse = Omit<CenterVisitCalendar, 'schedule'> & {
  schedule: { hours: VisitHours; weekdays: number[] } | null;
};

export type CalendarChange =
  | { schedule: CenterSchedule }
  | { date: string; action: 'BLOCK' | 'REOPEN' | 'REGULAR' }
  | { date: string; action: 'SPECIAL'; hours: VisitHours };

async function readCalendar(response: Response): Promise<CenterVisitCalendar> {
  if (!response.ok) throw new Error(`Calendar request failed (${response.status})`);
  const { schedule, blockedDays, dayHours }: CalendarResponse = await response.json();
  return {
    schedule: schedule ? { ...schedule.hours, weekdays: schedule.weekdays } : defaultSchedule,
    blockedDays,
    dayHours,
  };
}

export async function fetchVisitCalendar(signal: AbortSignal) {
  return readCalendar(await fetch(calendarUrl, { credentials: 'include', signal }));
}

export async function saveVisitCalendar(change: CalendarChange, csrfToken: string | null) {
  let url = calendarUrl;
  let body: Record<string, unknown>;
  if ('schedule' in change) {
    const { weekdays, ...hours } = change.schedule;
    body = { hours, weekdays };
  } else {
    const { date, ...day } = change;
    url += `/${date}`;
    body = day;
  }
  return readCalendar(await fetch(url, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
    },
    body: JSON.stringify(body),
  }));
}
