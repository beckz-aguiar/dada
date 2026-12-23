import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** Marcação mínima dos textos: **negrito**, `código`, parágrafos e listas com hífen. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*.+?\*\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}
/** Texto de uma linha só, para títulos e rótulos. */
export const Inline = ({ text }: { text: string }) => <>{inline(text)}</>;
export function RichText({ text }: { text: string }) {
  return (
    <div className="rich">
      {text.trim().split(/\n\s*\n/).map((block, i) => {
        const lines = block.split('\n');
        return lines.every((l) => l.startsWith('- ')) ? (
          <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>
        ) : (
          <p key={i}>{inline(lines.join(' '))}</p>
        );
      })}
    </div>
  );
}

export function CodeBlock({ code }: { code: string }) {
  return <pre className="code" tabIndex={0}><code>{code.trimEnd()}</code></pre>;
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, show, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; show?: string; onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{show ?? value}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** Texto que descreve o que mudou no visual. */
export const Readout = ({ children }: { children: ReactNode }) => <p className="readout" aria-live="polite">{children}</p>;

export function Meter({ value, max, label, color }: { value: number; max: number; label: string; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}>
      <span style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/** Leva o foco ao título da tela, se ele se perdeu, para o teclado e o leitor de tela seguirem dali. */
export function focusTitle() {
  if (document.activeElement && document.activeElement !== document.body) return;
  const title = document.querySelector<HTMLElement>('.content h1');
  if (!title) return;
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
      // Volta a quem abriu; se foi apagado junto, ao título da tela.
      if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected) opener.focus();
      focusTitle();
    };
  }, [opener]);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function Confirm({ title, text, action, onYes, onNo }: { title: string; text: string; action: string; onYes: () => void; onNo: () => void }) {
  return (
    <Dialog title={title} onClose={onNo}>
      <p>{text}</p>
      <div className="row end">
        <button className="btn ghost" onClick={onNo}>Cancelar</button>
        <button className="btn danger" onClick={onYes}>{action}</button>
      </div>
    </Dialog>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="row">{children}</div>}
    </header>
  );
}
