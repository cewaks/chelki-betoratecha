// Acrescenta aos dias já prontos a pergunta do dia e, na sexta, o dvar Torá e as perguntas das crianças.
// Uso (depois do juntar.mjs): node tools/extras.mjs tools/extras-xxxx.json
import { readFile, writeFile } from 'node:fs/promises';
const RAIZ = new URL('..', import.meta.url).pathname;
const extras = JSON.parse(await readFile(process.argv[2], 'utf8'));
const exige = (ok, msg) => { if (!ok) throw new Error(msg); };
const texto = s => typeof s === 'string' && s.trim() !== '';
const perguntas = l => Array.isArray(l) && l.length > 0 && l.every(x => texto(x.p) && texto(x.r));
for (const [data, x] of Object.entries(extras)) {
  const arq = `${RAIZ}conteudo/${data}.json`;
  const dia = JSON.parse(await readFile(arq, 'utf8'));
  exige(texto(x.gancho?.pergunta), `${data}: falta a pergunta do dia (gancho)`);
  exige(dia.blocos.some(b => b.id === x.gancho.bloco), `${data}: gancho aponta para o bloco inexistente "${x.gancho.bloco}"`);
  if (new Date(data + 'T12:00:00Z').getUTCDay() === 5) {
    const m = x.mesa, c = x.criancas;
    exige(m && texto(m.titulo) && m.texto?.length && m.texto.every(texto) && texto(m.pergunta) && m.fontes?.length, `${data}: sexta sem dvar Torá completo (mesa)`);
    exige(c && perguntas(c.pequenos) && perguntas(c.maiores) && texto(c.conversa), `${data}: sexta sem perguntas completas (criancas)`);
  }
  for (const k of ['gancho', 'mesa', 'criancas']) if (x[k]) dia[k] = x[k];
  await writeFile(arq, JSON.stringify(dia, null, 1));
  console.log('ok', data);
}
