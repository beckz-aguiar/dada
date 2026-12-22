import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { trails } from '../src/content';
import { mapFromTrail, removeIdeas } from '../src/domain/mindmap';
import { doneIn, finish, isUnlocked } from '../src/store/progress';
import { emptyData, parseData } from '../src/store/schema';

const storage = createRequire(import.meta.url)('../electron/storage.cjs');
const now = new Date(2026, 0, 5, 10);
const sql = trails.find((t) => t.id === 'sql')!;
const lesson = sql.lessons[0]!;
const first = Object.fromEntries(lesson.exercises.map((e) => [`${lesson.id}/${e.id}`, true]));

describe('progresso', () => {
  it('concluir libera a próxima, dá XP, agenda revisão e conquista uma vez só', () => {
    const d0 = emptyData(now);
    expect(isUnlocked(d0, sql, 1)).toBe(false);
    const r = finish(d0, trails, { kind: 'lesson', lessonId: lesson.id, first }, now);
    expect(isUnlocked(r.data, sql, 1)).toBe(true);
    expect(isUnlocked(r.data, sql, 2)).toBe(false);
    expect(doneIn(r.data, sql)).toBe(1);
    expect(r.outcome).toMatchObject({ xp: 20, streak: 1, streakGrew: true, achievements: ['primeira-licao'] });
    expect(Object.keys(r.data.memory)).toHaveLength(lesson.exercises.length);
    const again = finish(r.data, trails, { kind: 'lesson', lessonId: lesson.id, first }, now);
    expect(again.outcome.achievements).toEqual([]);
    expect(parseData(JSON.stringify(again.data), now)).toEqual(again.data);
  });
  it('liberar tudo abre qualquer lição', () => {
    const d = emptyData(now);
    expect(isUnlocked({ ...d, settings: { ...d.settings, unlockAll: true } }, sql, 2)).toBe(true);
  });
  it('revisão recupera uma energia e cartão adiantado não dá XP', () => {
    const d = { ...emptyData(now), energy: { value: 2, updatedAt: now.getTime() } };
    expect(finish(d, trails, { kind: 'review', first }, now).data.energy.value).toBe(3);
    expect(finish(d, trails, { kind: 'cards', reviewed: 8, due: 0 }, now).outcome.xp).toBe(0);
  });
  it('recusa arquivo que não é do Dada', () => {
    expect(parseData('{"a":1}', now)).toBeNull();
    expect(parseData('oi', now)).toBeNull();
  });
});

describe('mapa gerado da trilha', () => {
  const map = mapFromTrail(sql, 'm', now);
  it('traz centro, lições e conceitos, sem sobreposição', () => {
    const conceptCount = sql.lessons.flatMap((l) => l.steps).filter((s) => s.concept).length;
    expect(map.ideas).toHaveLength(1 + sql.lessons.length + conceptCount);
    expect(map.links).toHaveLength(map.ideas.length - 1);
    expect(new Set(map.ideas.map((i) => `${i.x},${i.y}`)).size).toBe(map.ideas.length);
  });
  it('excluir uma ideia leva junto as ligações dela', () => {
    const cut = removeIdeas(map, [lesson.id]);
    expect(cut.links.some((l) => l.from === lesson.id || l.to === lesson.id)).toBe(false);
  });
});

describe('gravação em disco', () => {
  const temp = () => mkdtempSync(join(tmpdir(), 'dada-'));
  const doc = (n: number) => JSON.stringify({ app: 'dada', n });
  it('guarda a versão anterior e volta para ela se o atual corromper', () => {
    const dir = temp();
    storage.save(dir, doc(1));
    storage.save(dir, doc(2));
    expect(storage.load(dir)).toEqual({ text: doc(2), recovered: false });
    writeFileSync(join(dir, storage.FILE), '{"app":"da');
    expect(storage.load(dir)).toEqual({ text: doc(1), recovered: true });
    const kept = readdirSync(dir).find((f) => f.startsWith('dada.corrompido'))!;
    expect(readFileSync(join(dir, kept), 'utf8')).toBe('{"app":"da');
  });
  it('não grava conteúdo inválido por cima do bom', () => {
    const dir = temp();
    storage.save(dir, doc(1));
    expect(() => storage.save(dir, 'lixo')).toThrow();
    expect(storage.load(dir).text).toBe(doc(1));
  });
  it('portátil usa a pasta ao lado e recua quando não pode escrever', () => {
    const dir = temp();
    expect(storage.resolveDataDir({ portableDir: dir, userData: 'u' })).toBe(join(dir, 'DadaDados'));
    const file = join(dir, 'arquivo');
    writeFileSync(file, '');
    expect(storage.resolveDataDir({ portableDir: file, userData: 'u' })).toBe(join('u', 'dados'));
  });
});
