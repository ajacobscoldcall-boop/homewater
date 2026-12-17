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
      const file = JSON.parse(code) as { notes?: string; params: { note?: string; source: string; units: string }[] };
      delete file.notes;
      // Units and sources are for people reading params.json; the game never shows them (about 3 KB gzipped of the
      // title's download), so the shipped copy keeps a short stand-in that still passes the loader's checks.
      for (const p of file.params) {
        delete p.note;
        p.source = '-';
        p.units = '-';
      }
      return { code: JSON.stringify(file), map: null };
    },
  };
}

/**
 * The field journal as the game loads it at once: each entry's id, stage, title and unlock keys (all that unlocking
 * and the "new journal entry" chip read). The journal's page reads the whole file as text when it is opened
 * (src/ui/journalPage.ts, `journal.json?raw`), so the entries' text, notes, facts and sources leave the title's
 * download (about 9 KB gzipped). Build only: tests read the whole file.
 */
function slimJournal(): Plugin {
  return {
    name: 'homewater-slim-journal',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/src/data/journal.json')) return null;
      const file = JSON.parse(code) as { entries: { id: string; stage: string; title: string; unlock: string[] }[] };
      const entries = file.entries.map((e) => ({ id: e.id, stage: e.stage, title: e.title, unlock: e.unlock, text: '' }));
      const empty = { title: '', intro: '', items: [] };
      return { code: JSON.stringify({ entries, facts: empty, sources: empty }), map: null };
    },
  };
}

// Relative asset paths: the same build works on GitHub Pages under any repo name.
export default defineConfig({
  base: './',
  plugins: [slimParams(), slimJournal()],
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
