# Base de conhecimento do Erick

O que o Erick ensinou (vídeos, prints e mensagens) e que vale para todos os negócios: Dá Conta, Mês no Azul, Cardápio na Mão, Currículo Pronto e Mão na Rede. Leia antes de qualquer tarefa de site, post, produto, venda ou divulgação. Acrescente aqui todo conhecimento novo que ele mandar, com a data e a fonte.

## Como o Erick trabalha
- Ele é o chefe; o Claude executa. Fala por voz, frases curtas; responda em português simples.
- Nunca usar as contas TikTok `erick.silva.xkazb` e Instagram `@opera_dor_real` (marca 7890300 no Metricool): têm outro objetivo. Instagram do Dá Conta: `@da_conta.49`.
- WhatsApp de pedidos: (65) 99679-0023. Cidade: Tangará da Serra (MT).
- Painel central: Central de Divulgação, https://claude.ai/artifact/TcEEJv5YKf8SNSutXMn7T3 (vendas, estratégias, o que a automação fez, regras).

## Regras de design (vídeos de 23/11/2026)
- **Cor do botão:** duas cores quietas fazem o clima; a terceira, o contrário delas, só no botão de comprar. Exemplos dele: terracota e creme → petróleo; lavanda e branco → verde-lima; grafite e cinza → laranja queimado; azul aço e marinho → rosa pink; azul safira e oceano → verde neon; roxo e branco → dourado; laranja e verde floresta → amarelo-limão; preto e índigo → menta.
- Aplicado: Mês no Azul verde neon, Cardápio na Mão petróleo, Currículo Pronto laranja queimado, Dá Conta amarelo sol.

## O básico de todo site
404 própria, botão de ação no topo, links internos, página de obrigado, trilha de navegação, estudos de caso, 5 perguntas frequentes, prazo de resposta, botão fixo no celular, robots.txt, título único e meta-descrição por página, imagem de compartilhamento, botão de WhatsApp, avaliações reais, texto alternativo nas imagens, sitemap.xml, privacidade, Analytics e pixel (estes dois só com consentimento e política atualizada).

## LGPD e Código do Consumidor (até R$ 50 milhões de multa)
Política de privacidade que diga o que coleta, que usa IA e com quem divide; apagar de verdade o que a pessoa pedir; nada de arquivo público; nada de depoimento falso; teste grátis avisa antes de cobrar; cancelar tão fácil quanto assinar; 7 dias de arrependimento em venda online (CDC art. 49). Nunca disparar mensagem em massa no WhatsApp para quem não pediu.

## Para não parecer feito por IA (26 sinais)
Evitar: 3 cartões iguais em linha, depoimento falso, emoji de brilho, frase "não é X, é Y", título em degradê, janela de terminal decorativa, esferas brilhando no fundo, emoji em todo título, travessão em todo lugar, mesmo ícone em tudo, grade "bento" vazia, preço em 3 planos sem motivo, "+10 mil usuários" inventado, botão "Saiba mais", nenhuma demonstração do produto, promessa sem prova, formulário que pede demais, telefone de exemplo genérico, faltar privacidade e termos.

## Produto e automação (vídeos de 09/11/2026)
- **13 peças de um app que cobra:** servidor 24 h, domínio, banco, login, cada usuário só vê os próprios dados, API entre tela e banco, gateway de pagamento, webhook, assinatura mensal, e-mail de senha, GitHub, chaves em variáveis de ambiente, alerta se cair, backup do banco toda noite.
- **Empresa de agentes (Paperclip):** o dono dá o objetivo, um "diretor" quebra em tarefas, outros executam; o dono define orçamento, aprova e pausa. Aqui isso é feito com tarefas agendadas (divulgação diária e diretor semanal).
- **Skills mais usadas do Claude Code:** find-skills, agent-browser, hyperframes (vídeo), grilling (perguntas antes de planejar), design-taste-frontend. Instalar só com autorização do Erick.

## Vídeos
Editar com o AI Producer (OpusClip): melhores trechos, sem erros nem pausas, legenda curta embaixo do rosto, palavra-chave em destaque, vertical com rosto no centro, zoom na frase principal, voz equilibrada, prévia antes de exportar. Só conteúdo próprio ou com permissão escrita (cortes de live alheia violam direito autoral).

