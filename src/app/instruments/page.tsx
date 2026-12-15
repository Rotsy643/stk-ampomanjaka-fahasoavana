"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Music4, Timer, Play, Pause, Volume2 } from "lucide-react";

type AudioCtx = InstanceType<typeof window.AudioContext>;

const NOTE_FREQUENCIES: Record<string, number> = {
  Do: 261.63, "Do#": 277.18, Ré: 293.66, "Ré#": 311.13, Mi: 329.63,
  Fa: 349.23, "Fa#": 369.99, Sol: 392.00, "Sol#": 415.30,
  La: 440.00, "La#": 466.16, Si: 493.88, "Do'": 523.25,
};

const PIANO_KEYS = [
  { note: "Do", label: "C", type: "white" }, { note: "Do#", label: "C#", type: "black" },
  { note: "Ré", label: "D", type: "white" }, { note: "Ré#", label: "D#", type: "black" },
  { note: "Mi", label: "E", type: "white" }, { note: "Fa", label: "F", type: "white" },
  { note: "Fa#", label: "F#", type: "black" }, { note: "Sol", label: "G", type: "white" },
  { note: "Sol#", label: "G#", type: "black" }, { note: "La", label: "A", type: "white" },
  { note: "La#", label: "A#", type: "black" }, { note: "Si", label: "B", type: "white" }, { note: "Do'", label: "C'", type: "white" },
];

function useAudioEngine() {
  const ctxRef = useRef<AudioCtx | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const activeOsc = useRef<Map<string, OscillatorNode>>(new Map());
  const metronomeTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  function ensureCtx() {
    if (!ctxRef.current) {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = master;
    }
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return { ctx: ctxRef.current, master: masterRef.current! };
  }

  function playTone(freq: number, key: string, duration = 0.6, type: OscillatorType = "sine") {
    const { ctx, master } = ensureCtx();
    const existing = activeOsc.current.get(key);
    if (existing) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => activeOsc.current.delete(key);
    activeOsc.current.set(key, osc);
  }

  function playClick() {
    const { ctx, master } = ensureCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = 1000;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  }

  function startMetronome(bpm: number) {
    stopMetronome();
    playClick();
    metronomeTimer.current = setInterval(playClick, 60000 / bpm);
  }

  function stopMetronome() {
    if (metronomeTimer.current) {
      clearInterval(metronomeTimer.current);
      metronomeTimer.current = null;
    }
  }

  useEffect(() => () => stopMetronome(), []);

  return { playTone, startMetronome, stopMetronome, ensureCtx };
}

