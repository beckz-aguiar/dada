// Gera os CSV das bases de treino: npm run bases
// A semente é fixa: rodar de novo produz arquivos idênticos. Tudo é inventado.
// Os problemas marcados com PROBLEMA são propositais e estão descritos em src/content/bases/<id>.yaml.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const OUT = process.argv[2] ?? 'src/content/bases';

function tools(seed) {
  let s = seed;
  const random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a, b) => a + Math.floor(random() * (b - a + 1));
  const pick = (list) => list[Math.floor(random() * list.length)];
  /** Sorteia conforme o peso: [[valor, peso], ...]. */
  const weighted = (pairs) => {
    let at = random() * pairs.reduce((n, [, w]) => n + w, 0);
    return (pairs.find(([, w]) => (at -= w) < 0) ?? pairs.at(-1))[0];
  };
  const chance = (p) => random() < p;
  /** Perto da média na maior parte das vezes. */
  const around = (mean, spread) => mean + spread * (random() + random() + random() - 1.5) * 1.15;
  /** n posições diferentes de uma lista. */
  const some = (list, n) => {
    const at = new Set();
    while (at.size < n) at.add(int(0, list.length - 1));
    return [...at].sort((a, b) => a - b).map((i) => list[i]);
  };
  return { random, int, pick, weighted, chance, around, some };
}

