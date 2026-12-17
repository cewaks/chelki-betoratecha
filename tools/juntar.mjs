// Junta o rascunho (hebraico) com o arquivo de traduções e grava conteudo/AAAA-MM-DD.json
// Uso: node tools/juntar.mjs tools/pt-xxx.json
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const RAIZ = new URL('..', import.meta.url).pathname;
const pt = JSON.parse(await readFile(process.argv[2], 'utf8'));
const { existsSync } = await import('node:fs');
const RES = RAIZ + 'tools/reserva.json';
const reserva = existsSync(RES) ? JSON.parse(await readFile(RES, 'utf8')) : {};
await mkdir(RAIZ + 'conteudo', { recursive: true });
for (const [data, blocos] of Object.entries(pt)) {
  const r = JSON.parse(await readFile(`${RAIZ}rascunho/${data}.json`, 'utf8'));
  for (const b of r.blocos) {
    const t = blocos[b.id] || reserva[`${b.id}|${b.ref}`];   // reserva: traduções prontas de trechos que mudaram de dia
    if (!t) throw new Error(`${data}: falta ${b.id}`);
    if (t.pt.length !== b.he.length) throw new Error(`${data} ${b.id}: ${t.pt.length} segmentos em pt, ${b.he.length} em he`);
    b.pt = t.pt; b.explicacao = t.explicacao;
    if (t.ptExp) {
      if (t.ptExp.length !== b.he.length) throw new Error(`${data} ${b.id}: ${t.ptExp.length} explicações de trecho, ${b.he.length} segmentos`);
      b.ptExp = t.ptExp;
    }
    delete b.steinsaltz; // só referência para a tradução
    delete b.en; // inglês só serve de referência para a tradução
  }
  await writeFile(`${RAIZ}conteudo/${data}.json`, JSON.stringify(r, null, 1));
  console.log('ok', data);
}
// índice dos dias disponíveis
const { readdir } = await import('node:fs/promises');
const dias = (await readdir(RAIZ + 'conteudo')).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map(f => f.slice(0, 10)).sort();
await writeFile(RAIZ + 'conteudo/indice.json', JSON.stringify(dias));
