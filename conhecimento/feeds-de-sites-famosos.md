# Super lista de feeds de sites famosos (01/12/2026)

Lista de **138 feeds RSS/Atom**, cada um testado em 01/12/2026 (resposta 200 e itens dentro do arquivo). Foram testados 177 endereços; os 39 restantes saíram porque não responderam, pediram login ou o endereço mudou. Os mesmos dados estão em `feeds-de-sites-famosos.json` (para o site ler) e `feeds-de-sites-famosos.opml` (para importar em qualquer leitor de feeds).

## Como usar no site, sem problema
- Mostre só **título, data, nome do site e link** que leva à matéria. Copiar o texto inteiro é violação de direito autoral.
- O navegador não consegue ler a maioria desses feeds direto (bloqueio CORS). O jeito certo no GitHub Pages: uma tarefa agendada (GitHub Action) baixa os feeds a cada poucas horas, grava um `noticias.json` pequeno em `site-static/` e a página só lê esse arquivo.
- Escolha poucas fontes por tema (5 a 10) e deixe a página rápida. Cite sempre a fonte.
- Anúncios só nas páginas públicas e só depois de sair do GitHub Pages (regra do projeto).
- Dá Conta: as categorias que mais combinam são Finanças e economia, Educação e estudos, Saúde e hábitos e Marketing e negócios.


## Educação e estudos

| Site | Feed | Itens no teste |
|---|---|---|
| Coursera Blog | https://blog.coursera.org/feed/ | 10 |
| Descomplica Blog | https://descomplica.com.br/blog/feed/ | 50 |
| Estratégia Concursos | https://www.estrategiaconcursos.com.br/blog/feed/ | 10 |
| Guia do Estudante | https://guiadoestudante.abril.com.br/feed/ | 10 |
| Khan Academy Blog | https://blog.khanacademy.org/feed/ | 10 |
| MIT News | https://news.mit.edu/rss/feed | 50 |
| TED Blog | https://blog.ted.com/feed/ | 20 |
| Todos pela Educação | https://todospelaeducacao.org.br/feed/ | 10 |

## Finanças e economia

| Site | Feed | Itens no teste |
|---|---|---|
| Banco Central (notícias) | https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias | 10 |
| Bloomberg | https://feeds.bloomberg.com/markets/news.rss | 20 |
| Bloomberg Línea | https://www.bloomberglinea.com.br/arc/outboundfeeds/rss/?outputType=xml | 100 |
| Brazil Journal | https://braziljournal.com/feed/ | 15 |
| Forbes Brasil | https://forbes.com.br/feed/ | 50 |
| Gov.br (notícias) | https://www.gov.br/pt-br/noticias/RSS | 27 |
| InfoMoney | https://www.infomoney.com.br/feed/ | 10 |
| Investing.com Brasil | https://br.investing.com/rss/news.rss | 10 |
| Mercado & Consumo | https://mercadoeconsumo.com.br/feed/ | 10 |
| Money Times | https://www.moneytimes.com.br/feed/ | 10 |
| Nerdwallet | https://www.nerdwallet.com/blog/feed/ | 10 |
| Receita Federal | https://www.gov.br/receitafederal/pt-br/assuntos/noticias/RSS | 10 |
| Seu Dinheiro | https://www.seudinheiro.com/feed/ | 10 |
| Suno Notícias | https://www.suno.com.br/noticias/feed/ | 10 |
| The Economist (finanças) | https://www.economist.com/finance-and-economics/rss.xml | 300 |

## Marketing e negócios

| Site | Feed | Itens no teste |
|---|---|---|
| Ahrefs Blog | https://ahrefs.com/blog/feed/ | 10 |
| Backlinko | https://backlinko.com/feed | 6 |
| Buffer Blog | https://buffer.com/resources/rss/ | 15 |
| Entrepreneur | https://www.entrepreneur.com/latest.rss | 10 |
| Fast Company | https://www.fastcompany.com/latest/rss | 19 |
| HubSpot Blog | https://blog.hubspot.com/marketing/rss.xml | 50 |
| Mari Smith | https://www.marismith.com/feed/ | 10 |
| Moz Blog | https://moz.com/posts/rss/blog | 10 |
| Resultados Digitais | https://rockcontent.com/br/blog/feed/ | 10 |
| Seth Godin | https://seths.blog/feed/ | 10 |
| Sprout Social | https://sproutsocial.com/insights/feed/ | 10 |

## Mundo e ciência

