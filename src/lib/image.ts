/** Kecilkan gambar dalam telefon dulu supaya menu cepat dibuka guna data mobile. */
export async function shrink(file: File, max: number): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => { throw new Error('Gambar tak dapat dibaca. Guna JPG atau PNG.'); });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Gambar tak dapat diproses'))), 'image/webp', 0.85));
}
