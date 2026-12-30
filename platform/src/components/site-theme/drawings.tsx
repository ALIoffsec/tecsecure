import { useId, type ReactNode } from "react";
import type { ServiceDrawing } from "@/lib/theme-pictures";

/* Drawn in the neutral greys of the product photos they stand next to; the one accent is the theme's button colour. */
const screens: Record<Exclude<ServiceDrawing, "phone" | "printer">, ReactNode> = {
  laptop: <><g fontFamily="ui-monospace, Consolas, monospace" fontSize="10.5" fill="#d9dcde">
    <text x="66" y="54"><tspan className="drawing-accent">$</tspan> whoami</text>
    <text x="66" y="69" fill="#9da2a5">student</text>
    <text x="66" y="88"><tspan className="drawing-accent">$</tspan> ping -c 1 10.0.0.1</text>
    <text x="66" y="103" fill="#9da2a5">1 received, 0% loss</text>
    <text x="66" y="122"><tspan className="drawing-accent">$</tspan></text>
  </g><rect className="drawing-accent" x="77" y="113" width="6.5" height="11" /></>,
  shield: <><path className="drawing-accent" d="M160 44l36 13v27c0 24-15 40-36 50-21-10-36-26-36-50V57z" /><path d="M160 44v90c-21-10-36-26-36-50V57z" fill="#fff" opacity=".2" /><path d="M145 89l11 12 21-25" fill="none" stroke="#1d2023" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></>,
  database: <g>{[108, 84, 60].map(y => <g key={y}><path d={`M118 ${y}v18c0 7 19 12 42 12s42-5 42-12V${y}z`} fill="#8b8e90" /><ellipse cx="160" cy={y} rx="42" ry="12" fill="#c9ccce" /><circle className="drawing-accent" cx="190" cy={y + 17} r="3.5" /></g>)}</g>,
  document: <g><path d="M118 42h62l24 24v74h-86z" fill="#e8eaeb" /><path d="M180 42l24 24h-24z" fill="#a9adaf" /><path d="M132 82h56M132 96h56M132 110h34" stroke="#8b8e90" strokeWidth="5" strokeLinecap="round" /><rect className="drawing-accent" x="132" y="56" width="30" height="9" rx="4" /><path className="drawing-accent" d="M178 130l34-34 9 9-34 34-12 3z" /></g>,
  meeting: <g>{[[64, 42], [163, 42], [64, 97], [163, 97]].map(([x, y], index) => <g key={index}><rect className={index === 0 ? "drawing-accent" : undefined} x={x} y={y} width="93" height="49" rx="5" fill="#3a3f43" /><circle cx={x + 46} cy={y + 19} r="9" fill="#d9dcde" /><path d={`M${x + 28} ${y + 49}c0-24 37-24 37 0z`} fill="#d9dcde" /></g>)}</g>,
  chart: <g><path d="M78 134h164" stroke="#7d8285" strokeWidth="3" /><rect x="88" y="104" width="22" height="30" rx="3" fill="#8b8e90" /><rect x="122" y="86" width="22" height="48" rx="3" fill="#a9adaf" /><rect x="156" y="94" width="22" height="40" rx="3" fill="#c9ccce" /><rect className="drawing-accent" x="190" y="58" width="22" height="76" rx="3" /><path d="M92 86l40-22 34 10 36-28" fill="none" stroke="#e8eaeb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>,
  support: <g><path d="M72 50h86a8 8 0 018 8v30a8 8 0 01-8 8h-60l-16 14V96h-10a8 8 0 01-8-8V58a8 8 0 018-8z" fill="#d9dcde" /><path d="M80 66h66M80 80h42" stroke="#8b8e90" strokeWidth="5" strokeLinecap="round" /><path className="drawing-accent" d="M176 84h66a8 8 0 018 8v24a8 8 0 01-8 8h-6v14l-16-14h-44a8 8 0 01-8-8V92a8 8 0 018-8z" /><path d="M180 104l9 9 18-18" fill="none" stroke="#1d2023" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>
};

