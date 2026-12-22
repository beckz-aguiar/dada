import { describe, expect, it } from 'vitest';
import { firstCode, freeName, insertCell, moveCell, type NotebookCell } from '../src/domain/notebook';
import { emptyData, parseData } from '../src/store/schema';

const cell = (id: string): NotebookCell => ({ id, kind: 'code', text: id });
const cells = ['a', 'b', 'c'].map(cell);
const ids = (list: NotebookCell[]) => list.map((c) => c.id).join('');

describe('células do notebook', () => {
  it('insere, sem repetir nem sair da lista', () => {
    expect(ids(insertCell(cells, cell('x'), 1))).toBe('axbc');
    expect(ids(insertCell(cells, cell('x'), 99))).toBe('abcx');
    expect(insertCell(cells, cell('b'), 0)).toBe(cells);
  });
  it('move uma posição e para nas pontas', () => {
    expect(ids(moveCell(cells, 'b', -1))).toBe('bac');
    expect(ids(moveCell(cells, 'b', 1))).toBe('acb');
    expect(moveCell(cells, 'a', -1)).toBe(cells);
    expect(moveCell(cells, 'c', 1)).toBe(cells);
    expect(moveCell(cells, 'x', 1)).toBe(cells);
    expect(ids(cells)).toBe('abc');
  });
  it('dá um nome livre', () => {
    expect(freeName([])).toBe('Notebook 1');
    expect(freeName(['Notebook 1', 'Vendas', 'Notebook 3'])).toBe('Notebook 2');
  });
  it('é lido de volta como foi guardado', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    const data = { ...emptyData(now), notebooks: [{ id: 'n', name: 'N', base: 'loja', updatedAt: now.toISOString(), cells: [{ id: 'a', kind: 'code' as const, text: firstCode('pedidos') }, { id: 'b', kind: 'text' as const, text: '# Título' }] }] };
    expect(parseData(JSON.stringify(data), now)).toEqual(data);
  });
});
