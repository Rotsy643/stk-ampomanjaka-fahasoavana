// Vérification des champs d'un événement de l'agenda
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const isDate = (d: string) => DATE.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);

export function readEvent(body: Record<string, unknown>) {
  const text = (v: unknown, max: number) => String(v || "").trim().slice(0, max);
  const title = text(body.title, 150);
  const date = text(body.date, 10);
  const end = text(body.end_date, 10) || date;
  const time = text(body.time, 5);
  if (!title) return { error: "Le titre est requis" };
  if (!isDate(date) || !isDate(end)) return { error: "Date non valide" };
  if (end < date) return { error: "La date de fin est avant la date de début" };
  if (time && !TIME.test(time)) return { error: "Heure non valide" };
  return { values: [title, date, end, time, text(body.location, 150), text(body.note, 1000)] };
}
