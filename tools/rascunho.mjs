// Gera o rascunho do estudo de um dia a partir da Sefaria.
// Uso: node tools/rascunho.mjs 2026-12-08 [2026-12-09 ...]
// Saída: rascunho/AAAA-MM-DD.json  (hebraico + inglês de referência; o português é preenchido depois)
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const API = 'https://www.sefaria.org/api';
const RAIZ = new URL('..', import.meta.url).pathname;

// Data de referência do ciclo de Pirkei Avot (dia 0 = Avot 1:1)
const INICIO_AVOT = '2026-12-08';
const MAX_PALAVRAS_GUEMARA = 90;

// Versões fixas, para o português ficar alinhado com o hebraico segmento a segmento
const VERSOES = {
  mishna:   { he: 'Torat Emet 357', en: 'Mishnah Yomit by Dr. Joshua Kulp' },
  guemara:  { he: 'William Davidson Edition - Vocalized Aramaic', en: 'William Davidson Edition - English' },
  halacha:  { he: 'Torat Emet 363', en: 'Sefaria Community Translation' },
  avot:     { he: 'Torat Emet 357', en: 'Mishnah Yomit by Dr. Joshua Kulp' },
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
  .replace(/\s+\n/g, '\n')
  .trim();

const achata = t => Array.isArray(t) ? t.flat(Infinity) : [t];

async function texto(ref, versoes) {
  const q = encodeURIComponent(ref);
  const url = `${API}/v3/texts/${q}?version=${encodeURIComponent('hebrew|' + versoes.he)}&version=${encodeURIComponent('english|' + versoes.en)}`;
  const d = await getJSON(url);
  const he = d.versions.find(v => v.language === 'he');
  const en = d.versions.find(v => v.language === 'en');
  if (!he) throw new Error('Sem hebraico para ' + ref);
  return {
    ref: d.ref, heRef: d.heRef,
    // sectionRef/sub-refs de cada segmento (para a Guemará, que é recortada)
    he: achata(he.text).map(limpa),
    en: en ? achata(en.text).map(limpa) : [],
    fonte: { he: he.versionTitle, heLicenca: he.license, en: en?.versionTitle, enLicenca: en?.license },
  };
}

function diasEntre(a, b) {
  return Math.round((Date.UTC(...b.split('-').map((n, i) => i === 1 ? n - 1 : +n)) -
                     Date.UTC(...a.split('-').map((n, i) => i === 1 ? n - 1 : +n))) / 864e5);
}

async function refsAvot() {
  const cache = RAIZ + 'tools/avot.json';
  if (existsSync(cache)) return JSON.parse(await readFile(cache, 'utf8'));
  const d = await getJSON(`${API}/v3/texts/Pirkei%20Avot?version=${encodeURIComponent('hebrew|Torat Emet 357')}`);
  const caps = d.versions[0].text;
  const refs = [];
  caps.forEach((cap, i) => cap.forEach((_, j) => refs.push(`Pirkei Avot ${i + 1}:${j + 1}`)));
  await writeFile(cache, JSON.stringify(refs));
  return refs;
}

async function guemara(daf) {
  // daf ex.: "Arakhin 21" -> pega o início do amud a, até ~MAX_PALAVRAS palavras
  const t = await texto(daf + 'a', VERSOES.guemara);
  let n = 0, palavras = 0;
  while (n < t.he.length && (n === 0 || palavras + t.he[n].split(/\s+/).length <= MAX_PALAVRAS_GUEMARA)) {
    palavras += t.he[n].split(/\s+/).length; n++;
  }
  const ref = `${daf}a:1` + (n > 1 ? `-${n}` : '');
  const r = await texto(ref, VERSOES.guemara);
  r.daf = daf;
  return r;
}

async function dia(data) {
  const [y, m, dd] = data.split('-').map(Number);
  const cal = await getJSON(`${API}/calendars?year=${y}&month=${m}&day=${dd}&timezone=America/Sao_Paulo`);
  const item = t => cal.calendar_items.find(i => i.title.en === t);

  const parasha = item('Parashat Hashavua');
  const mish = item('Daily Mishnah');
  const daf = item('Daf Yomi');
  const hal = item('Halakhah Yomit');
  const avotRefs = await refsAvot();
  const avotRef = avotRefs[((diasEntre(INICIO_AVOT, data) % avotRefs.length) + avotRefs.length) % avotRefs.length];

  const blocos = [
    { id: 'mishna',  titulo: 'Mishná',   tituloHe: 'משנה',  ...(await texto(mish.ref, VERSOES.mishna)) },
    { id: 'guemara', titulo: 'Guemará',  tituloHe: 'גמרא',  ...(await guemara(daf.ref)) },
    { id: 'halacha', titulo: 'Halachá',  tituloHe: 'הלכה',  ...(await texto(hal.ref, VERSOES.halacha)) },
    { id: 'avot',    titulo: 'Pirkei Avot', tituloHe: 'פרקי אבות', ...(await texto(avotRef, VERSOES.avot)) },
  ];

  return {
    data,
    parasha: parasha ? { en: parasha.displayValue.en, he: parasha.displayValue.he } : null,
    blocos: blocos.map(b => ({ ...b, pt: b.he.map(() => ''), explicacao: '' })),
  };
}

await mkdir(RAIZ + 'rascunho', { recursive: true });
for (const data of process.argv.slice(2)) {
  const r = await dia(data);
  await writeFile(`${RAIZ}rascunho/${data}.json`, JSON.stringify(r, null, 1));
  console.log(data, r.blocos.map(b => `${b.ref} (${b.he.length} seg, ${b.he.join(' ').split(/\s+/).length} pal.)`).join(' | '));
}
