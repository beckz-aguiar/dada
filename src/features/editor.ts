import { HighlightStyle } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

export interface EditorHandle {
  text: () => string;
  /** Troca tudo; Ctrl+Z traz o texto anterior de volta. */
  replace: (text: string) => void;
  insert: (text: string) => void;
}

/** Cores comuns aos editores de SQL e de Python. */
export const colors = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.bool, t.null], color: 'var(--link)', fontWeight: '650' },
  { tag: [t.string, t.special(t.string)], color: 'var(--good-ink)' },
  { tag: t.number, color: 'var(--bad-ink)' },
  { tag: t.comment, color: 'var(--muted)', fontStyle: 'italic' },
]);
