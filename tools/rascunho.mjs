// Gera o rascunho do estudo de um dia a partir da Sefaria.
// Uso: node tools/rascunho.mjs 2026-12-11 [2026-12-12 ...]   (datas em ordem)
// Saída: rascunho/AAAA-MM-DD.json  (hebraico + inglês de referência; o português é preenchido depois)
//
// Programa (desde 2026-12-13):
//   mishna   — Mishná em sequência própria, 2 mishnayot por dia, começando em Meguilá 1:1 (desde 13/12)
//   guemara  — Guemará em sequência própria a partir de Berachot 2a (~PALAVRAS_GUEMARA palavras/dia)
//   halacha  — Peninei Halachá em sequência, 1 seção por dia, começando em Shabat 1:1
//   chumash  — aliyá do dia da parashá, calendário de Israel (domingo = 1ª ... quinta = 5ª; sexta = 6ª e 7ª)
// No Shabat não há estudo: nenhum arquivo é gerado e as leituras em sequência continuam no domingo.
// A posição das leituras em sequência fica em tools/plano.json (uma entrada por data, para ser reprodutível).
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const API = 'https://www.sefaria.org/api';
const RAIZ = new URL('..', import.meta.url).pathname;
const PLANO = RAIZ + 'tools/plano.json';
const PALAVRAS_GUEMARA = 120;
const MISHNAYOT_POR_DIA = 2;
// Ordem dos tratados da Mishná (escolhidos pelo usuário). Ao terminar um, segue para o próximo;
// o último dia de um tratado tem só as mishnayot que faltam (não se mistura dois tratados no mesmo dia).
const TRATADOS_MISHNA = ['Mishnah Megillah', 'Mishnah Rosh Hashanah'];
const INICIO = { mishna: { livro: 'Mishnah Megillah', cap: 1, num: 1 }, guemara: { amud: 'Berakhot 2a', seg: 1 }, halacha: { livro: 'Peninei Halakhah, Shabbat', cap: 1, sec: 1 } };

const VERSOES = {
  mishna:  { he: 'Torat Emet 357', en: 'Mishnah Yomit by Dr. Joshua Kulp' },
  guemara: { he: 'William Davidson Edition - Vocalized Aramaic', en: 'William Davidson Edition - English' },
  halacha: { he: 'Peninei Halakhah, Yeshivat Har Bracha', en: 'Peninei Halakhah, English ed. Yeshivat Har Bracha' },
  chumash: { he: 'Tanach with Nikkud', en: 'The Contemporary Torah, Jewish Publication Society, 2006' },
};

async function getJSON(url) {
  for (let i = 0; i < 6; i++) {
    await new Promise(res => setTimeout(res, 300 + 2000 * i));
    try {
      const r = await fetch(url);
      if (r.ok) return r.json();
      console.error('HTTP', r.status, url);
    } catch (e) { console.error(e.message, url); }
  }
  throw new Error('Falha ao buscar ' + url);
}

const limpa = s => String(s ?? '')
  .replace(/<sup[^>]*>.*?<\/sup>/g, '')
  .replace(/<i class="footnote">.*?<\/i>/g, '')
  .replace(/<br\s*\/?>/g, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/\{[פס]\}/g, '')          // marcas de parashá aberta/fechada
  .replace(/[֑-֯]/g, '')   // te'amim (cantilação), mantém o nikud
  .replace(/\s+\n/g, '\n')
  .trim();
const achata = t => Array.isArray(t) ? t.flat(Infinity) : [t];
const palavras = s => s.split(/\s+/).filter(Boolean).length;

async function texto(ref, v) {
  const url = `${API}/v3/texts/${encodeURIComponent(ref)}?version=${encodeURIComponent('hebrew|' + v.he)}&version=${encodeURIComponent('english|' + v.en)}`;
  const d = await getJSON(url);
  const he = d.versions.find(x => x.language === 'he');
  const en = d.versions.find(x => x.language === 'en');
  if (!he) throw new Error('Sem hebraico para ' + ref);
  return {
    ref: d.ref, heRef: d.heRef,
    he: achata(he.text).map(limpa).filter(Boolean),
    en: en ? achata(en.text).map(limpa).filter(Boolean) : [],
    fonte: { he: he.versionTitle, heLicenca: he.license, en: en?.versionTitle, enLicenca: en?.license },
  };
}

