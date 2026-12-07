/** A simple drawing of one of the eight moon phases (index 0 = new moon … 7 = waning crescent). */
export function MoonIcon({ index, size = 22, label }: { index: number; size?: number; label?: string }) {
  const r = 9;
  const paths = [
    "",
    `M11 2 A${r} ${r} 0 0 1 11 20 A6 ${r} 0 0 0 11 2 Z`,
    `M11 2 A${r} ${r} 0 0 1 11 20 Z`,
    `M11 2 A${r} ${r} 0 0 1 11 20 A6 ${r} 0 0 1 11 2 Z`,
    `M11 2 A${r} ${r} 0 0 1 11 20 A${r} ${r} 0 0 1 11 2 Z`,
    `M11 2 A${r} ${r} 0 0 0 11 20 A6 ${r} 0 0 0 11 2 Z`,
    `M11 2 A${r} ${r} 0 0 0 11 20 Z`,
    `M11 2 A${r} ${r} 0 0 0 11 20 A6 ${r} 0 0 1 11 2 Z`,
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <circle cx="11" cy="11" r={r} fill="#3a4253" />
      {paths[index] && <path d={paths[index]} fill="#f1e6c8" />}
    </svg>
  );
}
