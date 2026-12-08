# Atualizar as tabelas do ano (todo janeiro)

As calculadoras trabalhistas e de MEI usam valores que mudam todo ano. O ano em uso fica em
`ANO_TABELAS`, no topo de `site-static/calculadoras/calc.js`. Quando o ano vira, o aviso aparece
no começo de cada sessão do Claude, e `pnpm tabelas` lista o que revisar.

Regra de ouro: só troque um número depois de ver o ato oficial publicado. Se ainda não saiu,
deixe as tabelas do ano anterior (as páginas já dizem que é uma estimativa) e tente de novo depois.

## Quando sai cada coisa

| O quê | Onde sai | Quando costuma sair |
| --- | --- | --- |
| Salário mínimo | Decreto no Diário Oficial (in.gov.br) | Últimos dias de dezembro |
| Faixas e teto do INSS | Portaria Interministerial MPS/MF (em 2026: nº 13, de 9/1/2026) | Primeira quinzena de janeiro |
| Tabela mensal do IRRF, dependente, desconto simplificado, redução até R$ 5.000 | Lei ou Medida Provisória; resumo na Receita Federal (gov.br/receitafederal › Tabelas) | Só muda se sair lei nova; confira em janeiro |
| DAS do MEI (5% do salário mínimo + ICMS/ISS) e limite de faturamento | Receita Federal e Portal do Empreendedor | Primeiros dias de janeiro |

## Passo a passo

1. Rode `pnpm tabelas` e anote os arquivos e linhas que citam o ano antigo.
2. Em `site-static/calculadoras/calc.js`, troque: `ANO_TABELAS`, `INSS` (faixas e alíquotas), `IR`,
   `DEPENDENTE`, `SIMPLIFICADO`, a redução em `comReducao` (se a lei mudar), `MEI` e o comentário
   com o número da portaria e das leis.
3. Refaça à mão, com a tabela oficial, os valores esperados em `tests/calculadoras.test.ts`
   (INSS de 1 salário mínimo, de R$ 3.000 e acima do teto; IR de R$ 5.000, R$ 6.000 e R$ 8.000; 13º; DAS).
   Não copie o resultado da calculadora para o teste: o teste existe para conferir a conta.
4. Nas páginas listadas no passo 1: título e descrição com o ano novo, valores citados no texto
   (salário mínimo, teto do INSS, faixas), perguntas frequentes e o JSON-LD.
   Datas de "atualizado em" de anos passados podem ficar como estão.
5. Atualize `<lastmod>` dessas páginas em `site-static/sitemap.xml` e suba a versão do cache em `site-static/sw.js`.
6. Troque "valem para 2026" no `CLAUDE.md` pelo ano novo.
7. `pnpm check`, `pnpm test`, `NYVO_BASE_URL=/D-Conta/app pnpm build:site`, confira as páginas no navegador
   e faça commit com `docs/` inteiro.

Páginas acompanhadas pelo teste `tests/tabelas.test.ts` (lista em `scripts/check-tabelas.mjs`):
se `ANO_TABELAS` mudar e alguma delas não citar o ano novo, o teste falha.

## Atualização 2027 (checklist)

Datas esperadas, na ordem em que costumam sair. Só troque número com o ato oficial publicado;
se não saiu, mantenha 2026 e tente de novo depois.

- [ ] **Salário mínimo** — decreto no Diário Oficial, últimos dias de dezembro de 2026.
  Afeta o DAS do MEI e a primeira faixa do INSS.
- [ ] **DAS do MEI** — Receita Federal e Portal do Empreendedor, primeiros dias de janeiro de
  2027: confirmar os 5% do novo salário mínimo, ICMS/ISS e se o limite de faturamento mudou.
- [ ] **Faixas e teto do INSS** — Portaria Interministerial MPS/MF, primeira quinzena de
  janeiro de 2027. Anotar número e data da portaria no comentário do `calc.js`.
- [ ] **IRRF** — conferir em janeiro de 2027 na Receita Federal (gov.br/receitafederal ›
  Tabelas): tabela mensal, dependente, desconto simplificado e a redução da Lei 15.270/2025.
  Só muda se sair lei nova.
- [ ] **Reforma tributária (CBS/IBS)** — em 2027 a CBS passa a ser cobrada e PIS/Cofins acabam
  (Lei Complementar 214/2025). Conferir se saíram as alíquotas de referência (cálculo do TCU e
  resolução do Senado); se saírem, trocar o cenário "sistema completo" da calculadora de
  reforma, que hoje é simulação. Se não saírem, manter a simulação dizendo isso.
- [ ] Rodar `pnpm tabelas` e seguir o passo a passo acima: `calc.js` (`ANO_TABELAS`, `INSS`,
  `IR`, `DEPENDENTE`, `SIMPLIFICADO`, redução, `MEI`), valores esperados refeitos à mão em
  `tests/calculadoras.test.ts`, textos/FAQ/JSON-LD das páginas e o bloco "Fonte e hipóteses"
  de cada calculadora (fonte nova e data da última verificação).
- [ ] Atualizar `<lastmod>` no `site-static/sitemap.xml`, subir a versão do cache em
  `site-static/sw.js` e trocar o ano no `CLAUDE.md`.
- [ ] `pnpm check`, `pnpm test`, build do site, conferir as páginas e commit com `docs/` inteiro.

### Pendência: domínio próprio

`daconta.app.br` ainda não foi comprado — não comprar sem aprovação. Quando o domínio trocar,
atualizar tudo que hoje aponta para o endereço do GitHub Pages: `canonical` e OG
(`og:url`/`og:image`) de todas as páginas, JSON-LD, `site-static/sitemap.xml`, os links
absolutos de compartilhamento das calculadoras, as rotas/base do build e a checagem de host em
`site-static/conta.js` (sem isso a contagem anônima de visitas para de contar no domínio novo).
