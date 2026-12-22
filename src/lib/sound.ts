let ctx: AudioContext | null = null;
// Browser hanya benarkan bunyi selepas skrin disentuh sekali.
export const unlockSound = () => { try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* tiada audio */ } };
window.addEventListener('pointerdown', unlockSound);
export const soundReady = () => ctx?.state === 'running';
export function beep() {
  if (!ctx || ctx.state !== 'running') return;
  [880, 1175, 880, 1175].forEach((f, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + i * 0.18;
    o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.17);
  });
}
