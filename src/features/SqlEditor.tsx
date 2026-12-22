import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { sql, SQLite } from '@codemirror/lang-sql';
import { bracketMatching, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { BaseTable } from '../domain/bases';

export interface EditorHandle {
  text: () => string;
  /** Troca tudo; Ctrl+Z traz o texto anterior de volta. */
  replace: (text: string) => void;
  insert: (text: string) => void;
}

const colors = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.bool, t.null], color: 'var(--link)', fontWeight: '650' },
  { tag: [t.string, t.special(t.string)], color: 'var(--good-ink)' },
  { tag: t.number, color: 'var(--bad-ink)' },
  { tag: t.comment, color: 'var(--muted)', fontStyle: 'italic' },
]);

/** Tab sai do editor, para que ninguém fique preso nele pelo teclado. */
export function SqlEditor({ ref, tables, initial, onRun, onChange }: { ref: Ref<EditorHandle>; tables: BaseTable[]; initial: string; onRun: () => void; onChange: (text: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ onRun, onChange });
  useEffect(() => { latest.current = { onRun, onChange }; });

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initial,
        extensions: [
          Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { latest.current.onRun(); return true; } }])),
          lineNumbers(), history(), drawSelection(), bracketMatching(), closeBrackets(), autocompletion({ icons: false }), highlightActiveLine(),
          sql({ dialect: SQLite, schema: Object.fromEntries(tables.map((x) => [x.name, x.columns.map((c) => c.name)])), upperCaseKeywords: true }),
          syntaxHighlighting(colors),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...historyKeymap, ...defaultKeymap]),
          placeholder(`SELECT *\nFROM ${tables[0]!.name}\nLIMIT 10;`),
          EditorState.phrases.of({ Completions: 'Sugestões' }),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': 'Consulta SQL', 'aria-describedby': 'editor-ajuda' }),
          EditorView.updateListener.of((u) => { if (u.docChanged) latest.current.onChange(u.state.doc.toString()); }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // O editor guarda o próprio texto; só recria se a base mudar.
  }, [tables]);

  useImperativeHandle(ref, () => ({
    text: () => view.current!.state.doc.toString(),
    replace: (text) => { const v = view.current!; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text }, selection: { anchor: text.length }, userEvent: 'input' }); v.focus(); },
    insert: (text) => { const v = view.current!; v.dispatch(v.state.replaceSelection(text), { userEvent: 'input' }); v.focus(); },
  }), []);

  return (
    <div className="editor">
      <div ref={host} />
      <p id="editor-ajuda" className="muted">Ctrl+Enter executa. Tab sai do editor.</p>
    </div>
  );
}
