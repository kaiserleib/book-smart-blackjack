import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import '../src/art';
import '../src/gfx/ui';
import { SFX_IDS, SONG_IDS } from '../src/audio';
import { hasSprite } from '../src/gfx/sprite';
import { EVENT_TYPES } from './sim/harness';

// Modules are written apart, in parallel, and only agree on ids by convention: an
// sfx, song or sprite id that nothing defines fails silently at run time. This reads
// the source. When a ticket adds a sprite id prefix, add it to SPRITE_PREFIXES.

const SPRITE_PREFIXES = [
  'card',
  'rk',
  'suit',
  'chip',
  'vig',
  'table',
  'book',
  'stamp',
  'icon',
  'ui',
  'fx',
];

// Off since the integration ticket: every event is emitted and heard and every sound is
// played, except what the two exact lists below name. Turn it on only while a wave of
// parallel tickets lands events and sounds ahead of the code that uses them.
const BUILDING = false;

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

const FILES = sources('src').map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const ALL = FILES.map((f) => f.text).join('\n');

function matches(re: RegExp, text = ALL): string[] {
  return [...text.matchAll(re)].map((m) => m[1] as string);
}

describe('id audit', () => {
  const events = FILES.find((f) => f.path.endsWith(join('engine', 'events.ts')))!.text;
  const body = events.slice(events.indexOf('export interface GameEvents'));
  const keys = matches(/^ {2}([a-zA-Z]+): /gm, body.slice(0, body.indexOf('\n}\n')));

  it('every event in GameEvents has an emitter and a listener', () => {
    expect(keys.length).toBeGreaterThan(5);
    const emitted = new Set(matches(/\bemit\(\s*'([a-zA-Z]+)'/g));
    const heard = new Set(matches(/\bon\(\s*'([a-zA-Z]+)'/g));
    if (BUILDING) return;
    // Emitted by nobody on purpose: fx freezes the frame itself on a wrong play, and the
    // event stays in the contract for anything that wants a freeze later.
    const unemitted: string[] = ['hitstop'];
    expect(keys.filter((k) => !emitted.has(k)).sort()).toEqual(unemitted.sort());
    // Heard by nobody on purpose: a marker for tools and tests.
    // Views read `table.phase` and `world.prompt` instead; bots, tools and tests listen.
    const silent: string[] = ['insuranceOffered', 'promptOpened'];
    expect(keys.filter((k) => !heard.has(k)).sort()).toEqual(silent.sort());
  });

  it('the sim harness logs every event', () => {
    expect([...EVENT_TYPES].sort()).toEqual([...keys].sort());
  });

  it('every sfx id emitted has a preset, and every preset is used', () => {
    const used = new Set([
      ...matches(/emit\(\s*'sfx',\s*\{\s*id:\s*'([a-z_]+)'/g),
      // `cond ? 'a' : 'b'` forms and the menus' helper.
      ...matches(/emit\(\s*'sfx',\s*\{\s*id:[^}]*?\?\s*'([a-z_]+)'/g),
      ...matches(/emit\(\s*'sfx',\s*\{\s*id:[^}]*?:\s*'([a-z_]+)'/g),
      ...matches(/\bsfx\('([a-z_]+)'\)/g),
      ...matches(/\bplaySfx\('([a-z_]+)'/g),
      // A table of ids keyed by something else (`RESULT_SFX` in the table module).
      ...matches(/\b[A-Z]+_SFX\b[^=\n]*=\s*\{([^}]*)\}/g).flatMap((body) =>
        matches(/:\s*'([a-z_]+)'/g, body),
      ),
    ]);
    const known = new Set<string>(SFX_IDS);
    expect([...used].filter((id) => !known.has(id))).toEqual([]);
    if (!BUILDING) expect(SFX_IDS.filter((id) => !used.has(id))).toEqual([]);
  });

  it('every song requested exists', () => {
    const asked = new Set([
      ...matches(/emit\(\s*'songRequested',\s*\{\s*id:\s*'([a-z0-9_]+)'/g),
      ...matches(/\bplaySong\('([a-z0-9_]+)'/g),
      ...matches(/\bfadeTo\('([a-z0-9_]+)'/g),
    ]);
    expect(asked.size).toBeGreaterThan(0);
    expect([...asked].filter((id) => !SONG_IDS.includes(id))).toEqual([]);
  });

  it('every sprite id named in the source is defined', () => {
    const re = new RegExp(`'((?:${SPRITE_PREFIXES.join('|')})_[a-z0-9_]+)'`, 'g');
    const ids = new Set(matches(re));
    expect(ids.size).toBeGreaterThan(0);
    // Anything that looks like a sprite id is either a sprite or a sound.
    const sounds = new Set<string>(SFX_IDS);
    expect([...ids].filter((id) => !hasSprite(id) && !sounds.has(id))).toEqual([]);
  });
});