| Site | Feed | Itens no teste |
|---|---|---|
| Al Jazeera | https://www.aljazeera.com/xml/rss/all.xml | 25 |
| BBC News (mundo) | https://feeds.bbci.co.uk/news/world/rss.xml | 29 |
| Ciência Hoje | https://cienciahoje.org.br/feed/ | 10 |
| DW (inglês) | https://rss.dw.com/rdf/rss-en-all | 145 |
| NASA | https://www.nasa.gov/feed/ | 10 |
| NPR | https://feeds.npr.org/1001/rss.xml | 10 |
| Nature (notícias) | https://www.nature.com/nature.rss | 75 |
| Reuters (via Google News) | https://news.google.com/rss/search?q=when:1d+source:Reuters&hl=pt-BR&gl=BR&ceid=BR:pt-419 | 13 |
| Science Daily | https://www.sciencedaily.com/rss/all.xml | 60 |
| Scientific American | https://www.scientificamerican.com/platform/syndication/rss/ | 50 |
| Space.com | https://www.space.com/feeds/all | 50 |
| Superinteressante | https://super.abril.com.br/feed/ | 51 |

## Notícias do Brasil

| Site | Feed | Itens no teste |
|---|---|---|
| Agência Brasil | https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml | 10 |
| Agência Brasil Cultura | https://agenciabrasil.ebc.com.br/rss/cultura/feed.xml | 10 |
| Agência Brasil Economia | https://agenciabrasil.ebc.com.br/rss/economia/feed.xml | 10 |
| Agência Brasil Educação | https://agenciabrasil.ebc.com.br/rss/educacao/feed.xml | 10 |
| Agência Brasil Geral | https://agenciabrasil.ebc.com.br/rss/geral/feed.xml | 10 |
| Agência Brasil Internacional | https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml | 10 |
| Agência Brasil Justiça | https://agenciabrasil.ebc.com.br/rss/justica/feed.xml | 10 |
| Agência Brasil Saúde | https://agenciabrasil.ebc.com.br/rss/saude/feed.xml | 10 |
| Agência Câmara | https://www.camara.leg.br/noticias/rss/ultimas-noticias | 20 |
| Agência FAPESP | https://agencia.fapesp.br/rss/ | 7 |
| Agência Senado | https://www12.senado.leg.br/noticias/rss | 15 |
| BBC News Brasil | https://feeds.bbci.co.uk/portuguese/rss.xml | 31 |
| CNN Brasil | https://www.cnnbrasil.com.br/feed/ | 60 |
| Carta Capital | https://www.cartacapital.com.br/feed/ | 20 |
| DW Brasil | https://rss.dw.com/xml/rss-br-all | 60 |
| Estadão | https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/economia/?outputType=xml | 20 |
| Exame | https://exame.com/feed/ | 25 |
| Folha Cotidiano | https://feeds.folha.uol.com.br/cotidiano/rss091.xml | 100 |
| Folha Educação | https://feeds.folha.uol.com.br/educacao/rss091.xml | 100 |
| Folha Mercado | https://feeds.folha.uol.com.br/mercado/rss091.xml | 100 |
| Folha Mundo | https://feeds.folha.uol.com.br/mundo/rss091.xml | 100 |
| Folha Tec | https://feeds.folha.uol.com.br/tec/rss091.xml | 100 |
| Folha de S.Paulo | https://feeds.folha.uol.com.br/emcimadahora/rss091.xml | 100 |
| G1 (Globo) | https://g1.globo.com/rss/g1/ | 100 |
| G1 Concursos e Emprego | https://g1.globo.com/rss/g1/concursos-e-emprego/ | 100 |
| G1 Economia | https://g1.globo.com/rss/g1/economia/ | 100 |
| G1 Educação | https://g1.globo.com/rss/g1/educacao/ | 100 |
| G1 Mato Grosso | https://g1.globo.com/rss/g1/mato-grosso/ | 100 |
| G1 Mundo | https://g1.globo.com/rss/g1/mundo/ | 100 |
| G1 Política | https://g1.globo.com/rss/g1/politica/ | 100 |
| G1 Saúde | https://g1.globo.com/rss/g1/ciencia-e-saude/ | 100 |
| G1 Tecnologia | https://g1.globo.com/rss/g1/tecnologia/ | 100 |
| Jornal da USP | https://jornal.usp.br/feed/ | 20 |
| Jovem Pan | https://jovempan.com.br/feed | 10 |
| Metrópoles | https://www.metropoles.com/feed | 20 |
| Nexo Jornal | https://www.nexojornal.com.br/rss.xml | 20 |
| Pesquisa FAPESP | https://revistapesquisa.fapesp.br/feed/ | 30 |
| Poder360 | https://www.poder360.com.br/feed/ | 10 |
| R7 | https://www.r7.com/arc/outboundfeeds/rss/ | 100 |
| The Conversation Brasil | https://theconversation.com/br/articles.atom | 50 |
| Veja | https://veja.abril.com.br/feed/ | 20 |