## Oportunidades de negócio
- **30/11/2026 · Calculadora da reforma tributária (vídeo @oreidosites), FEITA em `site-static/calculadoras/reforma-tributaria.html` (cenário 2026 e simulação do sistema completo; revisar quando saírem as alíquotas oficiais):** a Receita Federal publicou no GitHub, com licença MIT, o código de três ferramentas da reforma tributária: `calculadora-rtc-regime-regular` (CBS, IBS e Imposto Seletivo), `calculadora-rtc-simples-nacional` (CBS e IBS no Simples) e `calculadora-rtc-gerador-danfse`. Ainda em versão beta. Ideia: serviço ou calculadora para contadores e pequenas empresas (por exemplo uma calculadora pública no Dá Conta). O pacote `rfbcalc` no PyPI não é oficial. Fontes: tecnoblog.net, agenciagov.ebc.com.br, reformatributaria.com.

## Reels de IA mandados em 30/11/2026
- **Segundo cérebro (Lucca Gambeta):** app em que a pessoa despeja tudo o que está na cabeça e a IA separa em tarefa, compromisso e anotação, encaixa na semana e remaneja sozinha o que não foi feito. Ideia direta para o Dá Conta, que já tem anotações e tarefas: "despejar tudo" e remanejar tarefas atrasadas.
- **"Modo Deus" (Arthur Botelho):** o modelo mais caro (Opus, esforço alto) só pensa e orquestra; agentes no modelo barato (Haiku) executam; loop de verificação; compactar o contexto em 40% (60% em tarefa grande); pastas organizadas e skills que melhoram com o uso. Ideia: tarefas agendadas simples podem rodar em modelo mais barato (só mudar o modelo se o Erick pedir).
- **MarkItDown (Marcos Maia):** ferramenta grátis da Microsoft (github.com/microsoft/markitdown) que converte PDF, Word, Excel e PowerPoint em texto Markdown limpo antes de mandar para a IA; gasta muito menos tokens. O "70% de economia" do vídeo é estimativa do autor. Use quando o Erick mandar documento grande.
- **10 repositórios do GitHub (Guilherme Morais):** Ponytail (evita complicar), UI UX Pro Max (design), Spec Kit (deixa claro o que se constrói), Taskmaster (organiza projeto grande), Serena (agente navega no código), Understand Anything (entende a base de código), Superpowers (fluxo de engenharia), GStack (fluxo do Garry Tan), Trail of Bits (segurança), Strix (teste de invasão). São código de terceiros: instalar só com autorização do Erick e revisando antes.
- **SEO e leitura por IA (Stanley Batista):** sitemap, robots.txt, título e descrição, URL canônica, texto alternativo, imagens otimizadas, dados estruturados, página 404. Igual à lista "básico de todo site" acima.
- **Carrossel com IA (Lucas Pinheiro):** um conector personalizado (Carrossel IA, "Claude MCP") gera carrosséis de Instagram em 1 minuto. O Canva já está conectado e faz o mesmo papel.
- **Agente de prospecção no LinkedIn (Jessica Miller, ProspectHalo):** conector que acha leads e manda mensagens de abordagem. Cuidado: automação de mensagens no LinkedIn viola as regras da plataforma e pode bloquear a conta; usar só para achar e organizar leads, com mensagens enviadas uma a uma.
- **Cursos grátis de Git e GitHub (Luís Fernando):** "Aprenda Git em 1 hora" e "Como usar o GitHub para iniciantes", no YouTube. Bom para o Erick entender o que acontece no repositório.

