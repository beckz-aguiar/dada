import { autocompletion, closeBrackets, closeBracketsKeymap, closeCompletion, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { bracketMatching, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { drawSelection, EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import { colors } from './editor';

export interface CellHandle { focus: () => void; insert: (text: string) => void }

/** Tab recua, porque em Python o recuo tem significado. Esc e depois Tab sai do editor. */
export function PythonEditor({ ref, label, initial, onRun, onChange, onFocus }: { ref: Ref<CellHandle>; label: string; initial: string; onRun: (next: boolean) => void; onChange: (text: string) => void; onFocus: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ onRun, onChange, onFocus });
  useEffect(() => { latest.current = { onRun, onChange, onFocus }; });

  // Antes da pintura, para a célula nova já poder receber o foco.
  useLayoutEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initial,
        extensions: [
          Prec.highest(keymap.of([
            { key: 'Mod-Enter', run: (v) => { closeCompletion(v); latest.current.onRun(false); return true; } },
            // Libera o Tab por dois segundos, mesmo quando o Esc também fecha as sugestões.
            { key: 'Escape', run: (v) => { v.setTabFocusMode(2000); return false; } },
            { key: 'Shift-Enter', run: () => { latest.current.onRun(true); return true; } },
          ])),
          lineNumbers(), history(), drawSelection(), bracketMatching(), closeBrackets(), autocompletion({ icons: false }),
          python(), indentUnit.of('    '), EditorState.tabSize.of(4), syntaxHighlighting(colors),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab]),
          placeholder('Escreva Python aqui'),
          EditorState.phrases.of({ Completions: 'Sugestões' }),
          EditorView.contentAttributes.of({ 'aria-describedby': 'editor-ajuda' }),
          // Sem isto, uma sugestão ainda em busca aparece por cima do resultado.
          EditorView.domEventHandlers({ blur: (_, v) => { closeCompletion(v); } }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) latest.current.onChange(u.state.doc.toString());
            if (u.focusChanged && u.view.hasFocus) latest.current.onFocus();
          }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // O editor guarda o próprio texto.
  }, []);
  useLayoutEffect(() => { view.current!.contentDOM.setAttribute('aria-label', label); }, [label]);

  useImperativeHandle(ref, () => ({
    focus: () => view.current!.focus(),
    insert: (text) => { const v = view.current!; v.dispatch(v.state.replaceSelection(text), { userEvent: 'input' }); v.focus(); },
  }), []);

  return <div className="editor" ref={host} />;
}
