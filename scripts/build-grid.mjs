// F17 — Builds the playable grid of Rosario from the city's block data.
// Usage: node scripts/build-grid.mjs [path/to/migration.sql]
// - Downloads blocks (WFS, EPSG:22185) to scripts/data/manzanas.gml (cached).
// - Computes one cell per block centroid (SPEC 8 formulas, SPEC 10 params).
// - Mask: cells with blocks + enclosed holes, largest 4-connected component, + base 3x3.
// - Writes the SQL migration and public/manzanas.geojson (simplified, WGS84).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import proj4 from 'proj4';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'scripts', 'data');
const GML = path.join(DATA_DIR, 'manzanas.gml');
const GEOJSON = path.join(ROOT, 'public', 'manzanas.geojson');
const WFS_URL =
  'https://infomapa.rosario.gov.ar/wms/planobase?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=manzanas';
const SRC =
  '+proj=tmerc +lat_0=-90 +lon_0=-60 +k=1 +x_0=5500000 +y_0=0 +ellps=WGS84 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';
const toWgs = proj4(SRC, 'WGS84');
const SIMPLIFY_M = Number(process.env.SIMPLIFY_M ?? 2);

const MAP = {
  id: 'rosario', name: 'Rosario', country: 'Argentina', status: 'live', sort: 1,
  lat0: -32.95, lng0: -60.67, kx: 93413.68, ky: 110574, angle_deg: -11.99,
  cell_u: 131.95, cell_v: 134.2, origin_u: -10629.03, origin_v: -9615.74,
  cols: 129, rows: 133, view_lat: -32.95, view_lng: -60.665, view_zoom: 11.6,
};
const TEAMS = [
  { id: 'central', map_id: 'rosario', name: 'Rosario Central', initials: 'RC', color_primary: '#1E4FD8',
    color_secondary: '#FFD100', crest_url: '/escudos/central.svg', base_lat: -32.914, base_lng: -60.674, sort: 1 },
  { id: 'newells', map_id: 'rosario', name: "Newell's Old Boys", initials: 'NOB', color_primary: '#D7263D',
    color_secondary: '#111111', crest_url: '/escudos/newells.svg', base_lat: -32.956, base_lng: -60.661, sort: 2 },
];

// ---- 1. Download (cached) ----
async function ensureData() {
  if (fs.existsSync(GML) && fs.statSync(GML).size > 1e6) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(WFS_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fs.writeFileSync(GML, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (e) {
      console.error(`Download attempt ${attempt} failed: ${e.message}`);
    }
  }
  throw new Error('Could not download blocks. Use Plan B: seed_map_cells(\'rosario\', true).');
}

// ---- Grid formulas (SPEC 8) ----
const th = (MAP.angle_deg * Math.PI) / 180;
function cellOf(lat, lng) {
  const x = (lng - MAP.lng0) * MAP.kx;
  const y = (lat - MAP.lat0) * MAP.ky;
  const u = x * Math.cos(th) + y * Math.sin(th);
  const v = -x * Math.sin(th) + y * Math.cos(th);
  return [Math.floor((u - MAP.origin_u) / MAP.cell_u), Math.floor((v - MAP.origin_v) / MAP.cell_v)];
}

// ---- Geometry helpers (projected meters) ----
function centroid(ring) {
  let a = 0, cx = 0, cy = 0;
  for (let k = 0; k < ring.length - 1; k++) {
    const [x0, y0] = ring[k], [x1, y1] = ring[k + 1];
    const f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-9) {
    const n = ring.length;
    return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

function simplify(pts, tol) {
  if (pts.length <= 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const [ax, ay] = pts[s], [bx, by] = pts[e];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let maxD = -1, idx = -1;
    for (let k = s + 1; k < e; k++) {
      const [px, py] = pts[k];
      let d;
      if (len2 === 0) d = Math.hypot(px - ax, py - ay);
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      }
      if (d > maxD) { maxD = d; idx = k; }
    }
    if (maxD > tol) { keep[idx] = 1; stack.push([s, idx], [idx, e]); }
  }
  const out = pts.filter((_, k) => keep[k]);
  return out.length >= 4 ? out : pts;
}

await ensureData();
const text = fs.readFileSync(GML, 'latin1');

// ---- 2. Parse polygons ----
const rings = [];
for (const m of text.matchAll(/<gml:posList[^>]*>([^<]+)<\/gml:posList>/g)) {
  const nums = m[1].trim().split(/\s+/).map(Number);
  const ring = [];
  for (let k = 0; k + 1 < nums.length; k += 2) ring.push([nums[k], nums[k + 1]]);
  if (ring.length >= 3) rings.push(ring);
}

// ---- 3. Cells with a block centroid ----
const { cols, rows } = MAP;
const has = new Uint8Array(cols * rows);
let outside = 0;
const features = [];
for (const ring of rings) {
  const [cx, cy] = centroid(ring);
  const [lng, lat] = toWgs.forward([cx, cy]);
  const [i, j] = cellOf(lat, lng);
  if (i >= 0 && i < cols && j >= 0 && j < rows) has[j * cols + i] = 1;
  else outside++;
  const simp = simplify(ring, SIMPLIFY_M).map((p) => {
    const [x, y] = toWgs.forward(p);
    return [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6];
  });
  const first = simp[0], last = simp[simp.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) simp.push(first);
  features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [simp] } });
}

