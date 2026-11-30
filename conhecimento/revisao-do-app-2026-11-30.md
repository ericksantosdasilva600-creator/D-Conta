# Revisão do app mandada pelo Erick (30/11/2026)

Fonte: texto colado pelo Erick, feito por um assistente de IA a partir de prints do app (tela Hoje com dados de exemplo). **Nem tudo foi conferido no código**: a coluna "Verificado" diz o que a gente já checou. O que for marcado "verificar" precisa ser olhado antes de mexer.

| # | Ponto da revisão | Verificado em 30/11 | O que fazer |
|---|---|---|---|
| 1 | Erro de grafia "ar-condiciondo" em "Vence logo" | Não existe no código do app nem do site; deve vir de uma conta digitada pela pessoa nos dados de exemplo dela | Varrer todos os textos visíveis por erros de grafia (A1) |
| 2 | Dados de exemplo mostram saldo negativo (-R$ 4.231,38) com várias contas vencidas e assustam | O número não está no código; os exemplos vêm de `lib/demo-data.ts` | Deixar o exemplo equilibrado (A2) |
| 3 | A data do topo ("segunda-feira, 30 de novembro") deve seguir o relógio e o fuso | O código usa a data do aparelho; falta teste | Conferir e testar (A3) |
| 4 | Botão "Pagar" não deixa claro o que acontece e não tem desfazer | O aviso (toast) não tem ação "Desfazer" | Mensagem clara + Desfazer (A4) |
| 5 | Campo "gastei 45 no mercado" deveria mostrar o que entendeu antes de salvar | O registro rápido já mostra uma prévia; o "Segundo cérebro" não mostra a classificação antes | Completar a prévia (A5) |
| 6 | Remanejar tarefas atrasadas: deixar escolher o critério (prazo, urgência, tempo) | Hoje começa pela prioridade alta | Escolha do critério (A6) |
| 7 | Barra superior com muitos ícones | No computador são 6 abas + 6 ícones | Agrupar e pôr dicas (A7) |
| 8 | Cartões "Seus pilares" sem atalho para a ação principal | Mostram só contadores | Atalhos (A8) |
| 9 | Backup: exportar e importar arquivo | Existe só "Copiar backup" e "Restaurar backup" por texto | Arquivo JSON e CSV + lembrete (A9) |
| 10 | Links antigos `/nyvo/` devem redirecionar | O GitHub Pages não redireciona depois que o repositório foi renomeado; só dá com um repositório novo chamado `nyvo` com uma página que redireciona | Depende do Erick (A10) |
| 11 | Painéis "Central de Divulgação", "Andamento das estratégias" e "100 estratégias" com descrição curta demais | São páginas do claude.ai, fora do repositório | Só com acesso a elas (A11) |
| 12 | "Salvo neste aparelho" em itálico no rodapé | Não está em itálico no código atual | Verificar nos prints do Erick |

Plano de execução: `plano-de-melhorias.md`.
