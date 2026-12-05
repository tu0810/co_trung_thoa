/** Tranh minh họa tạm cho món / mâm khi chưa có ảnh thật (vẽ nhìn từ trên xuống, tâm 0,0, đĩa bán kính 80) */
const ring = (n: number, r: number, f: (x: number, y: number, deg: number, i: number) => React.ReactNode) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const p = (v: number) => Math.round(v * 10) / 10;
    return f(p(Math.cos(a) * r), p(Math.sin(a) * r), Math.round((i / n) * 360), i);
  });

function Herbs({ at }: { at: [number, number, number][] }) {
  return at.map(([x, y, d], i) => <ellipse key={i} cx={x} cy={y} rx={11} ry={4} fill="#4f9a55" transform={`rotate(${d} ${x} ${y})`} />);
}

function Food({ name }: { name: string }) {
  const n = name.toLowerCase();
  if (n.includes("gà"))
    return (
      <>
        {ring(9, 36, (x, y, d, i) => <rect key={i} x={x - 17} y={y - 10} width={34} height={20} rx={9} fill={i % 2 ? "#f0bf4c" : "#e8ae35"} stroke="#c98c1f" strokeWidth={2} transform={`rotate(${d} ${x} ${y})`} />)}
        <circle r={20} fill="#f4ca62" stroke="#c98c1f" strokeWidth={2} />
        <Herbs at={[[-8, -6, 20], [8, 2, -35], [-2, 10, 80], [30, -28, 10], [-34, 22, 50]]} />
      </>
    );
  if (n.includes("giò lụa") || n.includes("chả"))
    return (
      <>
        {ring(8, 34, (x, y, _, i) => <circle key={i} cx={x} cy={y} r={20} fill="#f3d9c4" stroke="#d9b294" strokeWidth={2.5} />)}
        <circle r={20} fill="#f7e2d0" stroke="#d9b294" strokeWidth={2.5} />
        <Herbs at={[[0, 0, 30], [5, -4, -40]]} />
      </>
    );
  if (n.includes("nem"))
    return (
      <>
        {[-36, -12, 12, 36].map((y, i) => <rect key={i} x={-44 + (i % 2) * 6} y={y - 10} width={82} height={20} rx={10} fill={i % 2 ? "#c9822f" : "#b97226"} stroke="#8e5318" strokeWidth={2} />)}
        <Herbs at={[[44, -40, 50], [-46, 42, 40], [36, 48, -20]]} />
      </>
    );
  if (n.includes("bò"))
    return (
      <>
        {ring(8, 32, (x, y, d, i) => <rect key={i} x={x - 18} y={y - 8} width={36} height={16} rx={7} fill={i % 2 ? "#7d4226" : "#935233"} transform={`rotate(${d + 40} ${x} ${y})`} />)}
        {ring(7, 22, (x, y, d, i) => <rect key={i} x={x - 20} y={y - 3} width={40} height={6} rx={3} fill="#69a84f" transform={`rotate(${d} ${x} ${y})`} />)}
      </>
    );
  if (n.includes("tôm"))
    return (
      <>
        {ring(7, 34, (x, y, d, i) => <path key={i} d="M-14 8A15 15 0 1 1 12 10" fill="none" stroke={i % 2 ? "#e8713a" : "#f08a52"} strokeWidth={11} strokeLinecap="round" transform={`translate(${x} ${y}) rotate(${d})`} />)}
        <rect x={-13} y={-9} width={26} height={18} rx={5} fill="#b86a45" />
        <Herbs at={[[2, -2, 30]]} />
      </>
    );
  if (n.includes("canh") || n.includes("măng"))
    return (
      <>
        <circle r={60} fill="#e2b766" stroke="#c99a45" strokeWidth={4} />
        {ring(5, 30, (x, y, d, i) => <rect key={i} x={x - 16} y={y - 9} width={32} height={18} rx={6} fill={["#f0dfb4", "#a9633c", "#f5ead0", "#e88f3c", "#f0dfb4"][i]} transform={`rotate(${d + 20} ${x} ${y})`} />)}
        <circle cx={-2} cy={2} r={11} fill="#6d4a33" />
        <Herbs at={[[14, -12, 20], [-18, 14, -30], [40, 24, 60], [-42, -18, 70]]} />
      </>
    );
  if (n.includes("nộm") || n.includes("gỏi"))
    return (
      <>
        {ring(14, 26, (x, y, d, i) => <rect key={i} x={x - 24} y={y - 3} width={48} height={6} rx={3} fill={["#f4f1e2", "#ee8b3a", "#dfe9c4"][i % 3]} transform={`rotate(${d * 1.7} ${x} ${y})`} />)}
        {ring(6, 16, (x, y, _, i) => <circle key={i} cx={x} cy={y} r={4} fill="#b5803f" />)}
        <Herbs at={[[24, 20, 30], [-26, -14, -30]]} />
      </>
    );
  if (n.includes("xôi")) {
    const gac = n.includes("gấc");
    return (
      <>
        <circle r={54} fill={gac ? "#d9431e" : "#ecc64b"} />
        <circle r={36} fill={gac ? "#e55a2c" : "#f3d56c"} />
        {[18, 34, 47].map((r) => ring(Math.round(r / 2.4), r, (x, y, d, i) => <ellipse key={`${r}-${i}`} cx={x} cy={y} rx={5} ry={2.5} fill={gac ? "#f4835a" : "#fbe9a6"} transform={`rotate(${d + 30} ${x} ${y})`} />))}
      </>
    );
  }
  if (n.includes("tráng miệng") || n.includes("quả"))
    return (
      <>
        {ring(6, 36, (x, y, _, i) => <circle key={i} cx={x} cy={y} r={19} fill={["#e2453a", "#f2a03a", "#8fbf4a"][i % 3]} />)}
        <circle r={19} fill="#8c3f74" />
        {ring(6, 36, (x, y, _, i) => <circle key={i} cx={x - 5} cy={y - 6} r={4} fill="#fff" opacity={0.45} />)}
      </>
    );
  return (
    <>
      {ring(6, 32, (x, y, d, i) => <rect key={i} x={x - 18} y={y - 11} width={36} height={22} rx={9} fill={i % 2 ? "#c98a4b" : "#b97838"} transform={`rotate(${d} ${x} ${y})`} />)}
      <Herbs at={[[0, 0, 30], [6, -10, -30], [-8, 8, 70]]} />
    </>
  );
}