const DAY = 86_400_000;
const utc = (text) => Date.parse(`${text}T00:00:00Z`);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const stamp = (ms) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
const money = (n) => Number(n.toFixed(2));
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function write(base, tables) {
  const dir = `${OUT}/${base}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cell = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
  for (const [name, rows] of Object.entries(tables)) {
    const cols = Object.keys(rows[0]);
    writeFileSync(`${dir}/${name}.csv`, `${[cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n')}\n`);
  }
  console.log(base, Object.entries(tables).map(([k, v]) => `${k} ${v.length}`).join(', '));
}

const NAMES = 'Ana,Bruno,Caio,Dandara,Elisa,Fábio,Gabi,Hugo,Iara,João,Kátia,Lia,Marcos,Nara,Otávio,Paula,Rafael,Sônia,Tiago,Úrsula,Vera,Wesley,Yara,Zeca,Alice,Breno,Cícero,Débora,Enzo,Flora,Gilda,Heitor,Inês,Jonas,Lara,Miguel,Nina,Olga,Pedro,Rita'.split(',');
const INITIALS = [...'ABCDEFGHLMNOPRSTV'];
const CITIES = [['Recife', 'PE', 5], ['Olinda', 'PE', 2], ['Natal', 'RN', 3], ['Salvador', 'BA', 5], ['São Paulo', 'SP', 9], ['Campinas', 'SP', 4], ['Curitiba', 'PR', 4], ['Porto Alegre', 'RS', 3], ['Belém', 'PA', 3], ['Goiânia', 'GO', 3]];
const cityOf = (t) => t.weighted(CITIES.map((c) => [c, c[2]]));

function loja() {
  const t = tools(2024);
  const [START, END] = [utc('2024-01-01'), utc('2025-12-31')];
  const lojas = [
    ['Loja Boa Vista', 'Recife', 'PE', 'Nordeste', 'física', '2016-03-10', 1.1, 0.24],
    ['Loja Ponta Negra', 'Natal', 'RN', 'Nordeste', 'física', '2018-08-01', 0.7, 0.21],
    ['Loja Pelourinho', 'Salvador', 'BA', 'Nordeste', 'física', '2017-05-20', 0.9, 0.19],
    ['Loja Pinheiros', 'São Paulo', 'SP', 'Sudeste', 'física', '2015-02-02', 1.5, 0.15],
    ['Loja Cambuí', 'Campinas', 'SP', 'Sudeste', 'física', '2019-11-11', 0.8, 0.22],
    ['Loja Batel', 'Curitiba', 'PR', 'Sul', 'física', '2020-09-15', 0.8, 0.2],
    ['Loja Marco', 'Belém', 'PA', 'Norte', 'física', '2023-06-05', 0.5, 0.28],
    ['Loja Virtual', null, null, null, 'online', '2021-01-04', 1.8, 0.035],
  ].map(([nome, cidade, uf, regiao, canal, abertura, peso, conv], i) => ({ id: i + 1, nome, cidade, uf, regiao, canal, abertura, peso, conv }));

  const catalog = {
    Cozinha: [['Caneca', 32], ['Garrafa térmica', 89], ['Jogo de copos', 64], ['Frigideira', 118], ['Tábua de corte', 45], ['Pote de vidro', 29]],
    Casa: [['Manta', 129], ['Almofada', 54], ['Luminária', 149], ['Vaso', 72], ['Tapete', 210], ['Cesto', 58]],
    Café: [['Café em grãos', 42], ['Café moído', 34], ['Coador', 27], ['Moedor manual', 159], ['Prensa francesa', 98]],
    Papelaria: [['Caderno', 28], ['Planner', 59], ['Kit de canetas', 36], ['Bloco de notas', 14]],
    'Bem-estar': [['Vela', 39], ['Difusor', 87], ['Sabonete', 16], ['Chá', 24]],
  };
  const produtos = [];
  for (const [categoria, list] of Object.entries(catalog))
    for (const [nome, preco] of list)
      for (const linha of ['Clássica', 'Artesanal']) {
        const p = money(preco * (linha === 'Artesanal' ? 1.45 : 1) + 0.9);
        produtos.push({ id: produtos.length + 1, nome: `${nome} ${linha}`, categoria, preco: p, custo: money(p * t.around(categoria === 'Café' ? 0.68 : 0.5, 0.08)), ativo: t.chance(0.9) ? 1 : 0 });
      }

  const clientes = Array.from({ length: 800 }, (_, i) => {
    const [cidade, uf] = cityOf(t);
    return { id: i + 1, nome: `${t.pick(NAMES)} ${t.pick(INITIALS)}.`, cidade, uf, nascimento: day(utc('1955-01-01') + t.int(0, 18_600) * DAY), cadastro: day(START - 400 * DAY + t.int(0, 1000) * DAY), origem: t.weighted([['indicação', 3], ['busca', 4], ['redes sociais', 5], ['loja física', 4]]) };
  });
  // PROBLEMA: UF escrita de outros jeitos.
  for (const c of t.some(clientes, 26)) c.uf = c.uf === 'SP' && t.chance(0.5) ? 'São Paulo' : c.uf.toLowerCase();
  // PROBLEMA: a mesma pessoa cadastrada de novo, com outro id.
  for (const c of t.some(clientes.slice(0, 700), 14)) clientes.push({ ...c, id: clientes.length + 1, cadastro: day(utc(c.cadastro) + t.int(20, 200) * DAY) });

  const season = [0.85, 0.8, 0.95, 0.95, 1.25, 1.05, 0.95, 1, 0.95, 1.05, 1.45, 1.7];
  const calendar = [];
  for (let d = START; d <= END; d += DAY) {
    const at = new Date(d);
    calendar.push([d, season[at.getUTCMonth()] * ([0, 6].includes(at.getUTCDay()) ? 1.35 : 1) * (at.getUTCFullYear() === 2025 ? 1.18 : 1)]);
  }
  const pedidos = [];
  const itens = [];
  const favorites = produtos.map((p) => [p, (p.categoria === 'Café' ? 2.4 : p.categoria === 'Cozinha' ? 1.6 : 1) * (p.nome.includes('Artesanal') ? 0.5 : 1)]);
  // Poucos clientes compram muito, e parte dos cadastrados nunca comprou.
  const buyers = clientes.filter(() => t.chance(0.82)).map((c) => [c, t.random() ** 3 * 6 + 0.2]);
  const dates = Array.from({ length: 3000 }, () => t.weighted(calendar)).sort((a, b) => a - b);
  for (const d of dates) {
    const loja = t.weighted(lojas.map((l) => [l, l.peso]));
    const online = loja.canal === 'online';
    const cupom = t.chance(online ? 0.3 : 0.08) ? t.pick(['BEMVINDO', 'VOLTA10', 'FRETE']) : null;
    const id = pedidos.length + 1;
    // Ninguém compra antes de se cadastrar.
    let buyer = t.weighted(buyers);
    while (utc(buyer.cadastro) > d) buyer = t.weighted(buyers);
    pedidos.push({
      id,
      // PROBLEMA: venda sem cliente identificado, só nas lojas físicas.
      cliente_id: !online && t.chance(0.09) ? null : buyer.id,
      loja_id: loja.id,
      data: day(d),
      status: t.weighted([['concluído', online ? 86 : 95], ['cancelado', online ? 8 : 3], ['devolvido', online ? 6 : 2]]),
      frete: online && cupom !== 'FRETE' ? money(t.around(22, 9)) : 0,
      cupom,
    });
    const used = new Set();
    for (let n = t.weighted([[1, 55], [2, 27], [3, 13], [4, 5]]); n > 0; n--) {
      const p = t.weighted(favorites);
      if (used.has(p)) continue;
      used.add(p);
      const old = new Date(d).getUTCFullYear() === 2024;
      itens.push({ id: itens.length + 1, pedido_id: id, produto_id: p.id, quantidade: t.weighted([[1, 70], [2, 20], [3, 7], [4, 3]]), preco_unitario: money(p.preco * (old ? 0.94 : 1)), desconto: cupom === 'VOLTA10' ? 0.1 : cupom === 'BEMVINDO' ? 0.15 : 0 });
    }
  }
  const visitas = [];
  for (let m = 0; m < 24; m++) {
    const mes = `${2024 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`;
    for (const l of lojas) {
      const compras = pedidos.filter((p) => p.loja_id === l.id && p.data.slice(0, 7) === mes.slice(0, 7)).length;
      visitas.push({ loja_id: l.id, mes, visitas: Math.max(compras, Math.round((compras + 1) / (l.conv * t.around(1, 0.15)))), compras });
    }
  }
  // PROBLEMA: data no formato dia/mês/ano.
  for (const p of t.some(pedidos, 24)) p.data = p.data.split('-').reverse().join('/');
  // PROBLEMA: desconto digitado como 10 ou 15, e não 0,10 ou 0,15.
  for (const i of t.some(itens.filter((x) => x.desconto > 0), 11)) i.desconto = i.desconto * 100;
  // PROBLEMA: item de um produto que não existe no cadastro.
  for (const i of t.some(itens, 7)) i.produto_id = 900 + t.int(1, 9);

  write('loja', { lojas: lojas.map(({ peso: _, conv: __, ...l }) => l), produtos, clientes, pedidos, itens, visitas });
}

function streaming() {
  const t = tools(77);
  const END = utc('2025-12-31');
  const planos = [['Básico', 19.9, 1], ['Padrão', 34.9, 2], ['Família', 49.9, 4]].map(([nome, preco, telas], i) => ({ id: i + 1, nome, preco, telas }));
  const [A, B] = ['Noite,Cidade,Jardim,Mar,Ponte,Estrada,Casa,Trem,Ilha,Janela,Farol,Mapa'.split(','), 'de Vidro,sem Fim,do Norte,Azul,em Silêncio,das Marés,de Papel,Invisível,de Inverno,ao Contrário'.split(',')];
  const generos = [['Drama', 5], ['Comédia', 5], ['Suspense', 4], ['Documentário', 3], ['Animação', 3], ['Ficção científica', 3]];
  const used = new Set();
  const titulos = [];
  while (titulos.length < 110) {
    const nome = `${t.pick(A)} ${t.pick(B)}`;
    if (used.has(nome)) continue;
    used.add(nome);
    const tipo = t.chance(0.6) ? 'filme' : 'série';
    const genero = t.weighted(generos);
    titulos.push({ id: titulos.length + 1, nome, tipo, genero, ano: t.int(2008, 2023), duracao_min: tipo === 'filme' ? t.int(78, 155) : t.int(22, 58), original: t.chance(0.3) ? 1 : 0 });
  }
  const assinantes = Array.from({ length: 900 }, (_, i) => {
    const plano_id = t.weighted([[1, 45], [2, 35], [3, 20]]);
    const inicio = utc('2024-01-01') + Math.floor(t.random() ** 0.8 * 700) * DAY;
    // Quem está no Básico e quem veio de promoção cancela mais.
    const origem = t.weighted([['promoção', 30], ['indicação', 25], ['busca', 25], ['anúncio', 20]]);
    const leaves = t.chance((plano_id === 1 ? 0.4 : plano_id === 2 ? 0.25 : 0.14) * (origem === 'promoção' ? 1.5 : 0.9));
    const fim = leaves ? inicio + t.int(25, 420) * DAY : null;
    return { id: i + 1, plano_id, inicio: day(inicio), fim: fim !== null && fim <= END ? day(fim) : null, uf: cityOf(t)[1], nascimento: day(utc('1960-01-01') + t.int(0, 17_500) * DAY), origem };
  });
  const hours = Array.from({ length: 24 }, (_, h) => [h, h >= 19 && h <= 22 ? 9 : h >= 12 && h < 19 ? 3 : h < 7 ? 0.5 : 1.5]);
  const loved = titulos.map((x) => [x, t.random() ** 3 * 8 + 0.3 + (x.original ? 1.2 : 0)]);
  const viewers = assinantes.map((a) => [a, t.random() ** 2 * 4 + 0.15]);
  const sessoes = [];
  while (sessoes.length < 5600) {
    const a = t.weighted(viewers);
    const [from, to] = [utc(a.inicio), a.fim ? utc(a.fim) : END];
    const d = from + t.int(0, Math.max(0, Math.round((to - from) / DAY) - 1)) * DAY;
    const x = t.weighted(loved);
    const dispositivo = t.weighted([['TV', 50], ['celular', 28], ['computador', 14], ['tablet', 8]]);
    // No celular as pessoas param antes.
    const done = t.chance(dispositivo === 'celular' ? 0.38 : dispositivo === 'TV' ? 0.68 : 0.55);
    sessoes.push({ assinante_id: a.id, titulo_id: x.id, inicio: stamp(d + t.weighted(hours) * 3_600_000 + t.int(0, 59) * 60_000), minutos: done ? x.duracao_min : clamp(Math.round(x.duracao_min * (0.05 + t.random() * 0.8)), 1, x.duracao_min - 1), dispositivo, concluiu: done ? 1 : 0 });
  }
  // PROBLEMA: sessão registrada duas vezes.
  sessoes.push(...t.some(sessoes, 38).map((s) => ({ ...s })));
  sessoes.sort((a, b) => a.inicio.localeCompare(b.inicio));
  const numbered = sessoes.map((s, i) => ({ id: i + 1, ...s }));
  // PROBLEMA: dispositivo escrito de outros jeitos.
  for (const s of t.some(numbered.filter((x) => x.dispositivo === 'TV'), 120)) s.dispositivo = t.pick(['tv', 'Smart TV']);
  // PROBLEMA: tempo gravado em segundos, e não em minutos.
  const slow = numbered.filter((x) => x.concluiu);
  for (const s of t.some(slow, 16)) s.minutos *= 60;

  const seen = new Set();
  const avaliacoes = [];
  const quality = new Map(titulos.map((x) => [x.id, t.around(3.6, 0.9)]));
  for (const s of numbered) {
    const key = `${s.assinante_id}/${s.titulo_id}`;
    if (seen.has(key) || !t.chance(s.concluiu ? 0.26 : 0.08)) continue;
    seen.add(key);
    avaliacoes.push({ id: avaliacoes.length + 1, assinante_id: s.assinante_id, titulo_id: s.titulo_id, nota: clamp(Math.round(t.around(quality.get(s.titulo_id) + (s.concluiu ? 0.3 : -0.9), 1.1)), 1, 5), data: s.inicio.slice(0, 10) });
  }
  // PROBLEMA: nota fora da escala de 1 a 5.
  for (const a of t.some(avaliacoes, 9)) a.nota = t.pick([0, 10]);
  // PROBLEMA: assinatura que termina antes de começar.
  for (const a of t.some(assinantes.filter((x) => x.fim), 8)) [a.inicio, a.fim] = [a.fim, a.inicio];
  // PROBLEMA: título sem gênero.
  for (const x of t.some(titulos, 6)) x.genero = null;

  write('streaming', { planos, assinantes, titulos, sessoes: numbered, avaliacoes });
}

function hospital() {
  const t = tools(4242);
  const [START, DAYS] = [utc('2025-01-01'), 365];
  const setores = [['Clínica geral', 1, 20, 34], ['Pediatria', 1, 12, 20], ['Ortopedia', 2, 10, 16], ['Cardiologia', 3, 14, 11], ['Ginecologia', 2, 8, 9], ['Oftalmologia', 2, 4, 6], ['Observação', 1, 16, 4]]
    .map(([nome, andar, leitos, peso], i) => ({ id: i + 1, nome, andar, leitos, peso }));
  const profissionais = Array.from({ length: 56 }, (_, i) => ({ id: i + 1, codigo: `P${String(i + 1).padStart(3, '0')}`, funcao: t.weighted([['medicina', 6], ['enfermagem', 4]]), setor_id: i < 14 ? (i % 7) + 1 : t.weighted(setores.map((s) => [s.id, s.peso])), admissao: day(utc('2012-01-01') + t.int(0, 4600) * DAY) }));
  const pacientes = Array.from({ length: 1300 }, (_, i) => ({ id: i + 1, codigo: `PAC-${String(i + 1).padStart(4, '0')}`, nascimento: day(utc('1938-01-01') + t.int(0, 31_500) * DAY), cidade: t.weighted([['Recife', 12], ['Olinda', 5], ['Jaboatão', 4], ['Paulista', 3]]), convenio: t.weighted([['SUS', 55], ['particular', 12], ['Convênio A', 18], ['Convênio B', 15]]) }));
  // Duas horas de pico, segunda-feira cheia e inverno com mais procura.
  const hours = Array.from({ length: 24 }, (_, h) => [h, h >= 8 && h <= 11 ? 7 : h >= 17 && h <= 20 ? 6 : h < 6 ? 1 : 3.5]);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const at = new Date(START + i * DAY);
    return [START + i * DAY, (at.getUTCDay() === 1 ? 1.5 : [0, 6].includes(at.getUTCDay()) ? 0.75 : 1) * ([4, 5, 6].includes(at.getUTCMonth()) ? 1.35 : 1)];
  });
  const wait = { vermelho: 2, laranja: 12, amarelo: 40, verde: 85, azul: 125 };
  const visits = [];
  for (let n = 0; n < 4200; n++) {
    const d = t.weighted(days);
    const h = t.weighted(hours);
    const setor = t.weighted(setores.map((s) => [s, s.peso]));
    const risco = t.weighted([['azul', 14], ['verde', 44], ['amarelo', 28], ['laranja', 11], ['vermelho', 3]]);
    const chegada = d + h * 3_600_000 + t.int(0, 59) * 60_000;
    const busy = ((h >= 8 && h <= 11) || (h >= 17 && h <= 20) ? 1.35 : 0.8) * (new Date(d).getUTCDay() === 1 ? 1.25 : 1) * (setor.nome === 'Ortopedia' ? 1.3 : 1);
    const espera = Math.max(0, Math.round(t.around(wait[risco] * busy, wait[risco] * 0.45)));
    const left = ['azul', 'verde'].includes(risco) && t.chance(espera > 120 ? 0.2 : 0.03);
    const inicio = left ? null : chegada + espera * 60_000;
    const saida = left ? null : inicio + Math.max(30, Math.round(t.around(risco === 'vermelho' ? 260 : risco === 'laranja' ? 190 : 70, 35))) * 60_000;
    const desfecho = left ? 'desistência' : t.weighted([['alta', risco === 'vermelho' ? 25 : risco === 'laranja' ? 55 : 92], ['internação', risco === 'vermelho' ? 60 : risco === 'laranja' ? 36 : 6], ['transferência', 4]]);
    // Quem esperou mais avalia pior e responde menos.
    const answered = !left && t.chance(espera > 100 ? 0.25 : 0.62);
    visits.push({ paciente_id: t.int(1, pacientes.length), setor_id: setor.id, profissional_id: left ? null : t.pick(profissionais.filter((p) => p.setor_id === setor.id)).id, chegada, inicio, saida, risco, desfecho, satisfacao: answered ? clamp(Math.round(t.around(4.7 - espera / 60, 1)), 1, 5) : null });
  }
  visits.sort((a, b) => a.chegada - b.chegada);
  const atendimentos = visits.map((v, i) => ({ id: i + 1, ...v, chegada: stamp(v.chegada), inicio: v.inicio === null ? null : stamp(v.inicio), saida: v.saida === null ? null : stamp(v.saida) }));

  const kinds = [['Hemograma', 38, 90, 40], ['Raio X', 72, 45, 25], ['Ultrassom', 140, 120, 14], ['Eletrocardiograma', 65, 25, 14], ['Tomografia', 420, 180, 7]];
  const exames = [];
  for (const [i, v] of visits.entries()) {
    if (v.inicio === null) continue;
    const set = new Set();
    for (let n = t.weighted([[0, 52], [1, 32], [2, 16]]); n > 0; n--) {
      const [tipo, valor, minutes] = t.weighted(kinds.map((k) => [k, k[3] * (k[0] === 'Raio X' && v.setor_id === 3 ? 6 : k[0] === 'Eletrocardiograma' && v.setor_id === 4 ? 8 : 1)]));
      if (set.has(tipo)) continue;
      set.add(tipo);
      const asked = v.inicio + t.int(3, 25) * 60_000;
      exames.push({ id: exames.length + 1, atendimento_id: i + 1, tipo, pedido_em: stamp(asked), resultado_em: t.chance(0.03) ? null : stamp(asked + Math.max(8, Math.round(t.around(minutes, minutes * 0.4))) * 60_000), valor });
    }
  }
  // PROBLEMA: atendimento registrado duas vezes, com outro id.
  for (const a of t.some(atendimentos.filter((x) => x.inicio), 18)) atendimentos.push({ ...a, id: atendimentos.length + 1 });
  // PROBLEMA: início do atendimento antes da chegada.
  const once = atendimentos.slice(0, 4200).filter((a) => a.inicio && !atendimentos.slice(4200).some((b) => b.paciente_id === a.paciente_id && b.chegada === a.chegada));
  for (const a of t.some(once, 13)) a.inicio = stamp(Date.parse(`${a.chegada.replace(' ', 'T')}:00Z`) - t.int(5, 50) * 60_000);
  // PROBLEMA: ano de nascimento impossível.
  for (const p of t.some(pacientes, 7)) p.nascimento = `18${p.nascimento.slice(2)}`;
  // PROBLEMA: convênio escrito de outros jeitos.
  for (const p of t.some(pacientes.filter((x) => x.convenio === 'SUS' || x.convenio === 'Convênio A'), 34)) p.convenio = p.convenio === 'SUS' ? t.pick(['sus', 'S.U.S.']) : t.pick(['convenio a', 'CONVÊNIO A']);

  write('hospital', { setores: setores.map(({ peso: _, ...s }) => s), profissionais, pacientes, atendimentos, exames });
}

loja();
streaming();
hospital();
