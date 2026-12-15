export default function Avatar({ name, src, size = 36 }: { name: string; src?: string; size?: number }) {
  const style = { width: size, height: size };
  if (src) return <img src={src} alt={name} style={style} className="shrink-0 rounded-full object-cover" />;
  return (
    <div style={style} className="flex shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
      {name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase()}
    </div>
  );
}
