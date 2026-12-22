import { LEVEL_NAMES, type Level, type Trail } from './content';

export interface Idea {
  id: string;
  x: number;
  y: number;
  label: string;
  note: string;
  color: string;
}
export interface Link {
  id: string;
  from: string;
  to: string;
}
export interface MindMap {
  id: string;
  title: string;
  updatedAt: string;
  ideas: Idea[];
  links: Link[];
}

export const MAP_COLORS = ['#8453DE', '#BEA5FF', '#C23B7A', '#392065', '#3F5BD9', '#B0640F', '#12805C', '#645F71'];

/**
 * Trilha no centro, lições dos dois lados e conceitos ao lado de cada lição.
 * Trilha com níveis gera um mapa por nível: com todas as lições, o texto fica pequeno demais para ler.
 */
export function mapFromTrail(trail: Trail, id: string, now: Date, level?: Level): MindMap {
  const included = level ? trail.lessons.filter((l) => l.level === level) : trail.lessons;
  const ideas: Idea[] = [{ id: 'centro', x: 0, y: 0, label: trail.title, note: trail.description, color: '#BEA5FF' }];
  const links: Link[] = [];
  const add = (from: string, idea: Idea) => {
    ideas.push(idea);
    links.push({ id: `${from}>${idea.id}`, from, to: idea.id });
  };
  const ROW = 78;
  const GAP = 40;
  const sides = [included.filter((_, i) => i % 2 === 0), included.filter((_, i) => i % 2 === 1)];
  sides.forEach((lessons, side) => {
    const dir = side === 0 ? 1 : -1;
    const blocks = lessons.map((l) => ({ lesson: l, concepts: l.steps.flatMap((s) => (s.concept ? [s.concept] : [])) }));
    const heights = blocks.map((b) => Math.max(1, b.concepts.length) * ROW);
    let y = -(heights.reduce((a, b) => a + b, 0) + GAP * (blocks.length - 1)) / 2;
    blocks.forEach(({ lesson, concepts }, i) => {
      const h = heights[i]!;
      const color = MAP_COLORS[(trail.lessons.indexOf(lesson) * 2) % MAP_COLORS.length]!;
      add('centro', { id: lesson.id, x: dir * 270, y: y + h / 2 - ROW / 2, label: lesson.title, note: lesson.summary, color });
      concepts.forEach((c, j) =>
        add(lesson.id, { id: `${lesson.id}:${j}`, x: dir * 540, y: y + j * ROW, label: c.term, note: c.definition, color }),
      );
      y += h + GAP;
    });
  });
  return { id, title: `Mapa: ${trail.title}${level ? `, ${LEVEL_NAMES[level]}` : ''}`, updatedAt: now.toISOString(), ideas, links };
}

export function removeIdeas(map: MindMap, ids: string[]): MindMap {
  const gone = new Set(ids);
  return {
    ...map,
    ideas: map.ideas.filter((i) => !gone.has(i.id)),
    links: map.links.filter((l) => !gone.has(l.from) && !gone.has(l.to)),
  };
}