// ---- Guemará em sequência ----
const cacheAmud = {};
async function amud(nome) {           // { segs: [contagem de palavras], next }
  if (!cacheAmud[nome]) {
    const d = await getJSON(`${API}/texts/${encodeURIComponent(nome)}?context=0&commentary=0`);
    cacheAmud[nome] = { n: d.he.length, pal: d.he.map(x => palavras(limpa(x))), next: d.next };
  }
  return cacheAmud[nome];
}
async function trechoGuemara(pos) {
  let { amud: a, seg } = pos, total = 0;
  const inicio = { a, seg };
  let fim = { a, seg };
  for (;;) {
    const info = await amud(a);
    if (seg > info.n) {                              // passou do fim do amud
      if (!info.next) break;                         // fim do tratado (ajustar à mão)
      a = info.next; seg = 1; continue;
    }
    if (total > 0 && total + info.pal[seg - 1] > PALAVRAS_GUEMARA * 1.4) break;
    total += info.pal[seg - 1]; fim = { a, seg }; seg++;
    if (total >= PALAVRAS_GUEMARA) break;
  }
  const ref = inicio.a === fim.a
    ? `${inicio.a}:${inicio.seg}` + (fim.seg > inicio.seg ? `-${fim.seg}` : '')
    : `${inicio.a}:${inicio.seg}-${fim.a.split(' ').pop()}:${fim.seg}`;
  return { ref, proximo: { amud: a, seg } };
}

// ---- Peninei Halachá em sequência ----
const cacheCap = {};
async function secoesNoCapitulo(livro, cap) {
  const k = livro + ' ' + cap;
  if (cacheCap[k] === undefined) {
    const d = await getJSON(`${API}/v3/texts/${encodeURIComponent(k)}?version=${encodeURIComponent('hebrew|' + VERSOES.halacha.he)}`);
    cacheCap[k] = d.versions?.[0]?.text?.length || 0;
  }
  return cacheCap[k];
}
async function proximaSecao(pos) {
  let { livro, cap, sec } = pos;
  sec++;
  if (sec > await secoesNoCapitulo(livro, cap)) { cap++; sec = 1; }
  if (!(await secoesNoCapitulo(livro, cap))) throw new Error(`Fim de ${livro}: escolher o próximo livro em tools/plano.json`);
  return { livro, cap, sec };
}

// ---- avanço nas leituras em sequência ----
const NOME_PT = { 'Mishnah Megillah': 'Meguilá', 'Mishnah Rosh Hashanah': 'Rosh Hashaná', 'Mishnah Sukkah': 'Sucá', 'Mishnah Taanit': 'Taanit', 'Berakhot': 'Berachot', 'Shabbat': 'Shabat', 'Eruvin': 'Eruvin', 'Pesachim': 'Pessachim', 'Peninei Halakhah, Shabbat': 'Shabat', 'Peninei Halakhah, Likkutim I': 'Likutim I' };
const cacheForma = {};
async function forma(livro) {
  if (!cacheForma[livro]) cacheForma[livro] = (await getJSON(`${API}/shape/${encodeURIComponent(livro)}`))[0];
  return cacheForma[livro];
}
async function avancoGuemara(ref) {                     // ex.: "Berakhot 2b:18-3a:6" -> posição do fim
  const m = ref.match(/^(.*) (\d+)([ab]):\d+(?:-(?:(\d+)([ab]):)?\d+)?$/);
  if (!m) return null;
  const livro = m[1], daf = +(m[4] || m[2]), lado = m[5] || m[3];
  const total = (await forma(livro)).length;            // nº de amudim (índice do último)
  const pos = daf * 2 - (lado === 'a' ? 1 : 0);
  return { texto: `${NOME_PT[livro] || livro} · daf ${daf}${lado === 'a' ? '' : ' amud b'} de ${Math.ceil(total / 2)}`,
           pct: Math.round(1000 * (pos - 2) / (total - 2)) / 10 };
}
async function avancoPeninei(pos) {
  const caps = (await forma(pos.livro)).chapters;
  const total = caps.reduce((a, c) => a + c.length, 0);
  const feitas = caps.slice(0, pos.cap - 1).reduce((a, c) => a + c.length, 0) + pos.sec;
  return { texto: `Peninei Halachá · ${NOME_PT[pos.livro] || pos.livro} · cap. ${pos.cap} de ${caps.length}`,
           pct: Math.round(1000 * feitas / total) / 10 };
}

// ---- datas ----
const diaDaSemana = data => { const [y, m, d] = data.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };

async function carregaPlano() {
  return existsSync(PLANO) ? JSON.parse(await readFile(PLANO, 'utf8')) : { dias: {} };
}

// ---- Mishná em sequência ----
async function trechoMishna(pos) {                      // pos = próxima mishná a estudar
  const caps = (await forma(pos.livro)).chapters;
  let { cap, num } = pos;
  if (cap > caps.length) throw new Error(`Fim de ${pos.livro}: acrescente o próximo tratado em TRATADOS_MISHNA (rascunho.mjs)`);
  const ini = { cap, num };
  for (let i = 1; i < MISHNAYOT_POR_DIA; i++) {
    if (num < caps[cap - 1]) num++;
    else if (cap < caps.length) { cap++; num = 1; }
  }
  const ref = `${pos.livro} ${ini.cap}:${ini.num}` + (cap === ini.cap ? (num > ini.num ? `-${num}` : '') : `-${cap}:${num}`);
  let proximo = num < caps[cap - 1] ? { livro: pos.livro, cap, num: num + 1 } : { livro: pos.livro, cap: cap + 1, num: 1 };
  if (proximo.cap > caps.length) {                        // acabou o tratado: passa ao próximo da lista, se houver
    const seg = TRATADOS_MISHNA[TRATADOS_MISHNA.indexOf(pos.livro) + 1];
    if (seg) proximo = { livro: seg, cap: 1, num: 1 };
  }
  const total = caps.reduce((a, c) => a + c), feitas = caps.slice(0, cap - 1).reduce((a, c) => a + c, 0) + num;
  return { ref, proximo, avanco: { texto: `${NOME_PT[pos.livro] || pos.livro} · cap. ${cap} de ${caps.length}`, pct: Math.round(1000 * feitas / total) / 10 } };
}

