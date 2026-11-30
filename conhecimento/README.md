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

## Plano fixo (desde 30/11/2026)
Página fixada: https://claude.ai/artifact/DzUuTDADcBD8PsmjM1jEJA (passos com caixinha, salvos na nuvem).
1. **Tirar o nome do Erick do endereço do site.** Recomendado: domínio próprio `daconta.app.br` (livre em 30/11; `appdaconta.com.br` e `daconta.net.br` também; `daconta.com.br` tem dono). Ele compra no registro.br; o Claude configura o GitHub Pages (CNAME e DNS), troca canonical, sitemap, links, a checagem de `host` em `site-static/conta.js`, as URLs do `.github/workflows/site-no-ar.yml` e `NYVO_BASE_URL`, e cadastra no Search Console. Alternativa grátis: organização "daconta" no GitHub (daconta.github.io/D-Conta).
2. **App na Play Store.** Antes do primeiro envio, o Erick decide se mantém o pacote `com.ericksantos.nyvo` (tem o nome dele e não muda depois de publicado) ou troca (por exemplo `app.daconta`; exige liberar o hook que bloqueia troca de pacote, e quem tem o APK de teste perde os dados locais). Ele cria a conta no Google Play Console (US$ 25) e separa 12 testadores (teste fechado de 14 dias exigido para conta pessoal nova). O Claude gera o AAB pelo EAS (perfil `production`), prepara a página da loja, a segurança dos dados e a classificação etária, e envia.
