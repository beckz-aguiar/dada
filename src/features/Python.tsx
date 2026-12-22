import { ArrowLeft, Play, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { findBase } from '../content';
import { PythonLab, Stopped, TIMEOUT_MS, type CellResult } from '../python/lab';
import { useStore } from '../store';
import { PageHead } from '../ui/bits';

// Tela provisória, com uma célula: prova o Python dentro do app antes do notebook completo.
const base = findBase('loja')!;
const FIRST = 'import pandas as pd\n\npedidos = pd.read_csv("pedidos.csv")\npedidos.head()';

export function PythonPage() {
  const { go } = useStore();
  const lab = useRef<PythonLab | null>(null);
  const [state, setState] = useState<'preparing' | 'ready' | 'running'>('preparing');
  const [code, setCode] = useState(FIRST);
  const [shown, setShown] = useState<CellResult | string | null>(null);

  const follow = (l: PythonLab) => {
    setState('preparing');
    l.ready.then(() => l === lab.current && setState((s) => (s === 'preparing' ? 'ready' : s)), (e: Error) => { if (l === lab.current && !(e instanceof Stopped)) setShown(`O Python não abriu: ${e.message}`); });
  };
  useEffect(() => {
    const l = new PythonLab(base);
    lab.current = l;
    follow(l);
    return () => { lab.current = null; l.close(); };
  }, []);

  const run = async () => {
    const l = lab.current!;
    setState('running');
    setShown(null);
    try {
      const r = await l.run(code);
      if (l !== lab.current) return;
      setShown(r);
      setState('ready');
    } catch (e) {
      if (l !== lab.current) return;
      setShown(e instanceof Stopped ? `${e.reason === 'cancel' ? 'Execução interrompida.' : `A célula passou de ${TIMEOUT_MS / 1000} segundos e foi interrompida.`} O código continua aqui, mas as variáveis se perderam.` : `Erro: ${(e as Error).message}`);
      follow(l);
    }
  };

  return (
    <main className="page">
      <button className="back" onClick={() => go({ page: 'revisar' })}><ArrowLeft size={18} aria-hidden /> Treinos</button>
      <PageHead title="Praticar Python" sub="Python de verdade, com pandas e matplotlib, sem internet. As tabelas da base Loja estão prontas como arquivos CSV." />
      <section className="panel py-try">
        <textarea aria-label="Código" rows={9} spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.ctrlKey && e.key === 'Enter' && state !== 'running') void run(); }} />
        <div className="row">
          {state === 'running' ? <button className="btn ghost" onClick={() => lab.current!.cancel()}><Square size={17} aria-hidden /> Parar</button> : <button className="btn" onClick={run}><Play size={17} aria-hidden /> Executar</button>}
          <span className="muted" role="status">{state === 'preparing' ? 'Preparando o Python…' : state === 'running' ? 'Executando…' : 'Python pronto'}</span>
        </div>
        <div className="py-out" aria-live="polite">
          {typeof shown === 'string' ? <p>{shown}</p> : shown && <>
            {shown.text && <pre>{shown.text}</pre>}
            {shown.cut > 0 && <p className="muted">O restante, com {shown.cut.toLocaleString('pt-BR')} caracteres, foi cortado.</p>}
            {shown.value !== null && <pre>{shown.value}</pre>}
            {shown.figures.map((f, i) => <img key={i} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(f.svg)}`} alt={f.axes.map((a) => [a.title || 'Gráfico', a.x && `eixo horizontal: ${a.x}`, a.y && `eixo vertical: ${a.y}`].filter(Boolean).join(', ')).join('; ')} />)}
            {shown.error && <pre className="py-error">{shown.error.type}{shown.error.line ? `, linha ${shown.error.line}` : ''}: {shown.error.message}</pre>}
          </>}
        </div>
      </section>
    </main>
  );
}