async function posicoes(plano, data) {
  const anteriores = Object.keys(plano.dias).filter(d => d < data).sort();
  const ult = anteriores.length ? plano.dias[anteriores.at(-1)] : null;
  if (plano.dias[data]) {
    const p = plano.dias[data];
    if (!p.mishna) {                                     // dias gerados antes da Mishná em sequência
      const m = await trechoMishna(ult?.mishnaProximo || INICIO.mishna);
      Object.assign(p, { mishna: m.ref, mishnaProximo: m.proximo, mishnaAvanco: m.avanco });
    }
    return p;
  }
  const g = await trechoGuemara(ult ? ult.guemaraProximo : INICIO.guemara);
  const h = ult ? await proximaSecao(ult.halacha) : INICIO.halacha;
  const m = await trechoMishna(ult?.mishnaProximo || INICIO.mishna);
  return (plano.dias[data] = { mishna: m.ref, mishnaProximo: m.proximo, mishnaAvanco: m.avanco, guemara: g.ref, guemaraProximo: g.proximo, halacha: h });
}

async function dia(plano, data) {
  const [y, m, dd] = data.split('-').map(Number);
  const cal = await getJSON(`${API}/calendars?year=${y}&month=${m}&day=${dd}&diaspora=0&timezone=Asia/Jerusalem`);
  const item = t => cal.calendar_items.find(i => i.title.en === t);
  const parasha = item('Parashat Hashavua');
  const pos = await posicoes(plano, data);
  const alia = diaDaSemana(data);                         // 0 = domingo
  const aliyot = parasha?.extraDetails?.aliyot || [];
  let aliaRef = aliyot[alia], aliaNome = `${alia + 1}ª aliyá`;
  if (alia === 5 && aliyot[6]) {                          // sexta-feira: 6ª e 7ª aliyá, para fechar a parashá antes do Shabat
    aliaRef = `${aliyot[5].split('-')[0]}-${aliyot[6].split('-').pop().split(' ').pop()}`;
    aliaNome = '6ª e 7ª aliyá';
  }

  const hal = await texto(`${pos.halacha.livro} ${pos.halacha.cap}:${pos.halacha.sec}`, VERSOES.halacha);
  const blocos = [
    { id: 'mishna',  titulo: 'Mishná',  tituloHe: 'משנה', avanco: pos.mishnaAvanco, ...(await texto(pos.mishna, VERSOES.mishna)) },
    { id: 'guemara', titulo: 'Guemará', tituloHe: 'גמרא', avanco: await avancoGuemara(pos.guemara), ...(await texto(pos.guemara, VERSOES.guemara)) },
    { id: 'halacha', titulo: 'Halachá', tituloHe: 'הלכה', subtitulo: 'Peninei Halachá', avanco: await avancoPeninei(pos.halacha), ...hal },
  ];
  if (aliaRef) blocos.push({ id: 'chumash', titulo: 'Chumash', tituloHe: 'חומש',
    subtitulo: `${aliaNome} de ${parasha.displayValue.en}`, ...(await texto(aliaRef, VERSOES.chumash)) });

  // comentário do Rav Steinsaltz (hebraico), trecho por trecho — base para a "explicação do trecho"
  const g = blocos.find(b => b.id === 'guemara');
  try {
    const st = await getJSON(`${API}/v3/texts/${encodeURIComponent('Steinsaltz on ' + g.ref)}`);
    const v = st.versions?.find(x => x.language === 'he');
    if (v) g.steinsaltz = achata(v.text).map(limpa);
  } catch (e) { console.error('Steinsaltz indisponível para', g.ref); }

  return {
    data,
    parasha: parasha ? { en: parasha.displayValue.en, he: parasha.displayValue.he } : null,
    blocos: blocos.map(b => ({ ...b, pt: b.he.map(() => ''), explicacao: '' })),
  };
}

await mkdir(RAIZ + 'rascunho', { recursive: true });
const plano = await carregaPlano();
for (const data of process.argv.slice(2).sort()) {
  if (diaDaSemana(data) === 6) { console.log(data, 'Shabat — sem estudo'); delete plano.dias[data]; continue; }
  const r = await dia(plano, data);
  await writeFile(`${RAIZ}rascunho/${data}.json`, JSON.stringify(r, null, 1));
  await writeFile(PLANO, JSON.stringify(plano, null, 1));
  console.log(data, r.blocos.map(b => `${b.ref} (${b.he.length} seg, ${palavras(b.he.join(' '))} pal.)`).join(' | '));
}