export default function InstrumentsPage() {
  const { playTone, startMetronome, stopMetronome } = useAudioEngine();
  const [tab, setTab] = useState<"diapason" | "piano" | "metronome">("diapason");
  const [diapason, setDiapason] = useState(440);
  const [playingNote, setPlayingNote] = useState<string | null>(null);
  const [bpm, setBpm] = useState(80);
  const [metroOn, setMetroOn] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const masterRef = useRef<GainNode | null>(null);

  function playDiapason(freq: number, label: string) {
    playTone(freq, `dia-${label}`, 2.0, "sine");
    setPlayingNote(label);
    setTimeout(() => setPlayingNote(null), 2000);
  }

  function toggleMetronome() {
    if (metroOn) {
      stopMetronome();
      setMetroOn(false);
    } else {
      startMetronome(bpm);
      setMetroOn(true);
    }
  }

  useEffect(() => {
    if (metroOn) startMetronome(bpm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm]);

  useEffect(() => () => stopMetronome(), [stopMetronome]);

  const TABS = [
    { id: "diapason", label: "Diapason", icon: AudioLines },
    { id: "piano", label: "Piano", icon: Music4 },
    { id: "metronome", label: "Métronome", icon: Timer },
  ] as const;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Instruments</h1>
        <p className="text-sm text-slate-400">Outils musicaux pour la chorale — sons générés par le navigateur</p>
      </div>

      <div className="grid grid-cols-3 rounded-xl bg-slate-200/60 p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${tab === id ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === "diapason" && (
        <div className="space-y-4">
          <div className="card p-6 text-center">
            <button
              onClick={() => playDiapason(diapason, "A")}
              className={`mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-400 text-white shadow-lg transition active:scale-95 ${playingNote === "A" ? "animate-pulse ring-4 ring-brand-200" : ""}`}>
              <div className="text-center">
                <AudioLines size={36} className="mx-auto" />
                <p className="mt-1 text-2xl font-bold">{diapason} Hz</p>
              </div>
            </button>
            <p className="mt-4 text-sm text-slate-500">Touchez le diapason pour entendre le La de référence</p>
            <input type="range" min={392} max={494} value={diapason} className="mt-4 w-full accent-brand-600"
              onChange={e => setDiapason(Number(e.target.value))} />
            <p className="text-xs text-slate-400">Ajustez la fréquence si votre diapason est à une autre hauteur</p>
          </div>

          <div className="card p-4">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Notes de référence</h2>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {Object.entries(NOTE_FREQUENCIES).map(([note, freq]) => (
                <button key={note} onClick={() => playDiapason(freq, note)}
                  className={`rounded-xl border border-slate-200 py-3 text-sm font-semibold transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 active:scale-95 ${playingNote === note ? "border-brand-500 bg-brand-50 text-brand-700" : "bg-white text-slate-700"}`}>
                  {note}<span className="block text-[10px] font-normal text-slate-400">{freq} Hz</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "piano" && (
        <div className="card overflow-hidden p-4">
          <p className="mb-4 text-sm text-slate-500">Une octave de piano, de Do à Do' : touchez les touches.</p>
          <div className="relative mx-auto flex h-52 w-full max-w-lg select-none">
            {PIANO_KEYS.filter(k => k.type === "white").map(k => (
              <button key={k.note}
                onPointerDown={() => playTone(NOTE_FREQUENCIES[k.note], `p-${k.note}`, 1.2, "triangle")}
                className="relative flex-1 rounded-b-lg border border-slate-300 keep-light bg-white pb-2 shadow-inner transition active:bg-brand-100">
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] font-bold text-slate-400">{k.label}</span>
              </button>
            ))}
            {PIANO_KEYS.filter(k => k.type === "black").map((k, i, arr) => {
              const whites = PIANO_KEYS.filter(w => w.type === "white");
              const whiteIdxBefore = whites.findIndex(w => PIANO_KEYS.indexOf(w) > PIANO_KEYS.indexOf(k));
              void i; void arr;
              return (
                <button key={k.note}
                  onPointerDown={() => playTone(NOTE_FREQUENCIES[k.note], `p-${k.note}`, 1.2, "triangle")}
                  className="absolute top-0 z-10 h-[60%] rounded-b-lg bg-slate-900 shadow-md transition active:bg-brand-500"
                  style={{
                    left: `calc(${(whiteIdxBefore / whites.length) * 100}% - ${(100 / whites.length) * 0.15}%)`,
                    width: `${(100 / whites.length) * 0.65}%`,
                  }}>
                  <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] font-bold text-white/60">{k.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === "metronome" && (
        <div className="card p-6 text-center">
          <button onClick={toggleMetronome}
            className={`mx-auto flex h-28 w-28 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 ${metroOn ? "bg-gradient-to-br from-rose-500 to-rose-400 animate-pulse" : "bg-gradient-to-br from-brand-500 to-brand-400"}`}>
            {metroOn ? <Pause size={34} /> : <Play size={34} className="ml-1" />}
          </button>
          <p className="mt-5 text-4xl font-extrabold text-slate-800">{bpm}<span className="text-base font-medium text-slate-400"> BPM</span></p>
          <input type="range" min={40} max={208} value={bpm} className="mx-auto mt-4 w-full max-w-sm accent-brand-600"
            onChange={e => setBpm(Number(e.target.value))} />
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {[60, 72, 80, 96, 120].map(v => (
              <button key={v} onClick={() => setBpm(v)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${bpm === v ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                {v}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
