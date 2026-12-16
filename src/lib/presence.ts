// Texte « Vu à … » à partir de la date UTC enregistrée dans la base
export function lastSeen(value?: string | null) {
  if (!value) return "Hors ligne";
  const d = new Date(value.replace(" ", "T") + "Z");
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString()
    ? `Vu à ${time}`
    : `Vu le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} à ${time}`;
}
