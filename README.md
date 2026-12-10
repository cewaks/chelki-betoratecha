# חלקי בתורתך — estudo diário de Torá

PWA pessoal de estudo diário (~10 min), no espírito do "ותן חלקנו": um pouco de cada área por dia, em hebraico com tradução e explicação em português.

## Programa do dia
| Bloco | Fonte | Ciclo |
|---|---|---|
| Mishná | Mishná Yomit | 2 mishnayot/dia (calendário da Sefaria) |
| Guemará | Daf Yomi | só o início do amud א do daf do dia (~90 palavras) |
| Halachá | Halachá Yomit | Shulchan Aruch O.C., ~3 seifim/dia |
| Pirkei Avot | Avot | 1 mishná/dia, ciclo contínuo a partir de 2026-12-08 |

## Como funciona
- `conteudo/AAAA-MM-DD.json` — o estudo pronto de cada dia (hebraico + português + explicação).
- Se o arquivo do dia não existir, o app busca ao vivo na Sefaria (hebraico + inglês) e avisa.
- Progresso (dias marcados, sequência, preferências) fica no `localStorage` do aparelho; há exportar/importar backup nos Ajustes.

## Preparar novos dias
```bash
# 1. rascunho com hebraico + inglês de referência (precisa de rede para sefaria.org)
NODE_USE_ENV_PROXY=1 node tools/rascunho.mjs 2026-12-15 2026-12-16 ...
# 2. escrever as traduções num arquivo tools/pt-*.json no formato:
#    { "AAAA-MM-DD": { "mishna": { "pt": ["seg1", ...], "explicacao": "..." }, "guemara": {...}, "halacha": {...}, "avot": {...} } }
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
Textos e calendário via [Sefaria](https://www.sefaria.org). Hebraico: Torat Emet 357/363 e William Davidson Edition (CC-BY-NC — uso pessoal, não comercial).
Traduções de referência: Mishnah Yomit (Dr. Joshua Kulp, CC-BY), William Davidson English (CC-BY-NC), Sefaria Community Translation (CC0).
Tradução e explicações em português geradas com IA — conferir com o original.

## Hospedagem atual: artifact do Claude
O app está publicado como artifact (slug `445c45fe-bd2a-4f22-bcc6-d5371cad98c4`), com estes mesmos arquivos.
O progresso fica no db da artifact (`data/users/<id>`, um doc por dia `d-AAAA-MM-DD` e um doc `prefs`).
Na artifact não há acesso de rede à Sefaria nem service worker: só aparecem os dias que já estão em `conteudo/`.
Uma tarefa agendada semanal lê `tools/` daqui, gera os próximos 7 dias e publica os novos `conteudo/*.json` (modo patch).
