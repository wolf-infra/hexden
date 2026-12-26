// Reads the device catalogue from device() in rack-lib.scad, the one place sizes are kept, and
// writes models/devices.json (gitignored) for the app: categories in model order, each device's
// [w, d, h(, units, gap)] and the comment beside it (models it covers: source). A device added
// to the model shows up here on the next start, build or test run.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const scad = readFileSync(join(web, '../hardware/3d-prints/rack-lib.scad'), 'utf8');

/** device() in rack-lib.scad as [{ id, title, items: [{ k, dims, models }] }]. */
export function parse(src) {
  const start = src.indexOf('function device(name) =');
  if (start < 0) throw new Error('catalogue: no device() in rack-lib.scad');
  const cats = [];
  for (const line of src.slice(start).split('\n').slice(1)) {
    const dev = line.match(/^\s*name == "([\w-]+)" \? \[([\d., ]+)\] :\s*(?:\/\/\s*(.*))?$/);
    const cat = line.match(/^\s*\/\/\s*(.+?)\s*$/);
    if (dev) {
      if (!cats.length) throw new Error(`catalogue: ${dev[1]} comes before any category comment`);
      const comment = dev[3] ?? '';
      cats.at(-1).items.push({
        k: dev[1],
        dims: dev[2].split(',').map(Number),
        models: comment.includes(':') ? comment.slice(0, comment.indexOf(':')).trim() : comment,
      });
    } else if (cat) {
      const title = cat[1].split(',')[0]; // "Switches and routers, ports to the front": the title is before the comma
      cats.push({ id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), title, items: [] });
    } else if (/name == "custom"/.test(line) || !line.trim()) break;
  }
  const out = cats.filter((c) => c.items.length);
  if (!out.length) throw new Error('catalogue: no devices found in device()');
  return out;
}

const out = join(web, 'src/app/features/configurator/models/devices.json');
mkdirSync(dirname(out), { recursive: true });
const cats = parse(scad);
writeFileSync(out, JSON.stringify(cats, null, 1) + '\n');
console.log(
  `catalogue: ${cats.reduce((a, c) => a + c.items.length, 0)} devices in ${cats.length} categories`,
);