// ---- 4. Mask ----
// 4a. Fill holes: empty cells not connected to the border (via empty cells) are playable.
const play = Uint8Array.from(has);
const reach = new Uint8Array(cols * rows);
const queue = [];
const nb = (idx) => {
  const i = idx % cols, j = (idx / cols) | 0, out = [];
  if (i > 0) out.push(idx - 1);
  if (i < cols - 1) out.push(idx + 1);
  if (j > 0) out.push(idx - cols);
  if (j < rows - 1) out.push(idx + cols);
  return out;
};
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
  if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1) {
    const idx = j * cols + i;
    if (!has[idx] && !reach[idx]) { reach[idx] = 1; queue.push(idx); }
  }
}
while (queue.length) {
  const idx = queue.pop();
  for (const n of nb(idx)) if (!has[n] && !reach[n]) { reach[n] = 1; queue.push(n); }
}
for (let k = 0; k < play.length; k++) if (!has[k] && !reach[k]) play[k] = 1;

// 4b. Keep the largest 4-connected component.
const comp = new Int32Array(cols * rows).fill(-1);
let best = -1, bestSize = 0, c = 0;
for (let k = 0; k < play.length; k++) {
  if (!play[k] || comp[k] >= 0) continue;
  let size = 0;
  comp[k] = c; queue.push(k);
  while (queue.length) {
    const idx = queue.pop(); size++;
    for (const n of nb(idx)) if (play[n] && comp[n] < 0) { comp[n] = c; queue.push(n); }
  }
  if (size > bestSize) { bestSize = size; best = c; }
  c++;
}
const final = new Uint8Array(cols * rows);
for (let k = 0; k < play.length; k++) if (comp[k] === best) final[k] = 1;

// 4c. Base 3x3 cells are always playable.
let forced = 0;
const bases = [];
for (const t of TEAMS) {
  const [bi, bj] = cellOf(t.base_lat, t.base_lng);
  bases.push(`${t.id}: (${bi}, ${bj})`);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const k = (bj + dj) * cols + (bi + di);
    if (!final[k]) { final[k] = 1; forced++; }
  }
}

const cells = [];
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (final[j * cols + i]) cells.push([i, j]);

// ---- 5. Migration ----
const q = (v) => (v === null ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const mapCols = Object.keys(MAP);
const teamCols = Object.keys(TEAMS[0]);
let sql = `-- F17: Rosario map, teams and playable cells (generated by scripts/build-grid.mjs)\n\n`;
sql += `insert into public.maps (${mapCols.join(', ')})\nvalues (${mapCols.map((k) => q(MAP[k])).join(', ')})\non conflict (id) do nothing;\n\n`;
sql += `insert into public.teams (${teamCols.join(', ')})\nvalues\n${TEAMS.map((t) => `  (${teamCols.map((k) => q(t[k])).join(', ')})`).join(',\n')}\non conflict (id) do nothing;\n\n`;
for (let k = 0; k < cells.length; k += 500) {
  const chunk = cells.slice(k, k + 500);
  sql += `insert into public.cells (map_id, x, y) values\n`;
  sql += chunk.map(([i, j]) => `('rosario',${i},${j})`).join(',') + `\non conflict do nothing;\n\n`;
}
sql += `select public.seed_map_cells('rosario', false);\n`;

const migArg = process.argv[2];
if (migArg) fs.writeFileSync(path.resolve(migArg), sql);

// ---- 6. GeoJSON ----
const geojson = JSON.stringify({ type: 'FeatureCollection', features });
fs.writeFileSync(GEOJSON, geojson);

// ---- 7. Report ----
console.log(`Blocks parsed: ${rings.length} (outside grid: ${outside})`);
console.log(`Cells with blocks: ${has.reduce((s, v) => s + v, 0)}`);
console.log(`Playable cells: ${cells.length} (forced base cells: ${forced})`);
console.log(`Base centers: ${bases.join(' | ')} (base cells: ${TEAMS.length * 9})`);
console.log(`GeoJSON: ${(Buffer.byteLength(geojson) / 1024 / 1024).toFixed(2)} MB`);
console.log(migArg ? `Migration written: ${migArg}` : 'No migration path given (pass it as argument).');
