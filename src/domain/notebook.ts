// Notebooks de Python: o que é guardado e as mudanças nas células.
import { z } from 'zod';

const cellSchema = z.object({ id: z.string(), kind: z.enum(['code', 'text']), text: z.string() });
/** Só o que a pessoa escreveu. Os resultados são refeitos ao executar. */
export const notebookSchema = z.object({ id: z.string(), name: z.string(), base: z.string(), updatedAt: z.string(), cells: z.array(cellSchema) });
export type Notebook = z.infer<typeof notebookSchema>;
export type NotebookCell = z.infer<typeof cellSchema>;

export function insertCell(cells: NotebookCell[], cell: NotebookCell, at: number): NotebookCell[] {
  if (cells.some((c) => c.id === cell.id)) return cells;
  return cells.toSpliced(Math.max(0, Math.min(at, cells.length)), 0, cell);
}

export function moveCell(cells: NotebookCell[], id: string, by: -1 | 1): NotebookCell[] {
  const from = cells.findIndex((c) => c.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= cells.length) return cells;
  return cells.toSpliced(from, 1).toSpliced(to, 0, cells[from]!);
}

/** Nome livre para um notebook novo da base. */
export function freeName(taken: string[]): string {
  for (let n = 1; ; n++) if (!taken.includes(`Notebook ${n}`)) return `Notebook ${n}`;
}

/** Primeira célula de um notebook novo. */
export const firstCode = (table: string) => `import pandas as pd\n\n${table} = pd.read_csv("${table}.csv")\n${table}.head()`;
