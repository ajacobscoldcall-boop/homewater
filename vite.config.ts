import { defineConfig, type Plugin } from 'vite';

/**
 * The shipped params.json without its documentation (docs/performance.md, "Load"). The game reads each entry's
 * value, range, units and placeholder flag; the `source` citations and the notes are for people reading the file
 * and were about two thirds of its bytes. In the build each source becomes "see params.json" and the notes go;
 * src/data/params.json itself keeps everything (and tests, which don't build, read it whole). Build only.
 */
function slimParams(): Plugin {
  return {
    name: 'homewater-slim-params',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/src/data/params.json')) return null;
      const file = JSON.parse(code) as { notes?: string; params: { note?: string; source: string }[] };
      delete file.notes;
      for (const p of file.params) {
        delete p.note;
        p.source = 'see params.json';
      }
      return { code: JSON.stringify(file), map: null };
    },
  };
}

// Relative asset paths: the same build works on GitHub Pages under any repo name.
export default defineConfig({
  base: './',
  plugins: [slimParams()],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      output: {
        // three.js in a file of its own: it changes only when the pinned version does, so a returning player's
        // browser keeps it across game updates and downloads only the game's own code again.
        manualChunks: (id) => (id.includes('/node_modules/three/') ? 'three' : undefined),
      },
    },
  },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
} as Parameters<typeof defineConfig>[0]);
