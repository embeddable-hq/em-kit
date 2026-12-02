// Rolls dist/types (from tsc) into one .d.ts per entry: tsc writes relative
// imports without extensions, which Node-style type resolution rejects.
import { dts } from 'rollup-plugin-dts';

export default {
  input: { index: 'dist/types/index.d.ts', ai: 'dist/types/ai/index.d.ts', build: 'dist/types/build/index.d.ts' },
  output: { dir: 'dist', format: 'es', chunkFileNames: 'chunks/[name]-[hash].d.ts' },
  plugins: [dts()],
};
