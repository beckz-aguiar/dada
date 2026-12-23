import { useEffect, useState } from 'react';
import { trails } from '../content';
import { ACHIEVEMENTS, levelOf } from '../domain/gamification';
import { useStore } from '../store';
import { platform } from '../store/platform';
import { facts } from '../store/progress';
import { emptyData, parseData, type Data } from '../store/schema';
import { Confirm, Dialog, Meter, PageHead, Segmented } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { GoalPicker } from './Tour';

function Toggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (v: boolean) => void }) {
  return <label className="toggle"><span><b>{label}</b><small>{detail}</small></span><input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} /></label>;
}

export function ProfilePage() {
  const { data, update, replaceAll, notify, go, openTour } = useStore();
  const [info, setInfo] = useState<Awaited<ReturnType<typeof platform.info>> | null>(null);
  const [incoming, setIncoming] = useState<{ data: Data; kind: 'import' | 'reset' } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [included, setIncluded] = useState(true);
  useEffect(() => { void platform.info().then(setInfo); }, []);
  const now = new Date();
  const f = facts(data, trails, now);
  const level = levelOf(data.xp);
  const set = (patch: Partial<Data['settings']>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const personal = (d: Data) => d.jobs.length > 0 || d.stories.length > 0;
  const exportAll = async (all: boolean) => {
    setExporting(false);
    try {
      if (await platform.exportFile(JSON.stringify(all ? data : { ...data, jobs: [], stories: [] }, null, 2))) notify('Cópia salva.');
    } catch { notify('Não foi possível salvar a cópia nesse local. Escolha outra pasta.'); }
  };
  const importAll = async () => {
    const text = await platform.importFile();
    if (text === null) return;
    const parsed = parseData(text, new Date());
    if (parsed) setIncoming({ data: parsed, kind: 'import' });
    else notify('Esse arquivo não é uma cópia do Dada. Seus dados continuam como estavam.');
  };

  return (
    <main className="page">
      <PageHead title="Perfil" sub={`Nível ${level.level}, ${data.xp} XP no total`} />
      <section className="panel">
        <Meter value={data.xp - level.from} max={level.to - level.from} label="Progresso do nível" />
        <p className="muted">Tempo de estudo, dias ativos e conceitos aprendidos ficam em <button className="linkish" onClick={() => go({ page: 'evolucao' })}>Evolução</button>.</p>
      </section>
      <section><h2>Conquistas</h2><div className="badges">
        {ACHIEVEMENTS.map((a) => { const got = a.id in data.achievements; return <article key={a.id} className={got ? 'got' : ''}><span className="medal"><Icon name={a.icon} size={26} /></span><div><b>{a.title}</b><small>{a.detail}</small>{got ? <small>Conquistada em {new Date(data.achievements[a.id]!).toLocaleDateString('pt-BR')}</small> : a.goal > 1 && <Meter value={f[a.fact]} max={a.goal} label={`${f[a.fact]} de ${a.goal}`} />}</div></article>; })}
      </div></section>
      <section className="panel settings"><h2>Ajustes</h2>
        <label>Como podemos chamar você?<input maxLength={40} value={data.name} onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} /></label>
        <div className="setting"><b>Objetivo de estudo</b><small className="muted">Orienta a sugestão em Hoje quando não há trilha em andamento.</small><GoalPicker /></div>
        <div className="setting"><b>Tema</b><Segmented label="Tema" value={data.settings.theme} onChange={(theme) => set({ theme })} options={[{ value: 'auto', label: 'Do sistema' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} /></div>
        <div className="setting"><b>Meta diária</b><Segmented label="Meta diária" value={String(data.settings.dailyGoal)} onChange={(v) => set({ dailyGoal: Number(v) })} options={[{ value: '15', label: '15 XP' }, { value: '30', label: '30 XP' }, { value: '60', label: '60 XP' }, { value: '100', label: '100 XP' }]} /></div>
        <Toggle label="Energia" detail="Errar em lição nova gasta energia, que volta com o tempo ou com revisão." value={data.settings.energy} onChange={(energy) => set({ energy })} />
        <Toggle label="Liberar todas as lições" detail="Para quem já conhece a base e quer ir direto ao assunto." value={data.settings.unlockAll} onChange={(unlockAll) => set({ unlockAll })} />
        <Toggle label="Sons" detail="Avisos curtos de acerto, erro e conclusão." value={data.settings.sound} onChange={(sound) => set({ sound })} />
        <div className="setting"><b>Apresentação do programa</b><button className="btn ghost small" onClick={openTour}>Rever tour</button></div>
      </section>
      <section className="panel settings"><h2>Seus dados</h2>
        <p>Tudo fica neste computador{info?.portable ? ', ao lado do programa portátil' : ''}. {info && <code className="path">{info.dataDir}</code>}</p>
        <div className="row wrap"><button className="btn ghost" onClick={() => { if (personal(data)) { setIncluded(true); setExporting(true); } else void exportAll(true); }}>Salvar cópia</button><button className="btn ghost" onClick={importAll}>Restaurar cópia</button><button className="btn ghost" onClick={() => void platform.openDataDir()}>Abrir pasta</button><button className="btn ghost" onClick={() => setIncoming({ data: emptyData(new Date()), kind: 'reset' })}>Começar do zero</button></div>
        {info && <p className="muted small">Dada {info.version}{info.portable && ', versão portátil'}</p>}
      </section>
      {exporting && (
        <Dialog title="Salvar cópia" onClose={() => setExporting(false)}>
          <p>Você tem textos pessoais no Dada: vagas, respostas das simulações, anotações e histórias. Se for enviar esta cópia a alguém, deixe-os de fora.</p>
          <label className="toggle"><span><b>Incluir vagas, respostas e histórias</b><small>Sem isso, restaurar esta cópia apaga as que estiverem no programa.</small></span><input type="checkbox" role="switch" checked={included} onChange={(e) => setIncluded(e.target.checked)} /></label>
          <div className="row end"><button className="btn ghost" onClick={() => setExporting(false)}>Cancelar</button><button className="btn" onClick={() => void exportAll(included)}>Salvar</button></div>
        </Dialog>
      )}
      {incoming && <Confirm title={incoming.kind === 'import' ? 'Restaurar esta cópia?' : 'Apagar todo o progresso?'} action={incoming.kind === 'import' ? 'Restaurar' : 'Apagar tudo'}
        text={incoming.kind === 'import' ? `A cópia tem ${incoming.data.xp} XP, ${incoming.data.cards.length} cartões e ${incoming.data.maps.length} mapas. Ela substitui o que está aberto agora.${personal(data) && !personal(incoming.data) ? ' Esta cópia não tem vagas nem histórias: as suas serão apagadas.' : personal(data) ? ' Suas vagas e histórias atuais também serão substituídas.' : ''}` : 'Progresso, cartões, mapas, vagas e histórias serão apagados. Salve uma cópia antes se quiser guardar algo.'}
        onNo={() => setIncoming(null)} onYes={() => { replaceAll(incoming.data); setIncoming(null); notify(incoming.kind === 'import' ? 'Cópia restaurada.' : 'Tudo pronto para recomeçar.'); }} />}
    </main>
  );
}
