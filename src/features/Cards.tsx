import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MAP_COLORS } from '../domain/mindmap';
import { GRADES, intervalText, isDue, review, type Grade } from '../domain/srs';
import { uid, useStore } from '../store';
import type { Outcome } from '../store/progress';
import type { Card, Deck } from '../store/schema';
import { Confirm, Dialog, PageHead } from '../ui/bits';
import { CARD_ICONS, Icon } from '../ui/Icon';
import { Mark } from '../ui/Brand';
import { Result, SessionFrame } from './Session';
import { useStudyTime } from './useStudyTime';

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const names = ['Violeta', 'Lavanda', 'Rosa', 'Roxo', 'Azul', 'Âmbar', 'Verde', 'Cinza'];
  return <div className="swatches" role="group" aria-label="Cor">{MAP_COLORS.map((c, i) => <button key={c} type="button" aria-label={names[i]} aria-pressed={c === value} style={{ background: c }} onClick={() => onChange(c)} />)}</div>;
}
function IconPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return <div className="icons" role="group" aria-label="Símbolo">{CARD_ICONS.map((n) => <button key={n} type="button" aria-label={n} aria-pressed={n === value} onClick={() => onChange(n)}><Icon name={n} size={20} /></button>)}</div>;
}

function CardFace({ card, side }: { card: Pick<Card, 'front' | 'back' | 'hint' | 'color' | 'icon'>; side: 'front' | 'back' }) {
  return (
    <div className={`card-face ${side}`} style={{ '--c': card.color } as React.CSSProperties}>
      <span className="card-icon"><Icon name={card.icon} size={24} /></span>
      <p>{side === 'front' ? card.front || 'Frente do cartão' : card.back || 'Verso do cartão'}</p>
      {side === 'front' && card.hint && <small>Dica: {card.hint}</small>}
    </div>
  );
}

function DeckForm({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const [d, setD] = useState(deck);
  return (
    <Dialog title={deck.name ? 'Editar baralho' : 'Novo baralho'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); useStore.getState().saveDeck({ ...d, name: d.name.trim() }); onClose(); }}>
        <label>Nome<input autoFocus required pattern=".*\S.*" maxLength={60} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
        <ColorPicker value={d.color} onChange={(color) => setD({ ...d, color })} />
        <IconPicker value={d.icon} onChange={(icon) => setD({ ...d, icon })} />
        <div className="row end"><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn">Salvar baralho</button></div>
      </form>
    </Dialog>
  );
}

function CardForm({ card, onClose }: { card: Omit<Card, 'memory'>; onClose: () => void }) {
  const [c, setC] = useState(card);
  const isNew = !card.front;
  return (
    <Dialog title={isNew ? 'Novo cartão' : 'Editar cartão'} onClose={onClose}>
      <form className="card-form" onSubmit={(e) => { e.preventDefault(); useStore.getState().saveCard({ ...c, front: c.front.trim(), back: c.back.trim(), hint: c.hint.trim() }); onClose(); }}>
        <div>
          <label>Frente<textarea autoFocus required rows={2} value={c.front} onChange={(e) => setC({ ...c, front: e.target.value })} /></label>
          <label>Verso<textarea required rows={3} value={c.back} onChange={(e) => setC({ ...c, back: e.target.value })} /></label>
          <label>Dica (opcional)<input value={c.hint} onChange={(e) => setC({ ...c, hint: e.target.value })} /></label>
          <ColorPicker value={c.color} onChange={(color) => setC({ ...c, color })} />
          <IconPicker value={c.icon} onChange={(icon) => setC({ ...c, icon })} />
        </div>
        <div className="preview" aria-label="Prévia"><CardFace card={c} side="front" /><CardFace card={c} side="back" /></div>
        <div className="row end full"><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={!c.front.trim() || !c.back.trim()}>Salvar cartão</button></div>
      </form>
    </Dialog>
  );
}

