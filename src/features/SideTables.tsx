import { COLUMN_TYPES, type Base } from '../domain/bases';
import { useStore } from '../store';

/** Dicionário resumido ao lado do editor. Clicar em um nome o escreve no código. */
export function SideTables({ base, onWrite, table = (name) => name, column = (name) => name }: { base: Base; onWrite: (text: string) => void; table?: (name: string) => string; column?: (name: string) => string }) {
  const go = useStore((s) => s.go);
  // Na simulação de entrevista, o atalho tiraria a pessoa do desafio.
  const inside = useStore((s) => s.route.page === 'simulacao');
  return (
    <div className="side-tables">
      {base.tables.map((t) => (
        <details key={t.name}>
          <summary><code>{t.name}</code></summary>
          <p className="muted">{t.row}</p>
          <button className="linkish" onClick={() => onWrite(table(t.name))}>Escrever {table(t.name)}</button>
          <ul>{t.columns.map((c) => <li key={c.name}><button title={c.text} aria-label={`Escrever ${c.name}`} onClick={() => onWrite(column(c.name))}><code>{c.name}</code></button><small>{COLUMN_TYPES[c.type]}{c.ref ? `, liga com ${c.ref}` : ''}</small></li>)}</ul>
        </details>
      ))}
      {!inside && <button className="linkish" onClick={() => go({ page: 'base', id: base.id })}>Dicionário completo</button>}
    </div>
  );
}
