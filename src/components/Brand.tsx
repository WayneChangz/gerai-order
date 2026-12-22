import { Roll } from './Art';

/** Logo dilukis semula dari poster gerai. Baris bawah ini tetap; nama ikut Tetapan. */
export function Logo({ name, className = '' }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/), last = words.pop();
  return (
    <span className={`flex w-fit flex-col items-center font-black uppercase ${className}`} style={{ lineHeight: 0.9, letterSpacing: '-0.01em' }}>
      {words.length > 0 && <span className="text-[0.72em] text-jingga">{words.join(' ')} </span>}
      <span className="text-white">{last}</span>
      <span className="mt-[0.1em] h-[0.05em] w-full bg-jingga" aria-hidden />
      <span className="mt-[0.16em] rounded-full border-2 border-white px-[0.8em] py-[0.32em] text-[0.27em] font-bold tracking-[0.08em] text-white">Chicken roll</span>
    </span>
  );
}

const bolt = 'M0 0L26-10 18 2 40-2 6 16 14 5Z';
export const ThreeRolls = ({ className = '' }: { className?: string }) => (
  <svg viewBox="-30 0 500 236" className={className} role="img" aria-label="Tiga chikroll dengan sos Garchee, Smoke BBQ dan Korean Spicy">
    {[[8, 70, 200, '#fff'], [2, 130, 176, '#f9a51a'], [396, 52, -30, '#f9a51a'], [402, 100, 0, '#fff'], [22, 34, 220, '#f9a51a'], [388, 20, -48, '#fff']].map(([x, y, r, f]) => <path key={`${x}${y}`} d={bolt} fill={f as string} transform={`translate(${x} ${y}) rotate(${r}) scale(.8)`} />)}
    <g transform="translate(66 34) scale(1.05)"><Roll sauce="garchee" season="herb" /></g><g transform="translate(173 22) scale(1.1)"><Roll sauce="bbq" season="bbq" /></g><g transform="translate(284 34) scale(1.05)"><Roll sauce="korean" season="korean" /></g>
  </svg>
);
