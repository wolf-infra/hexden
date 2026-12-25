// Runs the pure part of site/app.js (catalogue, schema, rows, links, validate, scadParams, the
// parts list) in node and prints fixtures the Angular port must reproduce exactly
// (models/share-link.spec.ts). Regenerate with
//   node scripts/site-links.mjs ../site/app.js > src/app/features/configurator/models/site-links.json
// The pieces are cut at site/app.js's own section markers, so they follow the file as it changes.
import fs from 'node:fs';
const src = fs.readFileSync(process.argv[2], 'utf8');
const cut = (from, to) => {
  const a = src.indexOf(from),
    b = src.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error(`site-links: can't find ${a < 0 ? from : to} in site/app.js`);
  return src.slice(a, b);
};
const link = 'try {\n  const c = new URLSearchParams(location.search)'; // reading the page's link: skipped
const body = [
  cut('// ---- catalogue', link),
  cut('} catch { /* a broken link: keep the defaults */ }\n', '// ---- undo / redo').replace(
    /^.*\n/,
    '',
  ),
  cut('function hasTag(', 'function cellText('),
  cut('function partsList(', 'const FILAMENT'),
].join('\n');
const fresh = () =>
  new Function(
    body +
      `
return { state, loadLink, normalize, validate, scadParams, partsList, enc: () => btoa(unescape(encodeURIComponent(JSON.stringify(state)))),
  dec: (c) => JSON.parse(decodeURIComponent(escape(atob(c)))) };`,
  )();
const issues = (a) => a.validate().map((x) => [x.level, x.i, x.zone, x.msg]);
// what a fix changes, by applying each one to a fresh copy of the state
const fixes = (a) =>
  a.validate().map((x) => {
    if (!x.fix) return null;
    const b = fresh();
    b.loadLink(JSON.parse(JSON.stringify(a.state)));
    b.normalize();
    b.validate()
      .find((y) => y.msg === x.msg)
      .fix();
    return b.enc();
  });
const parts = (a) => a.partsList().map((p) => [p.name, p.qty, p.params]);
const out = {};

let a = fresh();
a.normalize();
out.defaultLink = a.enc();
out.defaultIssues = issues(a);
out.defaultParams = a.scadParams();
out.defaultParts = parts(a);

a.state.printer = 'bambu';
a.state.rack_u = 8;
a.state.logo_text = 'Café ✓ é';
a.state.colors.frame = '#112233';
a.state.preset = 'studio';
a.state.rows[0][0][1] = 'srv-01';
a.state.rows.push([['custom', 'box'], ['shelf', true, true], ['solid']]);
a.state.custom_device = [150, 150, 80];
a.normalize();
out.customLink = a.enc();
out.customIssues = issues(a);
out.customParams = a.scadParams();

// a link from an older site version: `layout` instead of `rows`, plus junk to drop
out.legacyLink = btoa(
  JSON.stringify({
    rack_u: 6,
    printer: 'nope',
    hex_d: 99,
    layout: [['hp-mini', 1, 'al pha!'], ['blank', 2], ['keystone'], ['nope']],
  }),
);
a = fresh();
a.loadLink(a.dec(out.legacyLink));
a.normalize();
out.legacyDecoded = a.enc();
out.legacyIssues = issues(a);

// the catalogue: a device of each kind and every panel, with each check tripped once
a = fresh();
a.loadLink({
  rack_u: 20,
  rack_d: 200,
  nut_shape: 'hex',
  front_screws: 'outer',
  fan: 'base',
  feet_h: 0,
  rows: [
    [['dell-micro', 'x'], ['rails'], ['vent']],
    [['drawer', 2], ['none'], ['vent']],
    [['fan', 92], ['none'], ['vent']],
    [['brush'], ['none'], ['slots']],
    [['open-shelf', 1], ['none'], ['vent']],
    [['pi-x2'], ['shelf', false, true], ['vent']],
    [['lite8-poe'], ['shelf', true, false], ['slots']],
    [['hdd-35'], ['shelf', false, false], ['vent']],
    [['ssd-25-x2'], ['shelf', false, false], ['vent']],
    [['keystone', 6], ['tray'], ['slots']],
    [['blank'], ['drawer'], ['vent']],
    [['fan', 7], ['tray', 'yes'], ['vent']],
  ],
});
a.normalize();
out.catalogueLink = a.enc();
out.catalogueIssues = issues(a);
out.catalogueFixes = fixes(a);
out.catalogueParams = a.scadParams();
out.catalogueParts = parts(a);

console.log(JSON.stringify(out, null, 1));
