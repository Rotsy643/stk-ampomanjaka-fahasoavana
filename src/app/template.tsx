import CoverHeader from "@/components/CoverHeader";
import NotificationPrompt from "@/components/NotificationPrompt";

// Enveloppe chaque page ; la bannière de couverture ne s'affiche que sur l'Accueil (voir CoverHeader)
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CoverHeader />
      <NotificationPrompt />
      {children}
    </>
  );
}
