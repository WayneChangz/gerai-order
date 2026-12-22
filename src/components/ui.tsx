import { useEffect, useRef, type ReactNode } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!; if (!d.open) d.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = ''; };
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <header className="flex items-center justify-between gap-3 border-b border-garis py-2 pr-2 pl-5">
        <h2 className="sign text-2xl">{title}</h2>
        <button className="grid size-11 place-items-center rounded-full hover:bg-lantai" onClick={onClose} aria-label="Tutup"><X size={22} /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      {footer && <footer className="border-t border-garis p-4">{footer}</footer>}
    </dialog>
  );
}

export function Qty({ value, onChange, min = 1, max = 50, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="inline-flex items-center rounded-[10px] border-[1.5px] border-[#b9bed4]" role="group" aria-label={`Kuantiti ${label}`}>
      <button type="button" className="grid size-11 place-items-center disabled:opacity-30" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="Kurangkan"><Minus size={18} /></button>
      <span className="min-w-7 text-center font-bold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className="grid size-11 place-items-center disabled:opacity-30" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Tambah"><Plus size={18} /></button>
    </div>
  );
}

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block"><span className="mb-1 block font-semibold">{label}</span>{children}{hint && <span className="mt-1 block text-sm text-pudar">{hint}</span>}</label>
);

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? 'bg-daun' : 'bg-[#8d93ad]'}`}>
      <span className={`absolute top-1 size-6 rounded-full bg-white transition-[left] ${on ? 'left-7' : 'left-1'}`} />
    </button>
  );
}

/** Tindakan yang ubah data: tunjuk ralat, kemas kini semua skrin selepas siap. */
export function useAct() {
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: (f: () => Promise<unknown>) => f(), onError: (e) => toast.error(e.message), onSettled: () => qc.invalidateQueries() });
  return { busy: m.isPending, run: (f: () => Promise<unknown>, ok?: string, then?: () => void) => m.mutate(f, { onSuccess: () => { if (ok) toast.success(ok); then?.(); } }) };
}

export function Status({ q, children }: { q: { isPending: boolean; error: Error | null; refetch: () => unknown; data: unknown }; children?: ReactNode }) {
  if (q.data !== undefined) return <>{children}</>;
  if (q.isPending) return <p className="p-10 text-center text-pudar" role="status">Memuatkan…</p>;
  return <div className="p-10 text-center"><p className="mb-4">{q.error?.message}</p><button className="btn btn-biru" onClick={() => q.refetch()}>Cuba lagi</button></div>;
}
