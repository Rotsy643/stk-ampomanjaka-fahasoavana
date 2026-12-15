// Utilisé par le serveur et le middleware
export function getSecret() {
  const s = process.env.AUTH_SECRET;
  const faible = !s || s.length < 32 || s.startsWith("change-me");
  if (faible && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET manquant ou trop court (32 caractères minimum)");
  }
  return new TextEncoder().encode(s || "dev-secret-change-me");
}