/** A laptop whose screen shows the subject, a desk phone, or a printer. */
export function ThemeDrawing({ kind }: { kind: ServiceDrawing }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const metal = `url(#m${id})`, dark = `url(#d${id})`, white = `url(#w${id})`;
  return <svg viewBox="0 0 320 200" width={320} height={200} role="presentation" aria-hidden="true">
    <defs>
      <linearGradient id={`d${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d7072" /><stop offset="1" stopColor="#303335" /></linearGradient>
      <linearGradient id={`m${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c4c7c9" /><stop offset=".35" stopColor="#8b8e90" /><stop offset="1" stopColor="#4b4e50" /></linearGradient>
      <linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4f5f5" /><stop offset="1" stopColor="#b9bcbe" /></linearGradient>
      <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <radialGradient id={`s${id}`}><stop offset="0" stopColor="#000" stopOpacity=".34" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse cx="160" cy="186" rx="150" ry="10" fill={`url(#s${id})`} />
    {kind === "phone" ? <>
      <path d="M70 70h180l22 104a10 10 0 01-10 12H58a10 10 0 01-10-12z" fill={dark} />
      <rect x="150" y="82" width="88" height="34" rx="4" fill="#1d2023" /><rect className="drawing-accent" x="156" y="88" width="50" height="6" rx="3" /><rect x="156" y="100" width="66" height="5" rx="2.5" fill="#9da2a5" />
      {[0, 1, 2].flatMap(row => [0, 1, 2, 3].map(column => <rect key={`${row}${column}`} className={row === 2 && column === 3 ? "drawing-accent" : undefined} x={151 + column * 23} y={126 + row * 17} width="17" height="11" rx="3" fill="#c9ccce" />))}
      <path d="M62 40c0-14 60-14 66 0l4 22c1 8-6 12-14 10v82c8-2 16 2 15 10l-3 16c-6 12-64 12-70 0l-4-16c-2-8 6-12 14-10V72c-8 2-14-2-12-10z" fill={metal} />
    </> : kind === "printer" ? <>
      <path d="M100 16h120v60H100z" fill="#eceeee" /><path d="M114 34h92M114 48h64" stroke="#a9adaf" strokeWidth="5" strokeLinecap="round" />
      <rect x="44" y="66" width="232" height="92" rx="14" fill={white} /><rect x="44" y="66" width="232" height="26" rx="12" fill={dark} />
      <rect className="drawing-accent" x="228" y="74" width="32" height="10" rx="5" /><circle cx="214" cy="79" r="4" fill="#d9dcde" />
      <rect x="78" y="116" width="164" height="16" rx="6" fill="#303335" /><path d="M94 124h132l12 58H82z" fill="#f4f5f5" /><path className="drawing-accent" d="M108 140h52v9h-54z" /><path d="M104 160h104" stroke="#a9adaf" strokeWidth="5" strokeLinecap="round" />
    </> : <>
      <rect x="48" y="8" width="224" height="152" rx="10" fill={dark} /><rect x="51" y="11" width="218" height="146" rx="8" fill="#121416" /><circle cx="160" cy="16" r="1.6" fill="#4b4e50" />
      <rect x="58" y="22" width="204" height="128" rx="2" fill="#1d2023" /><rect x="58" y="22" width="204" height="14" fill="#2b2f33" />
      <g fill="#7d8285"><circle cx="66" cy="29" r="2.4" /><circle cx="74" cy="29" r="2.4" /><circle cx="82" cy="29" r="2.4" /></g>
      {screens[kind]}
      <path d="M58 22h204v128H58z" fill={`url(#g${id})`} />
      <path d="M20 160h280v10c0 8-8 12-18 12H38c-10 0-18-4-18-12z" fill={metal} /><path d="M132 160h56c0 5-4 7-9 7h-38c-5 0-9-2-9-7z" fill="#5d6062" />
    </>}
  </svg>;
}

/** An open toolbox: stands in the specialist-call banner until staff upload a photo of the specialist. */
export function ToolboxDrawing() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return <svg viewBox="0 0 260 200" width={260} height={200} role="presentation" aria-hidden="true">
    <defs><linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5d6062" /><stop offset="1" stopColor="#25282a" /></linearGradient><linearGradient id={`t${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8b8e90" /><stop offset=".5" stopColor="#eceeee" /><stop offset="1" stopColor="#8b8e90" /></linearGradient></defs>
    <ellipse cx="130" cy="190" rx="120" ry="9" fill="#000" opacity=".22" />
    <g transform="rotate(-14 70 90)"><path d="M56 6c-16 6-20 24-10 36l6 8v70h20V50l6-8c10-12 6-30-10-36v24l-6 5-6-5z" fill={`url(#t${id})`} /></g>
    <g transform="rotate(10 128 80)"><rect x="123" y="44" width="9" height="70" fill={`url(#t${id})`} /><path d="M112 2h31l-3 42h-25z" fill="#e8eaeb" /><path d="M120 2v42M135 2v42" stroke="#8b8e90" strokeWidth="3" /></g>
    <g transform="rotate(18 190 80)"><path d="M160 22h52c10 0 14 8 14 16h-20l-6 8h-40z" fill={`url(#t${id})`} /><rect x="176" y="44" width="15" height="80" rx="5" fill="#3a3f43" /></g>
    <path d="M14 104h232v70a12 12 0 01-12 12H26a12 12 0 01-12-12z" fill={`url(#b${id})`} /><rect x="8" y="94" width="244" height="20" rx="7" fill="#3a3f43" />
    <rect x="96" y="124" width="68" height="28" rx="6" fill="#eceeee" /><path d="M130 128l9 3v7c0 6-4 9-9 11-5-2-9-5-9-11v-7z" fill="#303335" />
    <g fill="#c9ccce"><rect x="42" y="106" width="22" height="22" rx="4" /><rect x="196" y="106" width="22" height="22" rx="4" /></g>
  </svg>;
}
