// The npm package: dist/index.js, dist/ai.js and dist/build.js (ESM), with
// types from tsconfig.build.json and rollup.dts.config.mjs. `npm run build`.
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));

// remarkable-ui is bundled: its build imports CSS modules, which Node and
// some bundlers cannot load from node_modules. It stays a dependency for its
// types. Everything else an app installs with the package.
const external = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies)]
  .filter((name) => name !== '@embeddable.com/remarkable-ui')
  .map((name) => new RegExp(`^${name}(/.*)?$`));

// The docs promise there is no stylesheet to import, so the entries that
// render components load one module that adds the CSS to the page.
const injectCss = (): Plugin => ({
  name: 'em-kit-inject-css',
  // After Vite has emitted the stylesheet.
  enforce: 'post',
  generateBundle(_, bundle) {
    const cssFiles = Object.keys(bundle).filter((file) => file.endsWith('.css'));
    const css = cssFiles.map((file) => (bundle[file] as { source: string }).source).join('');
    for (const file of cssFiles) delete bundle[file];
    this.emitFile({
      type: 'asset',
      fileName: 'styles.js',
      source: `if (typeof document !== 'undefined' && !document.getElementById('em-kit-styles')) {\n  const style = document.createElement('style');\n  style.id = 'em-kit-styles';\n  style.textContent = ${JSON.stringify(css)};\n  document.head.appendChild(style);\n}\n`,
    });
    for (const chunk of Object.values(bundle)) {
      if (chunk.type === 'chunk' && chunk.isEntry && chunk.name !== 'ai') chunk.code = `import './styles.js';\n${chunk.code}`;
    }
  },
});

export default defineConfig({
  plugins: [react(), injectCss()],
  build: {
    outDir: 'dist',
    cssCodeSplit: false,
    sourcemap: true,
    minify: false,
    lib: {
      entry: { index: 'src/index.ts', ai: 'src/ai/index.ts', build: 'src/build/index.ts' },
      formats: ['es'],
    },
    rollupOptions: { external, output: { chunkFileNames: 'chunks/[name]-[hash].js' } },
  },
});