const Plate = ({ name }: { name: string }) => (
  <>
    <circle r={82} cy={4} fill="#000" opacity={0.12} />
    <circle r={82} fill="#fdfdfb" />
    <circle r={74} fill="none" stroke="#35619c" strokeWidth={2.5} strokeDasharray="7 5" />
    <circle r={66} fill="#f1f3ef" />
    <Food name={name} />
  </>
);

export function DishArt({ name, className }: { name: string; className?: string }) {
  return (
    <svg viewBox="-100 -100 200 200" className={className} role="img" aria-label={`Hình minh họa ${name}`}>
      <Plate name={name} />
    </svg>
  );
}

const DEFAULT = ["Gà luộc", "Giò lụa", "Nem rán", "Canh măng", "Nộm", "Xôi gấc", "Tráng miệng"];

/** Mâm đồng bày các món trong `dishes` */
export function MamArt({ dishes = DEFAULT, className }: { dishes?: string[]; className?: string }) {
  const [center, ...rest] = (dishes.length ? dishes : DEFAULT).slice(0, 9);
  const n = Math.max(rest.length, 1);
  const R = 120;
  const s = Math.min(0.6, (R * Math.sin(Math.PI / Math.max(n, 3))) / 86);
  return (
    <svg viewBox="-200 -200 400 400" className={className} role="img" aria-label="Hình minh họa mâm cỗ">
      <circle r={190} cy={7} fill="#000" opacity={0.18} />
      <circle r={190} fill="#c8963e" />
      <circle r={180} fill="#dcb060" />
      <circle r={172} fill="none" stroke="#b07f2c" strokeWidth={2} />
      {rest.map((d, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return (
          <g key={i} transform={`translate(${(Math.cos(a) * R).toFixed(1)} ${(Math.sin(a) * R).toFixed(1)}) scale(${s.toFixed(3)})`}>
            <Plate name={d} />
          </g>
        );
      })}
      <g transform="scale(0.68)"><Plate name={center} /></g>
    </svg>
  );
}