## Inspiração de design (reel de Gabriel Fagundes, 30/11/2026)
Antes de desenhar uma página ou tela nova, olhar exemplos reais em vez de inventar do zero (evita a "cara de IA"):
- **Curated** (https://curated.design): sites reais e bem feitos, separados por tipo. Bom para páginas de venda e de apresentação.
- **60fps** (https://60fps.design): animações e telas dos melhores apps de iPhone. Bom para o app Dá Conta (transições, botões, listas).
- **GetLayers** (provável https://www.getlayers.com, a confirmar): sites "de 10 mil" com o prompt que gerou cada um. Bom para pedir a uma IA um site no mesmo estilo.
- Aplicado em 30/11/2026 na apresentação do Dá Conta: cartões em uma coluna no celular, travessões tirados do texto e a faixa "Novo no Dá Conta" com tela real do Segundo cérebro e link da calculadora da reforma.
- Junto com a skill `ui-ux-pro-max` (paletas, pares de fontes e regras de usabilidade) e a regra da cor do botão.

## Problemas do cotidiano e plano de melhorias (30/11/2026)
- Lista de 100 problemas do dia a dia, 10 funcionalidades e as 7 perguntas que o Dá Conta deve responder: `100-problemas-do-cotidiano.md` (oportunidades a investigar, não pesquisa estatística).
- Revisão do app mandada pelo Erick, com o que já foi conferido no código: `revisao-do-app-2026-11-30.md`.
- **Plano executável** com os itens A (ajustes rápidos) e B (funcionalidades), regras de cada execução e registro: `plano-de-melhorias.md`. Uma tarefa agendada executa 2 itens por vez e publica quando tudo passa.

## Reels mandados em 01/12/2026 (vídeos baixados, áudio transcrito e quadros vistos)
- **Google Maps Scraper Kit (@oreidosites, Herbert Souza, reel de 07/11/2026, https://www.instagram.com/reel/DfcRrfYKCsR/):** kit grátis para o Claude (Docker local, "Claude skill") que varre o Google Maps da região e exporta uma planilha de clientes em potencial: nome, endereço, avaliações, Instagram, site (ou falta dele), número de funcionários e LinkedIn. Repositório mostrado na tela: github.com/Mahanalcoach/google-maps-scraper-kit (não foi instalado nem revisado). O autor promete "clientes de graça, sem anúncio". Pontos de atenção: raspar o Google Maps contraria os termos do Google; guardar dados pessoais de contato cai na LGPD (ver seção LGPD acima); e a regra do Erick segue valendo: nada de mensagem em massa no WhatsApp para quem não pediu. Uso possível e seguro: montar uma lista de comércios de Tangará da Serra **sem site** para oferecer o Cardápio na Mão e a Presença Digital, abordando um por um, a mão. Só instalar com autorização do Erick e depois de revisar o código (código de terceiros).
- **Find Skills da Vercel (@matheusgomes, reel de 19/08/2026, https://www.instagram.com/reel/DcPqDXyM5uV/):** skill que procura outras skills. Ela lê o projeto, entende o que ele precisa e acha, na comunidade, skills já validadas e bem avaliadas, e instala. O autor usa em um projeto com 338 alterações feitas com TDD. É a mesma `find-skills` já citada em "Skills mais usadas". Regra mantida: instalar só com autorização do Erick e revisando antes (ver `.claude/skills/TERCEIROS.md`).
- Os dois vídeos são de venda de perfil ("segue o meu perfil"): o valor está nas ferramentas citadas, não nas promessas de ganhar dinheiro.

## Vídeos do TikTok mandados em 01/12/2026 (baixados, áudio transcrito e legenda lida)
Todos são vídeos de captura de comentário ("comenta X que eu mando o link"). O valor está nas ferramentas citadas; os números ("50% de economia", "250% de limite") são do autor e não foram medidos. São repositórios de terceiros: nenhum foi instalado ou revisado. Regra: só instalar com autorização do Erick, revisando antes.
- **Ruflo (@fabianocarvalhojr, 23/05/2026):** repositório que transforma o Claude Code em um time de mais de 60 agentes (agentes "rainha" gerenciam, agentes táticos pesquisam, codam, testam e revisam), com memória compartilhada e roteamento automático de modelo (tarefa simples no modelo barato, complexa no potente). O autor diz que corta tokens em até 50%. Observação: este ambiente já tem plugins do Ruflo instalados (`ruflo-*`); o Erick não pediu para usá-los.
- **RTK (@oribencode, 22/09/2026):** filtra o "ruído" que os comandos (git, leitura e escrita de arquivos) deixam no contexto do Claude Code e entrega só o necessário; instala com um comando de inicialização e o Claude segue normal. Promessa: pelo menos 80% menos tokens. Ideia: ajuda a esticar o limite de uso. Testar só com autorização.
- **Unslop (@amann.dev, 21/11/2026):** skill para Claude Code, Codex e Antigravity, com mais de 17 mil estrelas. Caça o que "entrega a IA" (gradiente roxo, brilho, emoji em rótulo, texto gritando, espaçamento torto), define uma direção pelo produto e corrige a tela em 9 passadas (espaçamento, cor, ícones, texto, tipografia, layout). Aceita o link de um site no ar e redesenha uma cópia. Muito alinhado às regras de "não parecer feito por IA" desta base; pode ser usado para revisar a apresentação e o app do Dá Conta.
- **4 skills para vídeo com Claude (@claudeprintmoney, 09/11/2026):** Bang Motion (motion graphics com texto e transições), Vox Explainer (vídeo explicativo estilo documentário), Huashu Art Motion (pinturas animadas em 30+ estilos) e Claude Drawing Skill (desenho aparecendo traço por traço). Combináveis para fugir do visual genérico. O HyperFrames, já conectado aqui, faz papel parecido.
- **Os 10 repositórios do GitHub que mais cresceram (@fabianocarvalhojr, 28/11/2026):** 10 Line Animation (figuras de tinta animadas); 9 Claude Animated Shorts (curtas animados com cada quadro feito em código); 8 Agent Skill (13 skills para Instagram: escreve reels e hooks, nada é postado sem aprovação); 7 FFmpeg Skill (conserta vídeo tremido, escuro e com silêncio, no computador, sem API); 6 Claude Bug Hunter (83 skills de segurança montadas de 681 relatórios reais); 5 Agent Browser da Vercel (lê a página como texto e marca cada botão, gasta menos token que print de tela); 4 Claude SEO (auditoria de SEO em 10 a 15 minutos, inclusive para ser citado por IA); 3 HyperFrames (vídeo inteiro em código, legenda e render em MP4); 2 T3 Code (Claude Code, Codex e Cursor num app só, aprovação pelo celular); 1 Security Audit Skill da Cloudflare (43 mil estrelas). Mais úteis para o Erick: Claude SEO (sites e calculadoras), FFmpeg Skill e HyperFrames (vídeos de divulgação), Agent Browser (testes).
- **Não consegui ver (01/12/2026):** o vídeo de @vinz.sistemas (TikTok bloqueou o IP do meu ambiente) e o post em fotos de @rtera.techlab (formato de foto sem suporte). Também não consegui o YouTube (bloqueio): youtu.be/7En3_jJIg9k ("Essa Tática Fez Meu Plano Claude Durar MUITO Mais", Dev Aprender, 11/11/2026, só o título) e os outros 4 links. Para esses, o Erick pode colar a transcrição ou mandar o arquivo.

## Ideias de produto do Erick (01/12/2026, por voz)
- O Erick autorizou aplicar o que aprende dos vídeos e deixar guardado aqui na base (ver as seções de reels, TikTok e YouTube acima). Ferramentas de terceiros citadas nos vídeos (Unslop, RTK, Claude SEO etc.) continuam exigindo "pode instalar" dele para cada uma, com revisão do código antes.
- **Entrar com Google ou criar conta própria no site:** item C2 do `plano-de-melhorias.md`. Depende de reativar o Supabase e ligar o provedor Google.
- **Conectar com qualquer banco, para cada Pix e transação aparecer no app:** é o Open Finance (ele disse "OnlyFans"). Item C3 do plano. Precisa de agregador pago, servidor, CNPJ e política de privacidade nova; hoje o app é local-only e grátis. O que já existe: importar extrato OFX ou CSV em Finanças › Importar.

## Feeds de sites famosos (01/12/2026)
- Lista testada de 138 feeds RSS/Atom de sites conhecidos (notícias, finanças, tecnologia, saúde, educação, marketing), para o site do Erick: `feeds-de-sites-famosos.md` (tabela), `.json` (o site lê) e `.opml` (importa em qualquer leitor). Regra de uso: só título, data, fonte e link; baixar por tarefa agendada, não direto no navegador (CORS).

## Feedbacks de apps parecidos (01/12/2026)
- `feedbacks-de-apps-concorrentes.md`: 13 reclamações recorrentes sobre Mobills, Organizze, Spendee, YNAB, Todoist e outros, com fontes, o que o Dá Conta já faz melhor e 5 ideias. Foi uma pesquisa pequena (cerca de 25 páginas), não 100 sites; os limites estão no arquivo.
