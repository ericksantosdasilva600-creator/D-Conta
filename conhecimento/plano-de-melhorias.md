# Plano de melhorias do Dá Conta (programado em 30/11/2026)

Autorizado pelo Erick em 30/11/2026: executar tudo **dentro do site e do app** (sem criar outros apps), por tarefa agendada, e publicar quando tudo passar. Origem: `100-problemas-do-cotidiano.md` e `revisao-do-app-2026-11-30.md`.

## Regras de cada execução
1. Leia `CLAUDE.md` e `conhecimento/README.md` inteiros. Siga as regras (nome "Dá Conta", chaves `nyvo.*`, não ligar monetização, não remover login Manus/MySQL, não mexer em `fb/`, nunca enviar dados do usuário para IA, sem force push).
2. Pegue os **próximos 2 itens** sem `[x]` abaixo, na ordem (A antes de B). Pule os marcados "depende do Erick".
3. Para cada item: escreva o teste primeiro (lib pura em `tests/`), implemente, rode `pnpm check` e `pnpm test`.
4. Teste no navegador de verdade (Playwright, `require('playwright')`, servir `docs/` com `python3 -m http.server` apontando `/D-Conta/` para `docs/`), no computador (1366 px) e no celular (390 px): o fluxo do item funciona, nada quebra, sem rolagem lateral, sem erro de página. Dados antigos nunca se perdem: campo novo é opcional e passa por `normalizeStoredData` com teste.
5. Reconstrua com `NYVO_BASE_URL=/D-Conta/app pnpm build:site` e faça commit incluindo `docs/` inteiro.
6. Publique: `git fetch origin main`, junte a `main` (se `docs/` conflitar, resolva com `git checkout --ours docs/404.html docs/app/index.html` e reconstrua), confira de novo `pnpm check`, `pnpm test` e o build, e envie para `main` (`git push origin HEAD:main`; se o proxy recusar `D-Conta`, use `git remote set-url --push origin https://github.com/ericksantosdasilva600-creator/nyvo`). **Só publique se tudo passar.** Se algo falhar e você não resolver, desfaça o que quebrou, não publique e escreva o motivo ao lado do item.
7. Marque o item `[x]` com a data e uma linha do que foi feito (neste arquivo), faça commit e envie.
8. Textos para o usuário: português do Brasil, frases curtas, sem travessão, sem "não é X, é Y", cores com função (azul dinheiro, verde ações, âmbar prazo, coral só atraso e erro), contraste mínimo 4,5:1.
9. Envie uma notificação curta (PushNotification) com o que foi feito. Se todos os itens estiverem `[x]` ou "depende do Erick", desligue esta tarefa agendada (`update_trigger` com `enabled=false`; ache o id com `list_triggers`, nome "Plano de melhorias do Dá Conta").

## Fase A. Ajustes rápidos da revisão
- [x] **A1 Ortografia.** Varrer todos os textos visíveis (`app/`, `components/`, `lib/`, `site-static/`) por erros de grafia e acentos; corrigir. Pronto quando: nenhuma palavra errada achada em uma leitura completa. *Feito 30/11: nenhum erro real achado; teste `tests/ortografia.test.ts` guarda contra novos.*
- [x] **A2 Dados de exemplo equilibrados.** `lib/demo-data.ts`: saldo do mês positivo, no máximo 1 conta perto do vencimento, nenhuma vencida; textos dizem "exemplo". O botão "Remover dados de exemplo" continua. Pronto quando: ao carregar o exemplo, a tela Hoje abre calma, com saldo positivo. *Feito 30/11 (47 testes).*
- [x] **A3 Data do topo segue o relógio.** Conferir `DashboardScreen` e criar teste com `TZ=America/Cuiaba` e virada de dia. Pronto quando: teste passa e a data muda à meia-noite local. *Feito 30/11: `useNow` + `lib/today.ts`; virada da meia-noite conferida no navegador.*
- [x] **A4 "Pagar" com clareza e Desfazer.** Estender `lib/toast.tsx` com ação opcional ("Desfazer"). Ao pagar uma conta: aviso "Aluguel pago em 30 de nov. O saldo do mês foi atualizado." com Desfazer por 6 s, que volta ao estado anterior (inclusive o "Paga" da conta fixa). *Feito 30/11: pagar mostra o que houve com o saldo e tem Desfazer (Hoje e Finanças).*
- [ ] **A5 Prévia do registro rápido e do Segundo cérebro.** Mostrar antes de salvar o que foi entendido: valor, tipo, categoria, data, conta; no Segundo cérebro, a classificação de cada linha (tarefa, compromisso, anotação) com opção de trocar.
- [ ] **A6 Remanejar atrasadas por critério.** Antes de confirmar, escolher: por prazo, por prioridade ou por menor esforço. Continuam no máximo 3 por dia.
- [ ] **A7 Barra superior mais limpa.** No computador, agrupar os ícones secundários (Lembretes, Pro, Ajuda, Configurações, Modo) com dica ao passar o mouse e rótulo acessível; testar de 1024 a 1366 px.
- [ ] **A8 Atalhos nos cartões "Seus pilares".** Cada cartão ganha o botão da ação principal: Novo gasto, Marcar hábito, Nova tarefa, Nova anotação.
- [ ] **A9 Backup completo.** Baixar arquivo `.json` com todos os dados e importar de arquivo (com validação e cópia de segurança antes de substituir); exportar movimentos em `.csv`; lembrete a cada 30 dias. O copiar/restaurar por texto continua.
- [ ] **A10 Links antigos `/nyvo/`.** *Depende do Erick:* criar um repositório chamado `nyvo` com GitHub Pages e uma página que redireciona para `/D-Conta/`. Não executar sozinho.
- [ ] **A11 Descrições dos painéis (Central de Divulgação, Andamento, 100 estratégias).** *Depende do Erick:* são páginas do claude.ai fora do repositório.

