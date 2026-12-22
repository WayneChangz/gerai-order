import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { orderNo } from '@/lib/format';
import { Status } from '@/components/ui';

export default function Board() {
  const q = useQuery({ queryKey: ['board'], queryFn: api.board, refetchInterval: 4000, refetchIntervalInBackground: true });
  if (!q.data) return <Status q={q} />;
  const col = (title: string, nums: number[], cls: string, size: string, empty: string) => (
    <section className={`p-6 md:p-10 ${cls}`}><h2 className="sign text-[clamp(2.2rem,5vw,4.5rem)]">{title}</h2>
      {nums.length ? <ul className="mt-5 flex flex-wrap gap-x-10 gap-y-3">{nums.map((n) => <li key={n} className={`sign tabular-nums ${size}`}>{orderNo(n)}</li>)}</ul> : <p className="mt-5 text-xl font-semibold opacity-80">{empty}</p>}</section>);
  return (
    <main className="grid min-h-[calc(100dvh-44px)] md:grid-cols-[3fr_2fr]">
      {col('Siap, sila ambil', q.data.ready, 'bg-jingga', 'text-[clamp(5rem,13vw,12rem)]', 'Nombor yang siap akan keluar di sini.')}
      {col('Sedang disediakan', q.data.cooking, 'bg-biru text-white', 'text-[clamp(3rem,6vw,6rem)]', 'Tiada order sedang dimasak.')}
    </main>
  );
}
