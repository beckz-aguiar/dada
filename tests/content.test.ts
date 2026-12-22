import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { trailSchema, type Exercise } from '../src/domain/content';
import { blanks } from '../src/domain/exercise';

const dir = new URL('../src/content/trilhas/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.yaml'));
const trails = files.map((f) => ({ f, raw: parse(readFileSync(new URL(f, dir), 'utf8')) }));

/** Opções visíveis ao mesmo tempo não podem se repetir: a tela as usa como chave. */
function options(ex: Exercise): string[][] {
  switch (ex.type) {
    case 'choice': return [[ex.correct, ...ex.wrong]];
    case 'multi': return [[...ex.correct, ...ex.wrong]];
    case 'order': return [ex.items];
    case 'match': return [ex.pairs.map((p) => p[0]), ex.pairs.map((p) => p[1])];
    case 'sort': return [Object.values(ex.groups).flat()];
    case 'fill': return [];
    case 'spot': return [];
  }
}

describe.each(trails)('trilha $f', ({ raw }) => {
  const parsed = trailSchema.safeParse(raw);
  it('segue o esquema', () => {
    expect(parsed.error?.issues ?? []).toEqual([]);
  });
  if (!parsed.success) return;
  const trail = parsed.data;

  it('tem visual interativo e conceito em cada lição', () => {
    for (const l of trail.lessons) {
      expect(l.steps.some((s) => s.widget), l.id).toBe(true);
      expect(l.steps.some((s) => s.concept), l.id).toBe(true);
    }
  });
  it('tem exercícios consistentes', () => {
    for (const l of trail.lessons) {
      expect(new Set(l.exercises.map((e) => e.id)).size, l.id).toBe(l.exercises.length);
      expect(new Set(l.exercises.map((e) => e.type)).size, `${l.id}: variedade`).toBeGreaterThanOrEqual(3);
      for (const ex of l.exercises) {
        const at = `${l.id}/${ex.id}`;
        for (const list of options(ex)) expect(new Set(list).size, at).toBe(list.length);
        if (ex.type === 'spot') expect(ex.errorLine, at).toBeLessThanOrEqual(ex.lines.length);
        if (ex.type === 'fill') {
          expect(blanks(ex.text).length, at).toBeGreaterThan(0);
          for (const x of ex.extra) expect(blanks(ex.text), at).not.toContain(x);
        }
        if (ex.type === 'sort') expect(Object.keys(ex.groups).length, at).toBeGreaterThan(1);
      }
    }
  });
});

it('não repete id de trilha nem de lição', () => {
  const ids = trails.flatMap(({ raw }) => [raw.id, ...raw.lessons.map((l: { id: string }) => l.id)]);
  expect(new Set(ids).size).toBe(ids.length);
});