export function DecksPage() {
  const { data, go } = useStore();
  const [editing, setEditing] = useState<Deck | null>(null);
  const now = new Date();
  const due = data.cards.filter((c) => isDue(c.memory, now)).length;
  return (
    <main className="page">
      <PageHead title="Cartões" sub="Monte baralhos do seu jeito. Eles voltam na hora certa para fixar.">
        {due > 0 && <button className="btn" onClick={() => go({ page: 'estudar', id: null })}>Estudar {due} {due === 1 ? 'vencido' : 'vencidos'}</button>}
        <button className="btn ghost" onClick={() => setEditing({ id: uid(), name: '', color: MAP_COLORS[0]!, icon: 'Lightbulb' })}><Plus size={18} aria-hidden /> Novo baralho</button>
      </PageHead>
      {data.decks.length === 0 ? (
        <div className="empty"><Mark /><p>Você ainda não tem baralhos. Crie um aqui ou use "Guardar cartão" durante uma explicação.</p></div>
      ) : (
        <div className="cards-grid">
          {data.decks.map((d) => {
            const mine = data.cards.filter((c) => c.deckId === d.id);
            const n = mine.filter((c) => isDue(c.memory, now)).length;
            return <button key={d.id} className="deck" style={{ '--c': d.color } as React.CSSProperties} onClick={() => go({ page: 'baralho', id: d.id })}><span className="card-icon"><Icon name={d.icon} size={26} /></span><b>{d.name}</b><small>{mine.length} {mine.length === 1 ? 'cartão' : 'cartões'}{n > 0 && `, ${n} para hoje`}</small></button>;
          })}
        </div>
      )}
      {editing && <DeckForm deck={editing} onClose={() => setEditing(null)} />}
    </main>
  );
}

export function DeckPage({ id }: { id: string }) {
  const { data, go, removeDeck, removeCard } = useStore();
  const [card, setCard] = useState<Omit<Card, 'memory'> | null>(null);
  const [editDeck, setEditDeck] = useState(false);
  const [removing, setRemoving] = useState<{ card?: Card } | null>(null);
  const deck = data.decks.find((d) => d.id === id);
  if (!deck) return null;
  const mine = data.cards.filter((c) => c.deckId === id);
  const now = new Date();
  const due = mine.filter((c) => isDue(c.memory, now)).length;
  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'cartoes' })}><ArrowLeft size={18} aria-hidden /> Baralhos</button>
      <PageHead title={deck.name} sub={mine.length ? `${mine.length} ${mine.length === 1 ? 'cartão' : 'cartões'}, ${due} para hoje` : undefined}>
        {mine.length > 0 && <button className="btn" onClick={() => go({ page: 'estudar', id, all: due === 0 })}>{due ? `Estudar ${due}` : 'Estudar todos'}</button>}
        <button className="btn ghost" onClick={() => setCard({ id: uid(), deckId: id, front: '', back: '', hint: '', color: deck.color, icon: deck.icon })}><Plus size={18} aria-hidden /> Novo cartão</button>
        <button className="icon-btn" aria-label="Editar baralho" onClick={() => setEditDeck(true)}><Pencil size={19} /></button>
        <button className="icon-btn" aria-label="Excluir baralho" onClick={() => setRemoving({})}><Trash2 size={19} /></button>
      </PageHead>
      {mine.length === 0 ? <div className="empty"><Mark /><p>Baralho vazio. Um bom cartão tem uma pergunta só e uma resposta curta.</p></div> : (
        <div className="cards-grid">
          {mine.map((c) => (
            <article key={c.id} className="mini-card" style={{ '--c': c.color } as React.CSSProperties}>
              <span className="card-icon"><Icon name={c.icon} size={20} /></span>
              <b>{c.front}</b><p>{c.back}</p>
              <footer><small>{isDue(c.memory, now) ? 'Para hoje' : `Volta em ${intervalText(c.memory, now)}`}</small>
                <button className="icon-btn" aria-label={`Editar ${c.front}`} onClick={() => setCard(c)}><Pencil size={17} /></button>
                <button className="icon-btn" aria-label={`Excluir ${c.front}`} onClick={() => setRemoving({ card: c })}><Trash2 size={17} /></button></footer>
            </article>
          ))}
        </div>
      )}
      {card && <CardForm card={card} onClose={() => setCard(null)} />}
      {editDeck && <DeckForm deck={deck} onClose={() => setEditDeck(false)} />}
      {removing && <Confirm title={removing.card ? 'Excluir cartão?' : 'Excluir baralho?'} action="Excluir"
        text={removing.card ? `"${removing.card.front}" será apagado, junto com o histórico de revisão.` : mine.length ? `${mine.length} ${mine.length === 1 ? 'cartão será perdido' : 'cartões serão perdidos'} com o baralho "${deck.name}".` : `O baralho "${deck.name}" está vazio e será apagado.`}
        onNo={() => setRemoving(null)}
        onYes={() => { if (removing.card) removeCard(removing.card.id); else { removeDeck(id); go({ page: 'cartoes' }); } setRemoving(null); }} />}
    </main>
  );
}

