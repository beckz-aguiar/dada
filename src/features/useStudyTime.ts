import { useEffect } from 'react';
import { BEAT_MS, studied } from '../domain/study';
import { beforeClose, useStore } from '../store';

const FLUSH_MS = 30_000;
const SIGNALS = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;

/** Conta o tempo ativo enquanto a tela de estudo estiver aberta. */
export function useStudyTime(source: string, active = true) {
  useEffect(() => {
    if (!active) return;
    let from = Date.now();
    let flushed = from;
    let lastInput = from;
    let focused = document.hasFocus();
    let pending: Record<string, number> = {};

    const beat = () => {
      const to = Date.now();
      for (const [day, ms] of Object.entries(studied({ from, to, lastInput, focused }))) pending[day] = (pending[day] ?? 0) + ms;
      from = to;
    };
    const flush = () => {
      beat();
      flushed = from;
      if (Object.keys(pending).length) useStore.getState().addStudy(source, pending);
      pending = {};
    };
    const onInput = () => { lastInput = Date.now(); };
    const onBlur = () => { beat(); focused = false; };
    const onFocus = () => { beat(); focused = true; onInput(); };
    const timer = setInterval(() => (Date.now() - flushed >= FLUSH_MS ? flush() : beat()), BEAT_MS);

    for (const s of SIGNALS) window.addEventListener(s, onInput, { passive: true });
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    beforeClose.add(flush);
    return () => {
      flush();
      clearInterval(timer);
      for (const s of SIGNALS) window.removeEventListener(s, onInput);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      beforeClose.delete(flush);
    };
  }, [source, active]);
}
