# חלקי בתורתך — estudo diário de Torá

PWA pessoal de estudo diário (~10 min), no espírito do "ותן חלקנו": um pouco de cada área por dia, em hebraico com tradução e explicação em português.

## Programa do dia (desde domingo, 13/12/2026)
| Bloco | Fonte | Ciclo |
|---|---|---|
| Mishná | Mishná em sequência própria (Seder Moed) | 2 mishnayot/dia; ordem em `TRATADOS_MISHNA` no rascunho.mjs: Meguilá → Rosh Hashaná |
| Guemará | Talmud Bavli em sequência própria | começa em Berachot 2a, ~120 palavras/dia, continua de onde parou |
| Halachá | Peninei Halachá (Rav Eliezer Melamed) | 1 seção por dia. 13–25/12: Shabat 1:1–1:12 (pausado; retomar em 1:13 — já traduzido na reserva). Desde 27/12: Likutim I 1:1 (sem tradução inglesa na Sefaria: traduzir do hebraico) |
| Chumash | aliyá do dia da parashá | domingo = 1ª … quinta = 5ª, sexta = 6ª + 7ª (calendário de Israel) |

Guemará: além da tradução, cada trecho tem `ptExp` (explicação do trecho, a partir do comentário do Rav Steinsaltz — campo `steinsaltz` do rascunho — e da edição William Davidson). Rezas antes/depois do estudo: Berachot 28b.

**Shabat:** não há estudo. O gerador não cria arquivo para sábado; Mishná, Guemará e Peninei continuam no domingo de onde pararam. No app, o Shabat não quebra a sequência.

**Sexta:** além dos quatro blocos, um dvar Torá para a mesa e perguntas e respostas para as crianças (nível de 8 anos), com folha para imprimir antes do Shabat. Não contam para o 4/4.

As posições das leituras em sequência ficam em `tools/plano.json` (uma entrada por data). Para mudar de livro do Peninei ou de tratado, edite a última entrada ali.
O programa começa em 13/12/2026 (constante `INICIO` no index.html); dias anteriores foram removidos e marcações de antes dessa data são apagadas pelo app.

## Como funciona
- `conteudo/AAAA-MM-DD.json` — o estudo pronto de cada dia (hebraico + português + explicação).
- Se o arquivo do dia não existir, o app avisa e aponta para a Sefaria.
- A tela inicial é uma casa em Jerusalém: cada bloco estudado acende uma janela, e embaixo fica a pergunta do dia (`gancho`). O céu muda com a hora; o estudo abre um bloco por vez, com a reza antes e depois.
- Um bloco marcado já mantém a sequência de dias; os quatro completam o dia.
- Dias anteriores com blocos não marcados aparecem no fim da tela de hoje.
- Progresso (dias marcados, sequência, preferências) fica no `localStorage` do aparelho e, com login (mesma conta do app Tarefas), é sincronizado na tabela `chelki_progresso` do Supabase (RLS: cada usuário só vê o próprio progresso). Também há exportar/importar backup nos Ajustes.
- Cada bloco em sequência mostra o avanço (campo `avanco` gerado pelo `rascunho.mjs`, ex.: "Berachot · daf 3 de 64").
- `conteudo/glossario.json`: termos técnicos com definição curta; o app sublinha a 1ª ocorrência de cada termo por bloco. Ao traduzir dias novos, acrescentar termos novos que apareçam.
- `tools/reserva.json`: traduções prontas de trechos que mudaram de dia; o `juntar.mjs` usa automaticamente quando a referência bate.

## Preparar novos dias
```bash
# 1. rascunho com hebraico + inglês de referência (precisa de rede para sefaria.org)
NODE_USE_ENV_PROXY=1 node tools/rascunho.mjs 2026-12-15 2026-12-16 ...   # datas em ordem; atualiza tools/plano.json
# 2. escrever as traduções num arquivo tools/pt-*.json no formato:
#    { "AAAA-MM-DD": { "mishna": { "pt": ["seg1", ...], "explicacao": "..." }, "guemara": {...}, "halacha": {...}, "chumash": {...} } }
#    (um item de "pt" por segmento de hebraico — o script confere)
# 3. juntar e atualizar conteudo/indice.json
node tools/juntar.mjs tools/pt-xxxx.json
# 4. pergunta do dia (todo dia) e, na sexta, dvar Torá e perguntas das crianças, num arquivo tools/extras-*.json:
#    { "AAAA-MM-DD": { "gancho": { "bloco": "guemara", "pergunta": "..." },
#        "mesa": { "titulo", "texto": [parágrafos], "pergunta", "fontes": [...] },
#        "criancas": { "perguntas": [{ "p", "r" }], "conversa" } } }
#    a pergunta do dia tem de ser respondida pelo bloco indicado; as fontes do dvar Torá têm de ser conferidas
node tools/extras.mjs tools/extras-xxxx.json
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
