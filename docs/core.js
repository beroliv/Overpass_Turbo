// Pure query, geometry and GPX functions. No browser or service dependencies.
export const xml = value => String(value ?? '').replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
export const quote = value => JSON.stringify(String(value));
export const validPoint = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

function bboxClause(b) {
  if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite) || b[0] >= b[2] || b[1] >= b[3] || b[0] < -90 || b[2] > 90 || b[1] < -180 || b[3] > 180) throw new Error('Bitte einen kleineren Kartenausschnitt ohne Datumsgrenze wählen.');
  return `(${b.join(',')})`;
}

export function areaRelationIds(area) {
  const ids=[area.id,...(area.excludeRelationIds||[])];
  if(!ids.every(id=>Number.isSafeInteger(id)&&id>0&&id<Number.MAX_SAFE_INTEGER-3600000000)||new Set(ids).size!==ids.length)throw new Error('Ungültige Gebiets-ID.');
  return ids;
}
// Overpass requires the id: prefix for a list of IDs; a bare list is a bbox.
const relationSelector = ids => `rel(${ids.length>1?'id:':''}${ids.join(',')});`;
export function missingAreaRelations(area,elements) {
  const available=new Set((elements||[]).filter(e=>e.type==='area').map(e=>e.id-3600000000));
  return areaRelationIds(area).filter(id=>!available.has(id));
}
// Validation markers come back in the same response as the POIs.
export function queryResultElements(elements,area,custom=false) {
  if(!Array.isArray(elements))throw new Error('Die Antwort enthält keine OSM-Elemente.');
  if(!custom&&area?.kind==='relation'){
    const missing=missingAreaRelations(area,elements);
    if(missing.length)throw new Error('Nicht alle Overpass-Gebietsgrenzen sind verfügbar (OSM-Relationen: '+missing.join(', ')+'). Bitte einen anderen Server oder Gebietsausschnitt wählen.');
  }
  return elements.filter(e=>['node','way','relation'].includes(e.type));
}
export function areaQuery(area) {
  if (!area) throw new Error('Bitte zuerst ein Gebiet auswählen.');
  if (area.kind === 'relation') {
    const [id,...excluded]=areaRelationIds(area);
    const setup=`rel(${id}); map_to_area -> .gebiet;`+(excluded.length?`\n${relationSelector(excluded)} map_to_area -> .ausgeschlossen;`:'');
    let box=area.clipBbox||area.landBbox;
    if(area.clipBbox&&area.landBbox){
      bboxClause(area.clipBbox);bboxClause(area.landBbox);
      const a=area.clipBbox,b=area.landBbox;
      box=[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
      if(box[0]>=box[2]||box[1]>=box[3])throw new Error('Der Kartenausschnitt liegt ausserhalb des Festlands.');
    }
    return {setup,scope:'(area.gebiet)' + (box?bboxClause(box):''),excluded:excluded.length>0};
  }
  if (area.kind === 'around') {
    if (!validPoint(area) || !Number.isFinite(area.radius) || area.radius < 1 || area.radius > 100000) throw new Error('Ungültiger Umkreis.');
    return { setup: '', scope: `(around:${area.radius},${area.lat},${area.lon})` };
  }
  if (area.kind === 'bbox') {
    return { setup: '', scope: bboxClause(area.bbox) };
  }
  throw new Error('Unbekanntes Gebiet.');
}

export function buildQuery(area, filters, objectType = 'nwr', mode = 'auto') {
  if (!['nwr', 'node', 'way', 'relation'].includes(objectType)) throw new Error('Ungültiger Objekttyp.');
  if (!filters.length) throw new Error('Bitte mindestens einen Tag oder eine Vorlage auswählen.');
  const {setup, scope, excluded} = areaQuery(area);
  const clauses = filters.map(f => {
    if (!String(f.key).trim()) throw new Error('Ein Tag-Schlüssel fehlt.');
    if (f.op === 'exists') return `[${quote(f.key)}]`;
    if (!['=', '!=', '~'].includes(f.op)) throw new Error('Ungültiger Tag-Vergleich.');
    return `[${quote(f.key)}${f.op}${quote(f.value)}]`;
  }).join('');
  const selection=`${objectType}${clauses}${scope}`;
  const statement=excluded?`${selection}->.treffer;\n(.treffer; - ${objectType}.treffer(area.ausgeschlossen););`:`${selection};`;
  const markers=area.kind==='relation'?(excluded?'(.gebiet; .ausgeschlossen;); out ids;\n':'.gebiet out ids;\n'):'';
  return `[out:json][timeout:90][maxsize:67108864];\n${setup}\n${markers}${statement}\nout ${mode === 'points' ? 'center' : 'geom'};`;
}

export function splitGeometry(geometry = []) {
  const segments = [];
  let current = [];
  for (const p of geometry) {
    if (validPoint(p)) current.push({lat:p.lat, lon:p.lon});
    else { if (current.length > 1) segments.push(current); current = []; }
  }
  if (current.length > 1) segments.push(current);
  return segments;
}

export function normalizeElements(elements, mode = 'auto') {
  const byId = new Map();
  for (const el of elements) byId.set(`${el.type}/${el.id}`, el);
  const nodes = new Map(elements.filter(e => e.type === 'node' && validPoint(e)).map(e => [e.id, e]));
  const features = [];
  let skipped = 0;
  for (const [id, el] of byId) {
    if (!['node','way','relation'].includes(el.type)) continue;
    let segments = [];
    let point = validPoint(el) ? {lat:el.lat,lon:el.lon} : validPoint(el.center) ? el.center : null;
    if (el.type === 'way') segments = splitGeometry(el.geometry || (el.nodes || []).map(n => nodes.get(n)));
    if (el.type === 'relation') {
      for (const member of el.members || []) {
        // Never join separate members or bridge missing geometry.
        if (member.type === 'way' && !byId.has(`way/${member.ref}`)) segments.push(...splitGeometry(member.geometry));
      }
    }
    if (mode === 'points' && !point && segments.length) {
      const coords = segments.flat();
      const box = coords.reduce((b,p)=>[Math.min(b[0],p.lat),Math.min(b[1],p.lon),Math.max(b[2],p.lat),Math.max(b[3],p.lon)], [90,180,-90,-180]);
      point = {lat:(box[0]+box[2])/2,lon:(box[1]+box[3])/2};
    }
    const kind = mode !== 'points' && segments.length ? 'track' : point ? 'point' : null;
    if (!kind || (mode === 'lines' && kind !== 'track')) { skipped++; continue; }
    const tags = el.tags || {};
    features.push({id, osmType:el.type, osmId:el.id, name:tags['name:de'] || tags.name || tags.ref || `${tags.tourism || tags.amenity || tags.highway || 'OSM-Objekt'} ${el.id}`, tags, kind, point:kind === 'point' ? point : null, segments:kind === 'track' ? segments : []});
  }
  return {features, skipped};
}

export function makeGPX(features, {name = 'Mein Overlay', time = new Date().toISOString(), source = 'OpenStreetMap via Overpass API'} = {}) {
  if (!features.length) throw new Error('Keine Objekte für den Export ausgewählt.');
  const desc = f => xml(Object.entries(f.tags).map(([k,v]) => `${k}=${v}`).join('; '));
  const link = f => `<link href="https://www.openstreetmap.org/${f.osmType}/${f.osmId}"><text>OpenStreetMap</text></link>`;
  const coords = p => `lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}"`;
  const points = features.filter(f=>f.kind === 'point').map(f => `<wpt ${coords(f.point)}><name>${xml(f.name)}</name><desc>${desc(f)}</desc>${link(f)}</wpt>`);
  const tracks = features.filter(f=>f.kind === 'track').map(f => `<trk><name>${xml(f.name)}</name><desc>${desc(f)}</desc>${link(f)}${f.segments.map(s => `<trkseg>${s.map(p=>`<trkpt ${coords(p)} />`).join('')}</trkseg>`).join('')}</trk>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Overlay Studio" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 https://www.topografix.com/GPX/1/1/gpx.xsd"><metadata><name>${xml(name)}</name><desc>${xml(source)} · © OpenStreetMap contributors · ODbL</desc><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/1-0/</license></copyright><link href="https://www.openstreetmap.org/copyright"><text>Datenquelle und Lizenz</text></link><time>${xml(time)}</time></metadata>\n${points.join('\n')}\n${tracks.join('\n')}\n</gpx>`;
}

export function tagStats(features) {
  const counts = new Map();
  for (const f of features) for (const [key,value] of Object.entries(f.tags)) {
    const id = JSON.stringify([key,value]);
    const old = counts.get(id);
    counts.set(id, {key, value, count:(old?.count || 0)+1});
  }
  return [...counts.values()].sort((a,b)=>b.count-a.count || a.key.localeCompare(b.key));
}

export const safeFilename = name => (String(name).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,100) || 'overlay') + '.gpx';
