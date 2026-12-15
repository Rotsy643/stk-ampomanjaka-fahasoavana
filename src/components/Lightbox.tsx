"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

// Visualiseur plein écran : touche Échap pour fermer, flèches pour changer de photo
export default function Lightbox({ images, start, onClose }: { images: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const many = images.length > 1;
  const go = (d: number) => setI(n => (n + d + images.length) % images.length);

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (many && e.key === "ArrowLeft") go(-1);
      if (many && e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prevOverflow; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Photo en plein écran"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90"
      onClick={onClose}
      onTouchStart={e => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={e => {
        if (touchX.current === null || !many) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx > 0 ? -1 : 1);
        touchX.current = null;
      }}>
      <button ref={closeRef} onClick={onClose} aria-label="Fermer"
        className="absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] rounded-full bg-white/15 p-2 text-white hover:bg-white/25">
        <X size={22} />
      </button>
      {many && (
        <>
          <button onClick={e => { e.stopPropagation(); go(-1); }} aria-label="Photo précédente"
            className="absolute left-2 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"><ChevronLeft size={26} /></button>
          <button onClick={e => { e.stopPropagation(); go(1); }} aria-label="Photo suivante"
            className="absolute right-2 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"><ChevronRight size={26} /></button>
          <p className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] rounded-full bg-black/50 px-3 py-1 text-sm text-white">{i + 1} / {images.length}</p>
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={images[i]} alt="" onClick={e => e.stopPropagation()} className="max-h-[92vh] max-w-[96vw] object-contain" />
    </div>
  );
}
