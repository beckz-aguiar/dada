import { Background, ConnectionMode, Controls, Handle, Position, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ArrowLeft, Layers, Network, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { trails } from '../content';
import { MAP_COLORS, mapFromTrail, removeIdeas, type Idea, type MindMap } from '../domain/mindmap';
import { LEVEL_NAMES } from '../domain/content';
import { levelsOf } from '../domain/placement';
import { uid, useStore } from '../store';
import { Confirm, Dialog, PageHead } from '../ui/bits';
import { Mark } from '../ui/Brand';
import { ColorPicker } from './Cards';
import { useStudyTime } from './useStudyTime';

export function MapsPage() {
  const { data, go, saveMap, removeMap } = useStore();
  const [choosing, setChoosing] = useState(false);
  const [removing, setRemoving] = useState<MindMap | null>(null);
  const open = (map: MindMap) => { saveMap(map); go({ page: 'mapa', id: map.id }); };
  const blank = () => open({ id: uid(), title: 'Mapa sem título', updatedAt: new Date().toISOString(), links: [], ideas: [{ id: uid(), x: 0, y: 0, label: 'Ideia central', note: '', color: MAP_COLORS[1]! }] });
  return (
    <main className="page">
      <PageHead title="Mapas mentais" sub="Ligue os conceitos do seu jeito, do zero ou a partir de uma trilha.">
        <button className="btn" onClick={blank}><Plus size={18} aria-hidden /> Mapa em branco</button>
        <button className="btn ghost" onClick={() => setChoosing(true)}><Network size={18} aria-hidden /> Gerar de uma trilha</button>
      </PageHead>
      {data.maps.length === 0 ? <div className="empty"><Mark /><p>Nenhum mapa ainda. Gerar de uma trilha é um bom ponto de partida: depois é só mexer.</p></div> : (
        <ul className="list">
          {data.maps.map((m) => <li key={m.id}><button className="list-main" onClick={() => go({ page: 'mapa', id: m.id })}><Network aria-hidden /><span><b>{m.title}</b><small>{m.ideas.length} {m.ideas.length === 1 ? 'ideia' : 'ideias'}, mudado em {new Date(m.updatedAt).toLocaleDateString('pt-BR')}</small></span></button><button className="icon-btn" aria-label={`Excluir ${m.title}`} onClick={() => setRemoving(m)}><Trash2 size={18} /></button></li>)}
        </ul>
      )}
      {choosing && <Dialog title="Gerar de qual trilha?" onClose={() => setChoosing(false)}>
        <div className="choose">{trails.flatMap((t) => {
          const levels = levelsOf(t).map((g) => g.level);
          return (levels.length ? levels : [undefined]).map((level) => <button key={t.id + level} className="option" onClick={() => open(mapFromTrail(t, uid(), new Date(), level))}><span>{t.title}{level && `: ${LEVEL_NAMES[level]}`}</span></button>);
        })}</div>
        <div className="row end"><button className="btn ghost" onClick={() => setChoosing(false)}>Cancelar</button></div>
      </Dialog>}
      {removing && <Confirm title="Excluir mapa?" text={`"${removing.title}" e suas ${removing.ideas.length} ideias serão apagados.`} action="Excluir" onNo={() => setRemoving(null)} onYes={() => { removeMap(removing.id); setRemoving(null); }} />}
    </main>
  );
}

type IdeaNode = Node<{ label: string; color: string; note: string }, 'idea'>;
function IdeaView({ data, selected }: NodeProps<IdeaNode>) {
  return (
    <div className={`idea ${selected ? 'selected' : ''}`} style={{ '--c': data.color } as React.CSSProperties} title={data.note || undefined}>
      <Handle id="l" type="source" position={Position.Left} />
      <span>{data.label}</span>
      {data.note && <i aria-label="Tem anotação" />}
      <Handle id="r" type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { idea: IdeaView };
const toNode = (i: Idea, selected = false): IdeaNode => ({ id: i.id, type: 'idea', position: { x: i.x, y: i.y }, selected, data: { label: i.label, color: i.color, note: i.note } });

function Editor({ map }: { map: MindMap }) {
  const { go, saveMap, notify, keepCard } = useStore.getState();
  const [nodes, setNodes, onNodesChange] = useNodesState<IdeaNode>(map.ideas.map((i) => toNode(i)));
  const [link, setLink] = useState<string | null>(null);
  useStudyTime('mapas');
  const flow = useReactFlow();
  const picked = nodes.filter((n) => n.selected).map((n) => n.id);
  const idea = picked.length === 1 ? map.ideas.find((i) => i.id === picked[0]) : undefined;

  /** O mapa salvo é a fonte da verdade; os nós locais só guardam arraste e seleção. */
  const commit = (next: MindMap, select: string[] = picked) => {
    saveMap({ ...next, updatedAt: new Date().toISOString() });
    setNodes(next.ideas.map((i) => toNode(i, select.includes(i.id))));
  };
  const edit = (patch: Partial<Idea>) => idea && commit({ ...map, ideas: map.ideas.map((i) => (i.id === idea.id ? { ...i, ...patch } : i)) });
  const add = () => {
    const id = uid();
    const color = idea?.color ?? MAP_COLORS[0]!;
    let at: { x: number; y: number };
    if (idea) {
      const dir = idea.x < 0 ? -1 : 1;
      at = { x: idea.x + dir * 280, y: idea.y };
    } else {
      const box = document.querySelector('.react-flow')!.getBoundingClientRect();
      at = flow.screenToFlowPosition({ x: box.x + box.width / 2 - 80, y: box.y + box.height / 2 - 20 });
    }
    // Desce até achar espaço livre.
    while (map.ideas.some((i) => Math.abs(i.x - at.x) < 200 && Math.abs(i.y - at.y) < 60)) at = { ...at, y: at.y + 78 };
    commit({ ...map, ideas: [...map.ideas, { id, ...at, label: 'Nova ideia', note: '', color }], links: idea ? [...map.links, { id: uid(), from: idea.id, to: id }] : map.links }, [id]);
    void flow.setCenter(at.x + 90, at.y + 20, { zoom: Math.max(0.7, flow.getZoom()), duration: 300 });
  };
  const remove = (ids: string[], linkIds: string[] = []) => {
    if (ids.length + linkIds.length === 0) return;
    const before = map;
    const cut = removeIdeas(map, ids);
    commit({ ...cut, links: cut.links.filter((l) => !linkIds.includes(l.id)) }, []);
    notify(ids.length === 0 ? 'Ligação excluída.' : ids.length === 1 ? 'Ideia excluída.' : `${ids.length} ideias excluídas.`, { label: 'Desfazer', run: () => {
      // Devolve só o que saiu, preservando mudanças feitas depois.
      const now = useStore.getState().data.maps.find((m) => m.id === before.id);
      if (!now) return;
      const missing = <T extends { id: string }>(old: T[], cur: T[]) => old.filter((o) => !cur.some((c) => c.id === o.id));
      const next = { ...now, ideas: [...now.ideas, ...missing(before.ideas, now.ideas)], links: [...now.links, ...missing(before.links, now.links)] };
      saveMap(next);
      setNodes(next.ideas.map((i) => toNode(i)));
    } });
  };
  const connect = (from: string, to: string) => {
    if (from === to || map.links.some((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from))) return;
    commit({ ...map, links: [...map.links, { id: uid(), from, to }] });
  };
  const xOf = new Map(nodes.map((n) => [n.id, n.position.x]));
  const edges: Edge[] = map.links.map((l) => {
    const right = (xOf.get(l.to) ?? 0) >= (xOf.get(l.from) ?? 0);
    return { id: l.id, source: l.from, target: l.to, sourceHandle: right ? 'r' : 'l', targetHandle: right ? 'l' : 'r', selected: l.id === link };
  });

  return (
    <div className="map-page">
      <header>
        <button className="icon-btn" aria-label="Voltar aos mapas" onClick={() => go({ page: 'mapas' })}><ArrowLeft /></button>
        <input aria-label="Título do mapa" value={map.title} onChange={(e) => saveMap({ ...map, title: e.target.value })} />
        <button className="btn small" onClick={add}><Plus size={17} aria-hidden /> {idea ? 'Ideia ligada' : 'Nova ideia'}</button>
      </header>
      <div className="map-body">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} connectionMode={ConnectionMode.Loose} fitView fitViewOptions={{ padding: '6%', maxZoom: 1 }} minZoom={0.2}
          onNodeDragStop={(_, __, moved) => { const at = new Map(moved.map((n) => [n.id, n.position])); commit({ ...map, ideas: map.ideas.map((i) => ({ ...i, ...(at.get(i.id) ?? {}) })) }); }}
          onEdgeClick={(_, e) => setLink(e.id)} onPaneClick={() => setLink(null)} onNodeClick={() => setLink(null)}
          onConnect={(c) => connect(c.source, c.target)}
          deleteKeyCode="Delete" onBeforeDelete={async (d) => { remove(d.nodes.map((n) => n.id), d.nodes.length ? [] : d.edges.map((e) => e.id)); return false; }}
          proOptions={{ hideAttribution: false }}>
          <Background gap={26} size={1.6} />
          <Controls showInteractive={false} />
        </ReactFlow>
        <aside className="map-side">
          {idea ? (
            <>
              <label>Título<input key={idea.id} autoFocus value={idea.label} onFocus={(e) => idea.label === 'Nova ideia' && e.target.select()} onChange={(e) => edit({ label: e.target.value })} /></label>
              <label>Anotação<textarea rows={6} value={idea.note} placeholder="Explique com suas palavras" onChange={(e) => edit({ note: e.target.value })} /></label>
              <ColorPicker value={idea.color} onChange={(color) => edit({ color })} />
              <button className="btn ghost small" disabled={!idea.note.trim() || !idea.label.trim()} onClick={() => notify(keepCard({ id: `mapa-${map.id}`, name: map.title, color: idea.color, icon: 'Network' }, idea.label, idea.note) ? 'Cartão criado a partir da ideia.' : 'Esse cartão já existe no baralho do mapa.')}><Layers size={17} aria-hidden /> Criar cartão</button>
              {!idea.note.trim() && <small className="muted">Escreva uma anotação para poder criar um cartão.</small>}
              <button className="btn ghost small" onClick={() => remove([idea.id])}><Trash2 size={17} aria-hidden /> Excluir ideia</button>
            </>
          ) : (
            <div className="rich"><h2>Como usar</h2><ul><li>Clique numa ideia para editar.</li><li>Arraste de uma lateral até outra ideia para ligar.</li><li>Com uma ideia selecionada, "Ideia ligada" cria um ramo.</li><li>Delete apaga o que estiver selecionado.</li></ul><p>Tudo é salvo sozinho.</p></div>
          )}
        </aside>
      </div>
    </div>
  );
}

export function MapPage({ id }: { id: string }) {
  const map = useStore((s) => s.data.maps.find((m) => m.id === id));
  return map ? <ReactFlowProvider key={id}><Editor map={map} /></ReactFlowProvider> : null;
}
