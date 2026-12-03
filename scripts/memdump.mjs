/**
 * Chromium memory-infra dumps through CDP: what each process's allocators hold (malloc, partition_alloc, cc, skia,
 * gpu, v8, blink_gc, discardable, …), so a growing resident size can be put down to one of them. Used by
 * scripts/memwatch.mjs (--dumps); a small module so other scripts can take a dump too.
 *
 *   const dump = await memoryDump(cdp);   // cdp = await browser.newBrowserCDPSession()
 *   dump → { [pid]: { name: 'Renderer', allocators: { malloc: MB, partition_alloc: MB, 'cc/tile_memory': MB, … } } }
 *
 * Sizes are each dump entry's `size` (effective size where Chromium gives it), in MB. Top-level allocators and a few
 * known children worth watching (KEEP) are kept.
 */

const KEEP = [
  'cc/tile_memory',
  'cc/resource_memory',
  'partition_alloc/partitions/buffer',
  'partition_alloc/partitions/fast_malloc',
  'partition_alloc/partitions/layout',
  'partition_alloc/partitions/array_buffer',
  'skia/sk_resource_cache',
  'skia/sk_glyph_cache',
  'gpu/gl',
  'gpu/transfer_cache',
  'gpu/shared_images',
  'gpu/mapped_memory',
  'gpu/transfer_buffer_memory',
  'discardable/madv_free_allocated',
  'malloc/allocated_objects',
];

const sizeOf = (attrs) => {
  const a = attrs?.effective_size ?? attrs?.size;
  return a ? parseInt(a.value, 16) / 1048576 : 0;
};

/** One detailed memory dump of every process, as { pid: { name, allocators } }. */
export async function memoryDump(cdp) {
  const chunks = [];
  const done = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
  const onData = (e) => chunks.push(...e.value);
  cdp.on('Tracing.dataCollected', onData);
  await cdp.send('Tracing.start', {
    traceConfig: { includedCategories: ['disabled-by-default-memory-infra', '__metadata'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } },
    transferMode: 'ReportEvents',
  });
  await cdp.send('Tracing.requestMemoryDump', { deterministic: false, levelOfDetail: 'detailed' });
  await cdp.send('Tracing.end');
  await done;
  cdp.off('Tracing.dataCollected', onData);
  const out = {};
  for (const ev of chunks) {
    if (ev.ph === 'M' && ev.name === 'process_name') (out[ev.pid] ??= { name: '', allocators: {} }).name = ev.args?.name ?? '';
  }
  for (const ev of chunks) {
    if (ev.ph !== 'v') continue;
    const p = (out[ev.pid] ??= { name: '', allocators: {} });
    const alloc = ev.args?.dumps?.allocators ?? {};
    for (const [name, entry] of Object.entries(alloc)) {
      if (name.includes('/') && !KEEP.includes(name) && !(name.startsWith('blink_gc/') && name.split('/').length <= 4)) continue;
      p.allocators[name] = (p.allocators[name] ?? 0) + sizeOf(entry.attrs);
    }
    const totals = ev.args?.dumps?.process_totals;
    if (totals?.resident_set_bytes) p.rss = parseInt(totals.resident_set_bytes, 16) / 1048576;
    if (totals?.private_footprint_bytes) p.footprint = parseInt(totals.private_footprint_bytes, 16) / 1048576;
  }
  return out;
}

/** The renderer process's entry with its pid (the one with the most resident memory, if several). */
export function rendererOf(dump) {
  const r = Object.entries(dump).filter(([, p]) => /renderer/i.test(p.name));
  r.sort((a, b) => (b[1].rss ?? 0) - (a[1].rss ?? 0));
  return r[0] ? { pid: Number(r[0][0]), ...r[0][1] } : null;
}
