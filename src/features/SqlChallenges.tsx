import { ArrowLeft, Check, Eye } from 'lucide-react';
import { bases, findBase, sqlChallenges } from '../content';
import type { Base } from '../domain/bases';
import { LEVELS } from '../domain/sql';
import { useStore } from '../store';
import type { Data } from '../store/schema';
import { Meter, PageHead, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';

/** Entrada de um ambiente na aba Treinos, com o progresso em cada base. */
export function LabList({ title, text, name, list, onOpen }: { title: string; text: string; name: string; list: (baseId: string) => { id: string }[]; onOpen: (baseId: string) => void }) {
  const solved = useStore((s) => s.data.solved);
  return (
    <section><h2>{title}</h2>
      <p className="muted">{text}</p>
      <ul className={`list bases lab-list ${name}-list`}>{bases.map((b) => {
        const total = list(b.id).length;
        const done = list(b.id).filter((c) => solved[c.id]?.at).length;
        return <li key={b.id}><button className="list-main" onClick={() => onOpen(b.id)}><Icon name={b.icon} size={26} /><span><b>{b.title}</b><small>{done} de {total} desafios</small><Meter value={done} max={total} label={`${title}: desafios resolvidos em ${b.title}`} /></span></button></li>;
      })}</ul>
    </section>
  );
}

/** Volta para Treinos ou, se a pessoa veio de um preparo, para ele. */
export function BackToPractice() {
  const { go, fromPrep } = useStore();
  return <button className="back" onClick={() => go(fromPrep ? { page: 'preparo', id: fromPrep } : { page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> {fromPrep ? 'Preparo' : 'Treinos'}</button>;
}

export function SqlList() {
  const go = useStore((s) => s.go);
  return <LabList title="Praticar SQL" text="Escreva consultas de verdade e resolva desafios corrigidos pelo resultado." name="sql" list={sqlChallenges} onOpen={(id) => go({ page: 'desafios-sql', id })} />;
}

/** Topo comum da consulta livre e da lista de desafios. */
export function SqlHead({ base, page }: { base: Base; page: 'sql' | 'desafios-sql' }) {
  const go = useStore((s) => s.go);
  return (
    <>
      <BackToPractice />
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

/** Desafios por nível, com a situação de cada um. */
export function ChallengeLevels({ list, onOpen }: { list: { id: string; title: string; level: number }[]; onOpen: (id: string) => void }) {
  const solved = useStore((s) => s.data.solved);
  return (
    <>
      {LEVELS.map((level, i) => (
        <section key={level.title} aria-label={level.title}><h2>{level.title} <small className="muted">{level.xp} XP cada</small></h2>
          <ul className="list challenges">{list.filter((c) => c.level === i + 1).map((c) => (
            <li key={c.id}><button className="list-main" onClick={() => onOpen(c.id)}><span><b>{c.title}</b></span><Status state={solved[c.id]} /></button></li>
          ))}</ul>
        </section>
      ))}
    </>
  );
}

export function SqlChallengesPage({ id }: { id: string }) {
  const go = useStore((s) => s.go);
  const base = findBase(id)!;
  const all = sqlChallenges(id);
  return (
    <main className="page wide">
      <SqlHead base={base} page="desafios-sql" />
      <ChallengeLevels list={all} onOpen={(c) => go({ page: 'desafio-sql', id: c })} />
    </main>
  );
}
