import { ArrowLeft, Check, Eye } from 'lucide-react';
import { bases, findBase, sqlChallenges } from '../content';
import type { Base } from '../domain/bases';
import { LEVELS } from '../domain/sql';
import { useStore } from '../store';
import type { Data } from '../store/schema';
import { Meter, PageHead, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';

const solvedIn = (d: Data, base: Base) => sqlChallenges(base.id).filter((c) => d.solved[c.id]?.at).length;

/** Entrada do ambiente de SQL na aba Treinos. */
export function SqlList() {
  const { data, go } = useStore();
  return (
    <section><h2>Praticar SQL</h2>
      <p className="muted">Escreva consultas de verdade e resolva desafios corrigidos pelo resultado.</p>
      <ul className="list bases sql-list">{bases.map((b) => {
        const total = sqlChallenges(b.id).length;
        const done = solvedIn(data, b);
        return <li key={b.id}><button className="list-main" onClick={() => go({ page: 'desafios-sql', id: b.id })}><Icon name={b.icon} size={26} /><span><b>{b.title}</b><small>{done} de {total} desafios</small><Meter value={done} max={total} label={`Desafios resolvidos em ${b.title}`} /></span></button></li>;
      })}</ul>
    </section>
  );
}

/** Topo comum da consulta livre e da lista de desafios. */
export function SqlHead({ base, page }: { base: Base; page: 'sql' | 'desafios-sql' }) {
  const go = useStore((s) => s.go);
  return (
    <>
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title={`SQL: ${base.title}`} sub={base.summary}>
        <Segmented label="Base" value={base.id} options={bases.map((b) => ({ value: b.id, label: b.title }))} onChange={(id) => go({ page, id })} />
        <Segmented label="Modo" value={page} options={[{ value: 'desafios-sql', label: 'Desafios' }, { value: 'sql', label: 'Consulta livre' }]} onChange={(p) => go({ page: p, id: base.id })} />
      </PageHead>
    </>
  );
}

function Status({ state }: { state: Data['solved'][string] | undefined }) {
  if (!state) return null;
  if (!state.at) return <em className="state"><Eye size={16} aria-hidden /> Solução vista</em>;
  return <em className="state done"><Check size={16} aria-hidden /> {state.seen ? 'Praticado' : 'Resolvido'}</em>;
}

export function SqlChallengesPage({ id }: { id: string }) {
  const { data, go } = useStore();
  const base = findBase(id)!;
  const all = sqlChallenges(id);
  return (
    <main className="page wide">
      <SqlHead base={base} page="desafios-sql" />
      {LEVELS.map((level, i) => (
        <section key={level.title} aria-label={level.title}><h2>{level.title} <small className="muted">{level.xp} XP cada</small></h2>
          <ul className="list sql-challenges">{all.filter((c) => c.level === i + 1).map((c) => (
            <li key={c.id}><button className="list-main" onClick={() => go({ page: 'desafio-sql', id: c.id })}><span><b>{c.title}</b></span><Status state={data.solved[c.id]} /></button></li>
          ))}</ul>
        </section>
      ))}
    </main>
  );
}
