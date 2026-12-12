import './ui/styles.css';
import { App } from './app/App';
import { installDebugHandle } from './debug/debug';
import { showNoWebGL } from './ui/noWebGL';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const params = new URLSearchParams(location.search);
const GALLERY = 'gallery';

if (params.has(GALLERY)) {
  document.getElementById('screen')?.replaceChildren(); // the loading line (index.html)
  // Model gallery for review screenshots; loaded on demand, never part of normal play.
  void import('./render/gallery').then((m) => m.startGallery(canvas, params.get(GALLERY) ?? '1', params));
} else {
  let app: App | null = null;
  try {
    app = new App(canvas);
  } catch (err) {
    // No WebGL 2 (three.js throws while making its renderer): say so rather than leave a blank page.
    console.error(err);
    showNoWebGL(document.getElementById('screen')!, err);
  }
  if (app) {
    installDebugHandle(app);
    void app.boot();
  }
}
