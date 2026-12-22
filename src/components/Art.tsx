import type { ReactNode } from 'react';

// Ilustrasi makanan dari atas, dipakai sampai gerai muat naik gambar sendiri.
const P = ({ children, rim = '#fff' }: { children: ReactNode; rim?: string }) => (
  <><ellipse cx="100" cy="106" rx="84" ry="84" fill="#000" opacity=".16" /><circle cx="100" cy="100" r="84" fill={rim} /><circle cx="100" cy="100" r="70" fill="#eef0f6" />{children}</>
);
const Telur = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-24-4C-26-20-8-26 4-23 20-22 28-8 24 6 22 22 4 26-10 22-24 20-22 8-24-4Z" fill="#fff" /><circle r="11" fill="#ffb21a" /><circle cx="-3" cy="-4" r="3" fill="#ffe08a" /></g>
);
const Timun = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><circle r="12" fill="#3f9b46" /><circle r="9.5" fill="#d9f0c0" /><circle r="4" fill="#b7dd94" /></g>;
const Glass = ({ top, bottom, children }: { top: string; bottom: string; children?: ReactNode }) => (
  <><ellipse cx="100" cy="182" rx="46" ry="8" fill="#000" opacity=".18" />
    <path d="M58 40h84l-10 132q-1 10-11 10H79q-10 0-11-10Z" fill="#fff" opacity=".55" /><path d="M62 62h76l-8 108q-1 7-8 7H78q-7 0-8-7Z" fill={bottom} /><path d="M62 62h76l-3 42q-18 12-36 2t-34 0Z" fill={top} />
    {[[78, 74, 12], [104, 70, -14], [90, 96, 24]].map(([x, y, r]) => <rect key={x} x={x} y={y} width="22" height="22" rx="4" fill="#fff" opacity=".5" transform={`rotate(${r} ${x} ${y})`} />)}
    <path d="M112 10l-14 150" stroke="#c8161d" strokeWidth="8" strokeLinecap="round" />{children}<path d="M70 70l7 92" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".5" /></>
);

const crumbs = Array.from({ length: 110 }, (_, i) => { const a = Math.sin(i * 91.7) * 43758.5, b = Math.sin(i * 47.3) * 24634.6, c = Math.sin(i * 13.1) * 9631.2, f = (v: number) => v - Math.floor(v); return { x: 5 + f(a) * 80, y: 14 + f(b) * 176, r: f(c) * 180, k: i % 4, s: 0.75 + f(c) * 0.6 }; });
export const SAUCE = { bbq: '#3a0a08', garchee: '#f6ead6', korean: '#d0200f' };
export const SEASON = { herb: '#8f8a3a', korean: '#c93a10', bbq: '#7d3310' };
const pickSauce = (n: string): keyof typeof SAUCE => (/garchee/i.test(n) ? 'garchee' : /korean spicy/i.test(n) ? 'korean' : 'bbq');
const pickSeason = (n: string): keyof typeof SEASON | null => (/herb/i.test(n) ? 'herb' : /spicy korean/i.test(n) ? 'korean' : /bbq/i.test(n) ? 'bbq' : null);
/** Warna untuk bulatan pilihan, macam dalam poster. Null kalau pilihan ini tiada warna. */
export const swatch = (group: string, name: string) => (/sos|sauce/i.test(group) ? SAUCE[pickSauce(name)] : /seasoning|perasa/i.test(group) ? SEASON[pickSeason(name) ?? 'bbq'] : null);

