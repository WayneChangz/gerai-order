import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';

// VITE_SINGLE=1 hasilkan satu fail HTML untuk demo (tiada server, data dalam browser sahaja).
const single = !!process.env.VITE_SINGLE;
export default defineConfig({
  plugins: [react(), tailwindcss(), ...(single ? [viteSingleFile()] : [])],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  publicDir: single ? false : 'public',
});