## Fase B. Funcionalidades (por prioridade)
Responder as 7 perguntas do Dá Conta (ver `100-problemas-do-cotidiano.md`).
- [ ] **B1 Previsão e alerta de risco na tela Hoje.** Usar `lib/simulation.ts`: "sobra prevista do mês", "pode gastar por dia até o fim do mês" e aviso (cor coral só se negativo) quando as despesas previstas passam da renda. Pronto quando: conta testada com casos de mês cheio, vazio e negativo.
- [ ] **B2 Calendário financeiro.** Visão de mês com vencimentos, recebimentos, tarefas e provas; toque no dia abre a lista. Nova seção em Finanças ("Calendário").
- [ ] **B3 Controle de assinaturas.** Detectar cobranças recorrentes (mesmo nome e valor parecido em 2 meses seguidos) e permitir lista manual; total por mês e por ano; lembrete de revisão.
- [ ] **B4 Parcelas futuras.** Linha do tempo dos compromissos de cartão e compras parceladas por mês, com o total comprometido da renda.
- [ ] **B5 Planejamento de compras.** Lista de compras com preço previsto, limite de gasto e total; botão "virar despesa".
- [ ] **B6 Divisão de despesas.** Pessoas, quem pagou, quanto cada um deve, quitar. Modelo novo com migração e testes.
- [ ] **B7 Despesas da casa e da família.** Visão compartilhada sobre o B6 (casa, filhos, mercado).
- [ ] **B8 Metas ligadas à simulação.** "Quanto guardar por mês" para chegar na meta, criando o cenário na Simulação com um toque.
- [ ] **B9 Plano de quitação de dívidas.** Bola de neve e avalanche com datas, usando os mesmos cálculos de `quitar-dividas.html`.
- [ ] **B10 Cofre de comprovantes.** Lista com busca dos recibos e comprovantes já anexados aos movimentos, filtro por mês e por categoria.
- [ ] **B11 Saúde.** Modelos de lembrete para consulta, exame e remédio (usa Lembretes).
- [ ] **B12 Calendário de estudos.** Provas e trabalhos aparecem no calendário do B2.

## Fase C. Ouvir pessoas
- [ ] **C1 Roteiro de 5 perguntas** para conversar com 5 a 10 pessoas e descobrir quais problemas da lista pesam mais (o Erick conversa; o Claude só prepara o roteiro em `conhecimento/`).
- [ ] **C2 Entrar com Google ou criar conta própria no site (pedido do Erick, 01/12).** O código já existe (login Manus e Supabase, botão Google que só aparece com o provedor ligado), mas o modo publicado é local-only. *Depende do Erick:* reativar o projeto Supabase pausado, ligar o provedor Google e decidir se quer sincronizar os dados na nuvem. Antes de ligar: atualizar a política de privacidade, a CSP em `scripts/finish-site.mjs` e os textos "dados só neste aparelho".
- [ ] **C3 Conectar o banco (Open Finance) para os Pix e transações aparecerem sozinhos (pedido do Erick, 01/12; ele disse "OnlyFans de informações", o nome certo é Open Finance).** Não dá para fazer direto: só empresas autorizadas pelo Banco Central acessam os bancos. O caminho é um agregador (por exemplo Pluggy ou Belvo; custo e termos a pesquisar), que exige servidor, conta de empresa (CNPJ), consentimento explícito da pessoa e política de privacidade nova (dado bancário é sensível, LGPD). Fica incompatível com o modo local-only e grátis de hoje. *Passo barato e já feito:* Finanças › Importar lê extrato OFX e CSV. Próximo passo possível: facilitar a importação (guia por banco, lembrete semanal, reconhecer Pix). Decisão do Erick antes de qualquer cobrança ou servidor.

## Registro das execuções
(cada execução acrescenta uma linha: data, itens feitos, o que ficou pendente e por quê)

- 30/11 (execução direta, a pedido do Erick): A1–A4 feitas. 293 testes, tsc ok, teste de navegador (desktop e celular) sem falhas. Próximo: A5.
- 01/12 (pedido do Erick): aba Ferramentas no app com todas as calculadoras e guias do site (42), busca e categorias; cabeçalho do computador ficou só com nomes para caber 7 abas. Soma dos movimentos escolhidos em Finanças (PR 8).
