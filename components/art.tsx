/** Drawings for the landing page, made from the same parts as the record itself. */

const INK = '#0A1C1F';
const LIME = '#C5FF00';
const WARN = '#FF5A36';
const GREY = '#8A9A97';

const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);

/** Isometric projection: x runs down-right, y runs down-left, z goes up. */
function iso(x: number, y: number, z: number, cx: number, cy: number) {
  return [cx + (x - y) * COS, cy + (x + y) * SIN - z] as const;
}

const pts = (list: (readonly [number, number])[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** Deterministic noise, so the drawing is the same on the server and in the browser. */
function noise(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

interface Sheet {
  z: number;
  label: string;
  rows: { from: number; to: number; tone: 'lime' | 'ink' | 'grey' | 'struck' }[];
}

/**
 * Three sheets of one record stacked in time: what the witness said, the English beside it,
 * and what the interpreter said, with the parts the interpreter left out struck through.
 */
export function HeroArt() {
  const W = 220;
  const cx = 250;
  const cy = 120;
  const sheets: Sheet[] = [
    {
      z: 150,
      label: 'As spoken · Pidgin',
      rows: [
        { from: 0.08, to: 0.86, tone: 'lime' },
        { from: 0.08, to: 0.7, tone: 'lime' },
        { from: 0.08, to: 0.92, tone: 'lime' },
        { from: 0.08, to: 0.48, tone: 'lime' },
      ],
    },
    {
      z: 75,
      label: 'English',
      rows: [
        { from: 0.08, to: 0.8, tone: 'grey' },
        { from: 0.08, to: 0.74, tone: 'grey' },
        { from: 0.08, to: 0.9, tone: 'grey' },
        { from: 0.08, to: 0.5, tone: 'grey' },
      ],
    },
    {
      z: 0,
      label: 'Interpreter',
      rows: [
        { from: 0.08, to: 0.62, tone: 'ink' },
        { from: 0.08, to: 0.74, tone: 'struck' },
        { from: 0.08, to: 0.9, tone: 'struck' },
        { from: 0.08, to: 0.44, tone: 'ink' },
      ],
    },
  ];

  const rand = noise(7);
  const parts: React.ReactNode[] = [];

  // The wireframe box the sheets sit in.
  const box = [
    iso(-14, -14, 190, cx, cy), iso(W + 14, -14, 190, cx, cy), iso(W + 14, W + 14, 190, cx, cy), iso(-14, W + 14, 190, cx, cy),
  ];
  const floor = [
    iso(-14, -14, -16, cx, cy), iso(W + 14, -14, -16, cx, cy), iso(W + 14, W + 14, -16, cx, cy), iso(-14, W + 14, -16, cx, cy),
  ];
  parts.push(<polygon key="box-top" points={pts(box)} fill="none" stroke={GREY} strokeWidth="0.8" />);
  parts.push(<polygon key="box-floor" points={pts(floor)} fill="none" stroke={GREY} strokeWidth="0.8" />);
  for (let i = 0; i < 4; i++) {
    if (i === 0) continue;
    parts.push(
      <line key={`edge-${i}`} x1={box[i]![0]} y1={box[i]![1]} x2={floor[i]![0]} y2={floor[i]![1]} stroke={GREY} strokeWidth="0.8" />,
    );
  }

  sheets.forEach((sheet, si) => {
    const z = sheet.z;
    const top = [iso(0, 0, z, cx, cy), iso(W, 0, z, cx, cy), iso(W, W, z, cx, cy), iso(0, W, z, cx, cy)];
    const sideA = [iso(W, 0, z, cx, cy), iso(W, W, z, cx, cy), iso(W, W, z - 7, cx, cy), iso(W, 0, z - 7, cx, cy)];
    const sideB = [iso(0, W, z, cx, cy), iso(W, W, z, cx, cy), iso(W, W, z - 7, cx, cy), iso(0, W, z - 7, cx, cy)];
    parts.push(<polygon key={`sa-${si}`} points={pts(sideA)} fill="#E8ECE5" stroke={INK} strokeWidth="0.8" />);
    parts.push(<polygon key={`sb-${si}`} points={pts(sideB)} fill="#DDE3DA" stroke={INK} strokeWidth="0.8" />);
    parts.push(<polygon key={`top-${si}`} points={pts(top)} fill="#FAFBF8" stroke={INK} strokeWidth="0.9" />);

    // Rows of words, drawn as dots along the sheet.
    sheet.rows.forEach((row, ri) => {
      const y = 30 + ri * 44;
      const step = 9;
      for (let x = row.from * W; x <= row.to * W; x += step) {
        if (rand() < 0.16) continue;
        const [px, py] = iso(x, y, z, cx, cy);
        const color = row.tone === 'lime' ? LIME : row.tone === 'grey' ? GREY : row.tone === 'struck' ? '#C9CFCB' : INK;
        const size = row.tone === 'lime' ? 3.4 : 2.6;
        parts.push(
          <rect
            key={`d-${si}-${ri}-${x}`}
            x={px - size / 2}
            y={py - size / 2}
            width={size}
            height={size}
            fill={color}
            stroke={row.tone === 'lime' ? INK : 'none'}
            strokeWidth={row.tone === 'lime' ? 0.5 : 0}
          />,
        );
      }
      if (row.tone === 'struck') {
        const [x1, y1] = iso(row.from * W - 4, y, z, cx, cy);
        const [x2, y2] = iso(row.to * W + 4, y, z, cx, cy);
        parts.push(<line key={`s-${si}-${ri}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={WARN} strokeWidth="1.6" />);
      }
    });

    const [lx, ly] = iso(0, W, z, cx, cy);
    parts.push(
      <text key={`l-${si}`} x={lx - 12} y={ly + 4} textAnchor="end" className="art-label">
        {sheet.label.toUpperCase()}
      </text>,
    );
  });

  // The time ruler, with the moment each sheet was written.
  const rx = 560;
  const r0 = 36;
  const r1 = 430;
  parts.push(<line key="ruler" x1={rx} y1={r0} x2={rx} y2={r1} stroke={INK} strokeWidth="0.8" />);
  for (let y = r0; y <= r1; y += 12) {
    const major = (y - r0) % 60 === 0;
    parts.push(<line key={`t-${y}`} x1={rx} y1={y} x2={rx + (major ? 12 : 6)} y2={y} stroke={INK} strokeWidth="0.8" />);
  }
  const marks = [
    { y: 84, label: '10:14:09 · witness' },
    { y: 192, label: '10:14:09 · English' },
    { y: 300, label: '10:14:31 · interpreter' },
  ];
  marks.forEach((m, i) => {
    const sheetCorner = iso(W, 0, sheets[i]!.z, cx, cy);
    parts.push(
      <polyline
        key={`c-${i}`}
        points={pts([sheetCorner, [rx - 40, sheetCorner[1]], [rx - 40, m.y], [rx, m.y]])}
        fill="none"
        stroke={i === 2 ? WARN : INK}
        strokeWidth="0.8"
        strokeDasharray={i === 1 ? '3 3' : undefined}
      />,
    );
    parts.push(
      <text key={`m-${i}`} x={rx + 18} y={m.y + 4} className="art-label">
        {m.label.toUpperCase()}
      </text>,
    );
  });
  parts.push(<rect key="now-bg" x={rx - 8} y={r0 - 22} width={40} height={16} fill={LIME} stroke={INK} strokeWidth="0.8" />);
  parts.push(
    <text key="now" x={rx + 12} y={r0 - 10.5} textAnchor="middle" className="art-label" style={{ fill: INK }}>
      NOW
    </text>,
  );
  parts.push(
    <g key="flag">
      <rect x={rx + 16} y={326} width={96} height={20} fill="#FFF1EC" stroke={WARN} strokeWidth="0.8" />
      <text x={rx + 24} y={340} className="art-label" style={{ fill: '#8A2A12' }}>
        2 LEFT OUT
      </text>
    </g>,
  );

  return (
    <svg viewBox="-96 14 872 512" role="img" aria-label="Three stacked sheets of one record: what the witness said in Pidgin, the English translation, and the interpreter's version with two parts struck out, beside a time ruler.">
      <style>{`.art-label{font:500 10px 'JetBrains Mono',monospace;letter-spacing:.08em;fill:#5D7174}`}</style>
      <g transform="translate(0 90)">{parts}</g>
    </svg>
  );
}

/** A field of square dots, for card art and the edges of the dark sections. */
export function DotField({
  seed,
  cols,
  rows,
  cell = 10,
  density = 0.5,
  lime = 0.04,
  shape,
  className,
}: {
  seed: number;
  cols: number;
  rows: number;
  cell?: number;
  density?: number;
  lime?: number;
  /** Return 0..1: how likely a dot is at this cell, for drawing shapes. */
  shape?: (c: number, r: number) => number;
  className?: string;
}) {
  const rand = noise(seed);
  const dots: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const chance = shape ? shape(c, r) : density;
      if (rand() > chance) continue;
      const roll = rand();
      const strong = shape !== undefined && chance > 0.5;
      const fill = roll < lime ? LIME : strong ? (roll < 0.6 ? '#7F9294' : '#5A6E71') : roll < lime + 0.25 ? '#3C5154' : '#26393C';
      const s = cell * (0.42 + rand() * 0.28);
      dots.push(<rect key={`${c}-${r}`} x={c * cell + (cell - s) / 2} y={r * cell + (cell - s) / 2} width={s} height={s} fill={fill} />);
    }
  }
  return (
    <svg className={className} viewBox={`0 0 ${cols * cell} ${rows * cell}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {dots}
    </svg>
  );
}

/** Scales of justice in square dots, the way the dark section on the page draws it. */
export function Scales() {
  const cols = 56;
  const rows = 46;
  // Distance-based shape: pillar, beam, chains, two pans and a base.
  const inShape = (c: number, r: number) => {
    const x = c - cols / 2;
    const y = r;
    const near = (d: number, w: number) => (d < w ? 1 : d < w + 1.2 ? 0.45 : 0);
    let v = 0;
    v = Math.max(v, Math.abs(x) <= 1.5 && y >= 6 && y <= 40 ? 0.95 : 0); // pillar
    v = Math.max(v, y >= 8 && y <= 9.5 && Math.abs(x) <= 21 ? 0.95 : 0); // beam
    v = Math.max(v, near(Math.hypot(x, y - 6), 2.6)); // top knob
    for (const side of [-1, 1]) {
      const px = side * 19;
      // Chains from the beam end down to each pan.
      const t = (y - 10) / 16;
      if (t >= 0 && t <= 1) {
        for (const spread of [-6, 6]) {
          const lx = px + spread * t;
          v = Math.max(v, near(Math.abs(x - lx), 0.5) * 0.8);
        }
      }
      // The pan: a shallow bowl.
      if (y >= 26 && y <= 30) {
        const half = 8 - (y - 26) * 1.3;
        v = Math.max(v, Math.abs(x - px) <= half ? 0.95 : 0);
      }
    }
    v = Math.max(v, y >= 40 && y <= 43 && Math.abs(x) <= 10 - (43 - y) ? 0.95 : 0); // base
    return v ? v : 0.025;
  };
  return <DotField className="scales" seed={11} cols={cols} rows={rows} cell={9} lime={0.08} shape={inShape} />;
}

/** Shapes for the three places Verbatim fits, drawn in the same square dots. */
export function placeShape(kind: number): (c: number, r: number) => number {
  const IN = 0.9;
  const OUT = 0.03;
  if (kind === 0) {
    // A court building: pediment, columns, steps.
    return (c, r) => {
      const x = c - 31;
      if (r >= 4 && r <= 10 && Math.abs(x) <= (r - 4) * 2.6 + 1) return r === 10 || Math.abs(x) >= (r - 4) * 2.6 - 1 ? IN : 0.12;
      if (r >= 11 && r <= 12 && Math.abs(x) <= 17) return IN;
      if (r >= 13 && r <= 27 && Math.abs(x) <= 15 && [ -13, -12, -6, -5, 1, 2, 8, 9, 14, 15 ].includes(x)) return IN;
      if (r >= 28 && r <= 29 && Math.abs(x) <= 18) return IN;
      if (r >= 30 && r <= 31 && Math.abs(x) <= 21) return IN;
      return OUT;
    };
  }
  if (kind === 1) {
    // A statement: a page of lines and a signature.
    return (c, r) => {
      const inPage = c >= 20 && c <= 44 && r >= 3 && r <= 33;
      if (!inPage) return OUT;
      if (c === 20 || c === 44 || r === 3 || r === 33) return 0.85;
      const lineEnds = [40, 38, 41, 36, 40, 30];
      const row = [7, 10, 13, 16, 19, 22].indexOf(r);
      if (row >= 0) return c >= 23 && c <= lineEnds[row]! ? 0.8 : 0.02;
      const sig = 28 + Math.round(Math.sin((c - 24) / 1.6) * 1.4);
      if (c >= 24 && c <= 38 && r === sig) return 0.95;
      return 0.02;
    };
  }
  // An interview: two speech bubbles.
  return (c, r) => {
    const inA = c >= 10 && c <= 32 && r >= 4 && r <= 16;
    const inB = c >= 22 && c <= 46 && r >= 17 && r <= 29;
    const tailA = r >= 17 && r <= 19 && c >= 13 && c <= 13 + (19 - r) * 2;
    const tailB = r >= 30 && r <= 32 && c >= 40 - (32 - r) * 2 && c <= 41;
    if (inA) return c === 10 || c === 32 || r === 4 || r === 16 ? 0.9 : [8, 11, 14].includes(r) && c >= 13 && c <= 29 - (r === 14 ? 7 : 0) ? 0.7 : 0.03;
    if (inB) return c === 22 || c === 46 || r === 17 || r === 29 ? 0.9 : [20, 23, 26].includes(r) && c >= 25 && c <= 43 - (r === 26 ? 9 : 0) ? 0.7 : 0.03;
    if (tailA || tailB) return 0.9;
    return OUT;
  };
}
