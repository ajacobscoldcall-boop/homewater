import { build } from 'vite';
const res = await build({ logLevel: 'silent', build: { write: false, sourcemap: false } });
const outs = Array.isArray(res) ? res : [res];
for (const o of outs) for (const c of o.output) {
  if (c.type !== 'chunk') continue;
  console.log('CHUNK', c.fileName, c.code.length);
  const groups = {};
  for (const [id, m] of Object.entries(c.modules)) {
    let k = id.replace(process.cwd() + '/', '');
    if (k.includes('node_modules/three')) k = k.includes('examples') ? 'three/examples/' + k.split('/').pop() : 'three (core)';
    else k = k.split('/').slice(0, 3).join('/');
    groups[k] = (groups[k] || 0) + m.renderedLength;
  }
  for (const [k, v] of Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(String(v).padStart(9), k);
}
