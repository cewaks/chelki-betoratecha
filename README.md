# חלקי בתורתך — estudo diário de Torá

PWA pessoal de estudo diário (~10 min), no espírito do "ותן חלקנו": um pouco de cada área por dia, em hebraico com tradução e explicação em português.

## Programa do dia (desde domingo, 13/12/2026)
| Bloco | Fonte | Ciclo |
|---|---|---|
| Mishná | Mishná Yomit | 2 mishnayot/dia (calendário da Sefaria) |
| Guemará | Talmud Bavli em sequência própria | começa em Berachot 2a, ~120 palavras/dia, continua de onde parou |
| Halachá | Peninei Halachá (Rav Eliezer Melamed) | 1 seção por dia, começa em Shabat 1:1 |
| Chumash | aliyá do dia da parashá | domingo = 1ª … Shabat = 7ª (diáspora) |

As posições das leituras em sequência ficam em `tools/plano.json` (uma entrada por data). Para mudar de livro do Peninei ou de tratado, edite a última entrada ali.
O programa começa em 13/12/2026 (constante `INICIO` no index.html); dias anteriores foram removidos e marcações de antes dessa data são apagadas pelo app.

## Como funciona
- `conteudo/AAAA-MM-DD.json` — o estudo pronto de cada dia (hebraico + português + explicação).
- Se o arquivo do dia não existir, o app avisa e aponta para a Sefaria.
- Dias anteriores com blocos não marcados aparecem em "Ficou para trás" na tela de hoje.
- Progresso (dias marcados, sequência, preferências) fica no `localStorage` do aparelho; há exportar/importar backup nos Ajustes.

## Preparar novos dias
```bash
# 1. rascunho com hebraico + inglês de referência (precisa de rede para sefaria.org)
NODE_USE_ENV_PROXY=1 node tools/rascunho.mjs 2026-12-15 2026-12-16 ...   # datas em ordem; atualiza tools/plano.json
# 2. escrever as traduções num arquivo tools/pt-*.json no formato:
#    { "AAAA-MM-DD": { "mishna": { "pt": ["seg1", ...], "explicacao": "..." }, "guemara": {...}, "halacha": {...}, "chumash": {...} } }
#    (um item de "pt" por segmento de hebraico — o script confere)
# 3. juntar e atualizar conteudo/indice.json
node tools/juntar.mjs tools/pt-xxxx.json
```
(`NODE_USE_ENV_PROXY=1` só é necessário no ambiente com proxy do Claude Code.)

## Rodar localmente
```bash
python3 -m http.server 8000   # abrir http://localhost:8000
```

## Fontes e licenças
Textos e calendário via [Sefaria](https://www.sefaria.org). Hebraico: Torat Emet 357/363, William Davidson Edition, Peninei Halakhah (Yeshivat Har Bracha) — CC-BY-NC, uso pessoal não comercial — e Tanach with Nikkud (domínio público).
Traduções de referência: Mishnah Yomit (Dr. Joshua Kulp, CC-BY), William Davidson English (CC-BY-NC), Sefaria Community Translation (CC0).
Tradução e explicações em português geradas com IA — conferir com o original.

## Hospedagem
GitHub Pages a partir da branch `main`. Uma tarefa agendada semanal (quinta à noite) gera os 7 dias seguintes e faz push em `main`.
