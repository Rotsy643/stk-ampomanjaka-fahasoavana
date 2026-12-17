// Calendrier de la chorale : la répétition a lieu chaque samedi.
// Tout est calculé à l'heure de Madagascar (UTC+3), quel que soit l'endroit où tourne le serveur.
const OFFSET = 3 * 3600 * 1000;
const DAY = 86400000;
// La réponse est attendue avant vendredi 20h (4 h avant minuit, début du samedi)
export const DEADLINE_HOURS_BEFORE_SATURDAY = 4;

const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function nextSaturday(now = Date.now()): string {
  const local = new Date(now + OFFSET); // les champs UTC de cette date = l'heure de Madagascar
  const add = (6 - local.getUTCDay() + 7) % 7; // 0 si on est déjà samedi
  return ymd(new Date(local.getTime() + add * DAY));
}

export function isSaturday(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const t = Date.parse(date + "T00:00:00Z");
  return !Number.isNaN(t) && new Date(t).getUTCDay() === 6;
}

export function addDays(date: string, n: number): string {
  return ymd(new Date(Date.parse(date + "T00:00:00Z") + n * DAY));
}

// Instant limite de réponse pour un samedi donné
export function deadlineMs(saturday: string): number {
  return Date.parse(saturday + "T00:00:00Z") - OFFSET - DEADLINE_HOURS_BEFORE_SATURDAY * 3600 * 1000;
}

export function formatLong(date: string): string {
  return new Date(date + "T12:00:00Z").toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
}

export function formatDeadline(saturday: string): string {
  return new Date(deadlineMs(saturday)).toLocaleString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Indian/Antananarivo",
  }).replace(":", "h");
}