## Saúde e hábitos

| Site | Feed | Itens no teste |
|---|---|---|
| Drauzio Varella | https://drauziovarella.uol.com.br/feed/ | 30 |
| Healthline | https://www.healthline.com/rss/health-news | 50 |
| James Clear | https://jamesclear.com/feed | 10 |
| Ministério da Saúde | https://www.gov.br/saude/pt-br/assuntos/noticias/RSS | 15 |
| Mundo Boa Forma | https://mundoboaforma.com.br/feed/ | 10 |
| Tua Saúde | https://www.tuasaude.com/feed/ | 20 |
| Veja Saúde | https://saude.abril.com.br/feed/ | 49 |
| WHO (OMS) notícias | https://www.who.int/rss-feeds/news-english.xml | 83 |
| Zen Habits | https://zenhabits.net/feed/ | 20 |

## Tecnologia

| Site | Feed | Itens no teste |
|---|---|---|
| 9to5Google | https://9to5google.com/feed/ | 100 |
| 9to5Mac | https://9to5mac.com/feed/ | 100 |
| Adrenaline | https://adrenaline.com.br/feed/ | 40 |
| Android Authority | https://www.androidauthority.com/feed/ | 80 |
| Ars Technica | https://feeds.arstechnica.com/arstechnica/index | 20 |
| CSS-Tricks | https://css-tricks.com/feed/ | 15 |
| Canaltech | https://canaltech.com.br/rss/ | 50 |
| Cloudflare Blog | https://blog.cloudflare.com/rss/ | 20 |
| Convergência Digital | https://www.convergenciadigital.com.br/rss/ | 10 |
| DEV Community | https://dev.to/feed | 12 |
| Engadget | https://www.engadget.com/rss.xml | 20 |
| Expo Blog | https://expo.dev/changelog/rss.xml | 50 |
| GitHub Blog | https://github.blog/feed/ | 10 |
| Google Blog | https://blog.google/rss/ | 20 |
| Hardware.com.br | https://www.hardware.com.br/rss/ | 50 |
| Lifehacker | https://lifehacker.com/feed/rss | 100 |
| MIT Technology Review | https://www.technologyreview.com/feed/ | 10 |
| MacRumors | https://feeds.macrumors.com/MacRumors-All | 20 |
| Mashable | https://mashable.com/feeds/rss/all | 100 |
| Meio & Mensagem | https://www.meioemensagem.com.br/feed | 30 |
| Meio Bit | https://meiobit.com/feed/ | 10 |
| Mobile Time | https://www.mobiletime.com.br/feed/ | 20 |
| Mozilla Hacks | https://hacks.mozilla.org/feed/ | 20 |
| Neofeed | https://neofeed.com.br/feed/ | 10 |
| Node.js Blog | https://nodejs.org/en/feed/blog.xml | 1078 |
| Olhar Digital | https://olhardigital.com.br/feed/ | 10 |
| OpenAI | https://openai.com/news/rss.xml | 1433 |
| Product Hunt | https://www.producthunt.com/feed | 50 |
| React Native Blog | https://reactnative.dev/blog/rss.xml | 20 |
| Showmetech | https://www.showmetech.com.br/feed/ | 50 |
| Smashing Magazine | https://www.smashingmagazine.com/feed/ | 40 |
| Stack Overflow Blog | https://stackoverflow.blog/feed/ | 40 |
| Startups.com.br | https://startups.com.br/feed/ | 10 |
| Supabase Blog | https://supabase.com/rss.xml | 449 |
| TecMundo | https://rss.tecmundo.com.br/feed | 48 |
| TechCrunch | https://techcrunch.com/feed/ | 20 |
| Tecnoblog | https://tecnoblog.net/feed/ | 50 |
| Tecnologia (The Verge) | https://www.theverge.com/rss/index.xml | 10 |
| Vercel Blog | https://vercel.com/atom | 100 |
| Wired | https://www.wired.com/feed/rss | 50 |
| freeCodeCamp | https://www.freecodecamp.org/news/rss/ | 10 |
| web.dev | https://web.dev/feed.xml | 10 |
