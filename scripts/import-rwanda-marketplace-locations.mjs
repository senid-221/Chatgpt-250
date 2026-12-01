import { neon } from '@neondatabase/serverless';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error('DATABASE_URL is required.');
const sql = neon(DATABASE_URL);
const layerUrl = 'https://gis-server.statistics.gov.rw/server/rest/services/Hosted/Cell_Boundary_2022__Open_Data_/FeatureServer/3/query';
const fields = 'province,province_id,district,district_id,sector,sector_id,cell,cell_id,village,village_id';
const nodes = new Map();

function add(level, code, name, parentId) {
  if (!code || !name) return;
  const id = `rw:${level}:${code}`;
  nodes.set(id, { id, parentId, level, code: String(code), name: String(name).trim() });
  return id;
}

async function fetchAll() {
  const records = [];
  let offset = 0;
  for (;;) {
    const url = new URL(layerUrl);
    url.search = new URLSearchParams({
      where: '1=1', outFields: fields, returnGeometry: 'false',
      orderByFields: 'objectid ASC', resultOffset: String(offset),
      resultRecordCount: '2000', f: 'json',
    }).toString();
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`NISR GIS request failed: HTTP ${response.status}`);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || 'NISR GIS returned an error.');
    const page = payload.features || [];
    records.push(...page.map((feature) => feature.attributes || {}));
    if (!payload.exceededTransferLimit && page.length < 2000) break;
    offset += page.length;
    if (!page.length) break;
  }
  return records;
}

const records = await fetchAll();
for (const row of records) {
  const province = add('province', row.province_id, row.province, null);
  const district = add('district', row.district_id, row.district, province);
  const sector = add('sector', row.sector_id, row.sector, district);
  const cell = add('cell', row.cell_id, row.cell, sector);
  add('village', row.village_id, row.village, cell);
}
if (!nodes.size) throw new Error('NISR returned no administrative locations; refusing to write an empty directory.');

const all = [...nodes.values()];
for (let start = 0; start < all.length; start += 250) {
  const chunk = all.slice(start, start + 250);
  const values = [];
  const tuples = chunk.map((node, i) => {
    const n = i * 4;
    values.push(node.id, node.parentId, node.level, node.code, node.name);
    return `($${n+1},$${n+2},$${n+3},$${n+4},$${n+5},'NISR Rwanda 2022 administrative boundaries',now())`;
  });
  await sql.query(
    `INSERT INTO marketplace_locations (location_id,parent_id,level,code,name,source,updated_at)
     VALUES ${tuples.join(',')}
     ON CONFLICT (location_id) DO UPDATE SET parent_id=EXCLUDED.parent_id,level=EXCLUDED.level,
       code=EXCLUDED.code,name=EXCLUDED.name,source=EXCLUDED.source,updated_at=now()`,
    values
  );
}
const counts = Object.fromEntries(['province','district','sector','cell','village'].map((level) =>
  [level, all.filter((node) => node.level === level).length]));
console.log(JSON.stringify({ imported: all.length, counts, source: layerUrl }, null, 2));