export function StudyPage({ id, all }: { id: string | null; all?: boolean }) {
  const { go, gradeCard, finish } = useStore.getState();
  const start = useMemo(() => {
    const now = new Date();
    const mine = useStore.getState().data.cards.filter((c) => id === null || c.deckId === id);
    const due = mine.filter((c) => isDue(c.memory, now));
    return { ids: (all ? mine : due).map((c) => c.id), due: due.length };
  }, [id, all]);
  const [queue, setQueue] = useState(start.ids);
  const [flipped, setFlipped] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [done, setDone] = useState(0);
  const card = useStore((s) => s.data.cards.find((c) => c.id === queue[0]));
  const exit = () => go(id ? { page: 'baralho', id } : { page: 'cartoes' });
  useStudyTime('cartoes', card !== undefined && outcome === null);

  const grade = (g: Grade) => {
    if (!card) return;
    gradeCard(card.id, g);
    // "Esqueci" volta ainda nesta sessão.
    const rest = g === 1 ? [...queue.slice(1), card.id] : queue.slice(1);
    setQueue(rest);
    setFlipped(false);
    if (g !== 1) setDone(done + 1);
    if (rest.length === 0) setOutcome(finish({ kind: 'cards', reviewed: start.ids.length, due: start.due }));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (outcome) return;
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f); }
      const g = GRADES.find((x) => String(x.grade) === e.key);
      if (g && flipped) grade(g.grade);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (outcome) return <Result outcome={outcome} title="Cartões em dia" lines={[{ label: 'Cartões', value: String(start.ids.length) }]} onDone={exit} />;
  if (!card) return <main className="page"><div className="empty"><Mark /><p>Nenhum cartão para estudar agora.</p><button className="btn" onClick={exit}>Voltar aos baralhos</button></div></main>;
  const now = new Date();
  return (
    <SessionFrame value={done} max={start.ids.length} onExit={exit}>
      <main className="session-body study">
        <button className={`flip ${flipped ? 'flipped' : ''}`} key={`${card.id}-${queue.length}-${done}`} aria-label={flipped ? `Verso: ${card.back}` : `Frente: ${card.front}. Toque para virar`} onClick={() => setFlipped(!flipped)}>
          <CardFace card={card} side="front" /><CardFace card={card} side="back" />
        </button>
        <p className="muted">{flipped ? 'Como foi lembrar? Teclas 1 a 4.' : 'Tente responder antes de virar. Espaço também vira.'}</p>
      </main>
      <footer className="grades">
        {flipped ? GRADES.map((g) => <button key={g.grade} className={`grade g${g.grade}`} onClick={() => grade(g.grade)}><b>{g.label}</b><small>{intervalText(review(card.memory, g.grade, now), now)}</small></button>) : <button className="btn" onClick={() => setFlipped(true)}>Virar cartão</button>}
      </footer>
    </SessionFrame>
  );
}