/** Satu chikroll, 90 x 200. Sos dan taburan ikut pilihan pelanggan. */
export function Roll({ sauce = 'bbq', season = null }: { sauce?: keyof typeof SAUCE; season?: keyof typeof SEASON | null }) {
  const c = SAUCE[sauce], shine = sauce === 'garchee' ? '#fff' : sauce === 'korean' ? '#ff7a55' : '#8d3a2c';
  return (
    <g><rect x="3" y="10" width="84" height="186" rx="26" fill="#d9790f" /><rect x="62" y="24" width="25" height="160" rx="12" fill="#a9540a" opacity=".45" />
      {crumbs.map((q, i) => <path key={i} d="M-8-3L-1-7 8-4 7 4-2 7-8 3Z" fill={['#f7a72a', '#ffc35a', '#e88a17', '#c9690c'][q.k]} transform={`translate(${q.x} ${q.y}) rotate(${q.r}) scale(${q.s})`} />)}
      {season && crumbs.slice(20, 90).map((q, i) => q.y > 60 && <circle key={i} cx={90 - q.x} cy={q.y + 3} r={1.3 + (i % 3) * 0.7} fill={SEASON[season]} />)}
      <path d="M-2 38Q-2 2 45 2T92 38Q93 62 82 62 72 62 71 50 70 44 64 46 58 48 58 62V104Q57 118 48 118T39 104V70Q38 56 31 56T23 64Q21 74 12 73-2 72-2 38Z" fill={c} />
      <path d="M14 34Q20 14 46 13M48 72V100" stroke={shine} strokeWidth="6" strokeLinecap="round" fill="none" opacity=".75" />
      {sauce === 'garchee' && [[30, 30], [54, 24], [70, 36], [47, 48], [16, 52], [49, 88]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" fill="#4d5a2a" />)}
      {sauce === 'korean' && [[30, 32], [56, 26], [72, 40], [46, 52], [14, 54], [48, 108]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#8f0d06" />)}</g>);
}

const ART: Record<string, { bg: string; el: ReactNode }> = {
  chikroll: { bg: '#011997', el: null },
  'nasi-lemak': { bg: '#011997', el: <P>
    <path d="M38 74Q96 22 164 76 176 122 128 160 70 172 36 128Q28 98 38 74Z" fill="#1f8a47" /><path d="M36 122Q100 96 166 82M60 62l18 44M96 48l10 48M134 54l-2 34M78 158l8-46M118 162l0-60" stroke="#166b36" strokeWidth="3" fill="none" />
    <circle cx="96" cy="98" r="33" fill="#fffdf5" /><circle cx="90" cy="91" r="22" fill="#fff" /><path d="M118 116q24-10 30 8 0 22-22 22-18-6-8-30Z" fill="#a8190f" /><circle cx="130" cy="126" r="5" fill="#d93a1f" />
    <path d="M118 60q24-12 34 8 8 24-16 30-26-2-28-18Z" fill="#b8661b" /><path d="M124 66q14-6 20 6" stroke="#e39a3f" strokeWidth="5" fill="none" strokeLinecap="round" />
    <Timun x={62} y={134} /><Timun x={80} y={142} /><g transform="translate(62 76) scale(.72)"><Telur x={0} y={0} /></g>
    {[[104, 142], [112, 150], [98, 152], [108, 136]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.5" fill="#c98a45" />)}</P> },
  'mi-goreng': { bg: '#f9a51a', el: <P rim="#ffe9ad">
    <circle cx="100" cy="100" r="56" fill="#d98a1f" />{[18, 27, 36, 45].map((r, i) => <g key={r} fill="none" stroke={i % 2 ? '#ffc757' : '#f2a931'} strokeWidth="5.5" strokeLinecap="round"><path d={`M${100 - r} 96a${r} ${r} 0 0 1 ${r * 2} 0`} transform={`rotate(${i * 50} 100 100)`} /><path d={`M${100 - r} 106a${r} ${r} 0 0 0 ${r * 1.7} 14`} transform={`rotate(${i * 70} 100 100)`} /></g>)}
    <Telur x={118} y={86} s={0.95} />{[[70, 118, 20], [92, 134, -25], [128, 126, 40]].map(([x, y, r]) => <rect key={x} x={x} y={y} width="17" height="17" rx="3" fill="#f6dfae" stroke="#b9741e" strokeWidth="3" transform={`rotate(${r} ${x} ${y})`} />)}
    <path d="M66 82q8-14 20-12M80 152q12 4 22-2M144 104q4 10-2 18" stroke="#2e8b3d" strokeWidth="6" fill="none" strokeLinecap="round" /></P> },
  'nasi-goreng': { bg: '#011997', el: <P>
    <circle cx="96" cy="100" r="52" fill="#d9912f" />{Array.from({ length: 46 }, (_, i) => { const a = i * 2.4, r = 7 * Math.sqrt(i); return <ellipse key={i} cx={96 + r * Math.cos(a)} cy={100 + r * Math.sin(a)} rx="6" ry="3" fill={i % 3 ? '#f4bd62' : '#ffdc9a'} transform={`rotate(${i * 47} ${96 + r * Math.cos(a)} ${100 + r * Math.sin(a)})`} />; })}
    <Telur x={88} y={84} />{[[122, 112, 30], [72, 124, -20], [118, 72, 80]].map(([x, y, r]) => <path key={x} d="M0 0q9-6 18 0-9 6-18 0Z" fill="#c8161d" transform={`translate(${x} ${y}) rotate(${r})`} />)}
    <path d="M100 136q10-10 22-4M60 96q-2 10 6 16" stroke="#2e8b3d" strokeWidth="6" fill="none" strokeLinecap="round" /><Timun x={146} y={84} /><Timun x={151} y={102} /><Timun x={146} y={120} /></P> },
  burger: { bg: '#f9a51a', el: <>
    <ellipse cx="100" cy="164" rx="72" ry="10" fill="#000" opacity=".18" /><path d="M34 128h132q2 32-24 32H58q-26 0-24-32Z" fill="#d9882c" /><rect x="30" y="112" width="140" height="20" rx="10" fill="#6b3216" />
    <path d="M32 106h136l-12 10-14-2-16 14-18-13-20 3-16-3-14 9Z" fill="#ffd34d" /><path d="M28 100q12-12 24 0t24 0 24 0 24 0 24 0 24 0v8H28Z" fill="#46a34b" /><rect x="34" y="88" width="132" height="12" rx="6" fill="#fff4d8" /><path d="M34 90q2-52 66-52t66 52Z" fill="#e79a38" /><path d="M50 72q10-22 38-24" stroke="#ffc875" strokeWidth="7" fill="none" strokeLinecap="round" />
    {[[82, 58], [104, 50], [126, 60], [104, 70], [142, 76]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="5" ry="3" fill="#fff0cd" transform={`rotate(-20 ${x} ${y})`} />)}</> },
  sate: { bg: '#011997', el: <P>
    {[-34, -17, 0, 17, 34].map((dx) => <g key={dx} transform={`rotate(24 100 100) translate(${dx} 0)`}><path d="M92 26v150" stroke="#e7c78c" strokeWidth="4" strokeLinecap="round" />{[36, 56, 76, 96].map((y, i) => <rect key={y} x="83" y={y} width="18" height="18" rx="6" fill={(i + dx) % 2 ? '#a6521a' : '#c46a22'} />)}<path d="M86 42l12 5M86 82l12 5M86 100l12 5" stroke="#5d2a0c" strokeWidth="3" /></g>)}
    <circle cx="140" cy="136" r="25" fill="#fff" /><circle cx="140" cy="136" r="19" fill="#b4641f" />{[[134, 130], [145, 134], [138, 144]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill="#e6a65c" />)}</P> },
  'pisang-goreng': { bg: '#011997', el: <P rim="#ffe9ad">
    {[[-30, 0], [6, 18], [42, -8], [80, 10], [118, 0]].map(([r, d], i) => <g key={r} transform={`rotate(${r} 100 100) translate(0 ${d - 6})`}><path d="M52 104q8-26 48-26t48 26q-2 12-16 8-30-12-64 0-14 4-16-8Z" fill={i % 2 ? '#e8a02f' : '#f2b445'} stroke="#b86d14" strokeWidth="3" /><path d="M72 94q26-12 54 0" stroke="#ffdd8c" strokeWidth="4" fill="none" strokeLinecap="round" /></g>)}</P> },
  karipap: { bg: '#f9a51a', el: <P>
    {[[68, 78, -18], [130, 88, 14], [96, 132, -4]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-38 14Q-34-28 0-28T38 14Q0 26-38 14Z" fill="#e9a640" stroke="#b8701b" strokeWidth="3" /><path d="M-36 12q6-9 10 2 6-9 11 2 5-8 10 1 5-8 10 0 5-9 10-1 6-10 12-3" stroke="#b8701b" strokeWidth="3.5" fill="none" /><path d="M-20-8Q-10-19 4-19" stroke="#ffd98a" strokeWidth="5" fill="none" strokeLinecap="round" /></g>)}</P> },
  'teh-ais': { bg: '#f9a51a', el: <Glass top="#e3a867" bottom="#c67d3b" /> },
  sirap: { bg: '#011997', el: <Glass top="#ff6d80" bottom="#dd1f43"><circle cx="138" cy="44" r="18" fill="#4fa83d" /><circle cx="138" cy="44" r="14" fill="#e3f5b5" /><path d="M138 31v26M125 44h26M129 35l18 18M147 35l-18 18" stroke="#8cc65a" strokeWidth="2" /></Glass> },
  pinggan: { bg: '#5a5f7d', el: <P><path d="M84 66v30q0 10 8 10v32M76 66v24M92 66v24M118 138V66q14 8 14 34h-14" stroke="#9aa0bd" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></P> },
};
export const artNames = Object.keys(ART);

export function FoodImage({ image, name, className = '', choices = '' }: { image: string; name: string; className?: string; choices?: string }) {
  const [sauce = '', season = ''] = choices.split(', ');
  if (image && !image.startsWith('art:')) return <img src={image} alt={name} loading="lazy" className={`object-cover ${className}`} />;
  const a = ART[image.slice(4)] ?? ART.pinggan;
  return <div className={`grid place-items-center ${className}`} style={{ background: a.bg }}><svg viewBox="0 0 200 200" className="h-[88%] w-[88%]" role="img" aria-label={name}>{a === ART.chikroll ? <g transform="rotate(14 100 100) translate(55 0)"><Roll sauce={choices ? pickSauce(sauce) : 'garchee'} season={pickSeason(season)} /></g> : a.el}</svg></div>;
}
