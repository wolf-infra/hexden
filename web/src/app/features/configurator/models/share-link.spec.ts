import { partsList } from './parts';
import { type RackState, usedU } from './rack';
import { scadParams } from './scad';
import { decodeLink, encodeLink, initialState, linkSearch } from './share-link';
import { validate } from './validation';
import site from './site-links.json';

// site-links.json comes from running site/app.js itself (scripts/site-links.mjs).
const issues = (s: RackState) => validate(s).map((x) => [x.level, x.i, x.zone, x.msg]);
const open = (c: string) => initialState(`?c=${encodeURIComponent(c)}`);
const parts = (s: RackState) => partsList(s).map((p) => [p.name, p.qty, p.params]);

describe('share links (same format as site/app.js)', () => {
  it('encodes the defaults exactly as the site does', () => {
    const s = initialState('');
    expect(encodeLink(s)).toBe(site.defaultLink);
    expect(issues(s)).toEqual(site.defaultIssues);
    expect(scadParams(s)).toEqual(site.defaultParams);
    expect(parts(s)).toEqual(site.defaultParts);
  });

  it('matches the site on every catalogue device, panel and check, fixes included', () => {
    const s = open(site.catalogueLink);
    expect(encodeLink(s)).toBe(site.catalogueLink);
    expect(issues(s)).toEqual(site.catalogueIssues);
    expect(scadParams(s)).toEqual(site.catalogueParams);
    expect(parts(s)).toEqual(site.catalogueParts);
    const fixed = validate(s).map((x) => {
      if (!x.fix) return null;
      const c = structuredClone(s);
      x.fix(c);
      return encodeLink(c);
    });
    expect(fixed).toEqual(site.catalogueFixes);
  });

  it('round-trips a link made by the site, non-ASCII text included', () => {
    const s = open(site.customLink);
    expect(s.logo_text).toBe('Café ✓ é');
    expect(encodeLink(s)).toBe(site.customLink);
    expect(issues(s)).toEqual(site.customIssues);
    expect(scadParams(s)).toEqual(site.customParams);
  });

  it('reads an old `layout` link like the site, dropping junk', () => {
    const s = open(site.legacyLink);
    expect(encodeLink(s)).toBe(site.legacyDecoded);
    expect(issues(s)).toEqual(site.legacyIssues);
    expect(s.rows[0][0]).toEqual(['hp-mini', 'alpha']);
  });

  it('keeps the defaults for a broken link', () => {
    expect(encodeLink(initialState('?c=%%%not-base64'))).toBe(site.defaultLink);
    expect(encodeLink(initialState(`?c=${btoa('{"rows": 3')}`))).toBe(site.defaultLink);
  });

  it('writes ?c= with the link URL-encoded', () => {
    const s = initialState('');
    expect(linkSearch(s)).toBe(`?c=${encodeURIComponent(site.defaultLink)}`);
    expect(decodeLink(encodeLink(s))).toEqual(JSON.parse(JSON.stringify(s)));
  });

  it('treats link rows as untrusted', () => {
    const raw = {
      rack_u: 99,
      rack_d: 'x',
      printer: 'nope',
      nameplates: 'yes',
      colors: { frame: 'red', panel: '#000000' },
      rows: [
        [['hp-mini', '<script>alert(1)</script>'], ['rails'], ['vent']],
        [['keystone', 5], ['caddy', 9, 'true'], ['slots']],
        [['toaster'], ['none'], ['vent']],
        'nope',
      ],
    };
    const s = open(btoa(JSON.stringify(raw)));
    expect(s.rack_u).toBe(16);
    expect(s.rack_d).toBe(230);
    expect(s.printer).toBe('mega-pro');
    expect(s.nameplates).toBe(false);
    expect(s.colors).toEqual({ frame: '#F3F1EC', panel: '#000000', insert: '#F7F7F4' });
    expect(s.rows[0][0]).toEqual(['hp-mini', 'scriptaler']);
    expect(s.rows[1]).toEqual([['keystone', 8], ['caddy', 4, false], ['slots']]);
    expect(s.rows.length).toBe(16); // the 2 valid rows + 14 empty U
    expect(usedU(s)).toBe(16);
  });
});
