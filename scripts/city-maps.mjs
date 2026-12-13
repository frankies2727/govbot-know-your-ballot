// District maps for the city guides (Chicago, Denver, Jacksonville, Oak Park): reading a
// city's official boundary layer from its ArcGIS server into the lookup's
// format, and drawing the hero's outline from it.

const UA = 'KnowYourBallot/1.0 (+https://github.com/frankies2727/govbot-know-your-ballot)';

/**
 * Every polygon in an ArcGIS feature layer, as the lookup reads them
 * (src/lookup.ts): [{ id, rings: [[lng, lat, lng, lat, …], …] }], in
 * longitude/latitude to 5 decimals (about a metre), simplified to ~10 m.
 * `id` names the feature from its attributes; a feature it returns no id for
 * is left out. `where` picks features (default: all of them).
 */
export async function readLayer(url, id, where = '1=1', extra = {}) {
  const q = new URLSearchParams({ where, outFields: '*', outSR: '4326', geometryPrecision: '5', maxAllowableOffset: '0.0001', f: 'json', ...extra });
  const res = await fetch(`${url}/query?${q}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(`${url}: ${body.error.message}`);
  const out = [];
  for (const f of body.features) {
    const key = id(f.attributes);
    if (key == null || !f.geometry?.rings) continue;
    const rings = f.geometry.rings.map((r) => r.flat());
    const same = out.find((x) => x.id === key); // one district drawn as several features
    if (same) same.rings.push(...rings); else out.push({ id: String(key), rings });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

/**
 * The hero's map: a city's districts (the lookup's own map), in the
 * projection the state outlines use, 600 px wide. Points closer than ~2 px to
 * the last kept one are dropped, which keeps the file small and the lines
 * clean.
 */
export function outlineOf(layer) {
  const { width, height, bbox, kx, ky, draw } = projection(layer);
  return { width, height, path: layer.flatMap((w) => w.rings).map(draw).join(''), bbox, kx, ky };
}

/** The projection outlineOf draws in: `layer`'s box, 600 px wide; `draw` turns one ring into an SVG path. */
function projection(layer) {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const w of layer) for (const r of w.rings) for (let i = 0; i < r.length; i += 2) {
    x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]);
  }
  const kx = 600 / (x1 - x0);
  const ky = kx / Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const draw = (r) => {
    const out = [];
    for (let i = 0; i < r.length; i += 2) {
      const p = [Math.round((r[i] - x0) * kx), Math.round((y1 - r[i + 1]) * ky)];
      const last = out[out.length - 1];
      if (!last || Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) >= 2) out.push(p);
    }
    return out.length > 2 ? `M${out.map((p) => p.join(' ')).join('L')}Z` : '';
  };
  return { width: 600, height: Math.round((y1 - y0) * ky), bbox: [+x0.toFixed(4), +y0.toFixed(4), +x1.toFixed(4), +y1.toFixed(4)], kx: +kx.toFixed(3), ky: +ky.toFixed(3), draw };
}

/**
 * A place's own boundary from the Census Bureau's TIGERweb (Places layer), in the same
 * format as readLayer: for a guide's map when its precinct layer can't be read. `name`
 * as the Census spells it ("River Forest village"), `state` its FIPS code ("17").
 */
export async function censusPlace(name, state) {
  const url = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Places_CouSub_ConCity_SubMCD/MapServer/4';
  const layer = await readLayer(url, (a) => a.NAME, `NAME='${name.replace(/'/g, "''")}' AND STATE='${state}'`);
  if (!layer.length) throw new Error(`${name}: not in the Census places layer`);
  return layer;
}

const inRing = (x, y, r) => {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  }
  return inside;
};

/**
 * A town drawn as its city blocks (the Census Bureau's 2020 tabulation blocks inside
 * `place`, a censusPlace layer), in outlineOf's projection of the place: the hero's
 * street map, where the gaps between blocks read as the streets. Each block takes one of
 * `colours` colours, fixed by its id so the picture is the same every build; `blocks`
 * holds one SVG path per colour.
 */
export async function blocksOf(place, colours = 8) {
  const url = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/2';
  const { width, height, bbox, kx, ky, draw } = projection(place);
  const blocks = await readLayer(url, (a) => a.GEOID, `STATE='17'`, {
    geometry: bbox.join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', maxAllowableOffset: '0.00003',
  });
  const rings = place.flatMap((p) => p.rings);
  // A block is the town's when a point inside it is: its first two vertices' midpoint nudged toward its centre.
  const inside = (b) => {
    const r = b.rings[0];
    let cx = 0, cy = 0;
    for (let i = 0; i < r.length; i += 2) { cx += r[i]; cy += r[i + 1]; }
    cx /= r.length / 2; cy /= r.length / 2;
    return rings.some((ring) => inRing(cx, cy, ring));
  };
  const hash = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % colours;
  const mine = blocks.filter(inside);
  if (!mine.length) throw new Error('no blocks inside the place');
  // One path per colour: a handful of shapes for the browser to draw, not a thousand.
  const byColour = Array.from({ length: colours }, () => '');
  for (const b of mine) byColour[hash(b.id)] += b.rings.map(draw).join('');
  return { width, height, bbox, kx, ky, outline: rings.map(draw).join(''), blocks: byColour };
}
