/**
 * Dividir a conta (mesma regra da calculadora do site): a taxa de serviço vale para tudo e os itens à parte
 * (bebidas, por exemplo) só para quem consumiu. A conta é feita em centavos e a soma fecha exata.
 */
export type SplitGroup = { extra: boolean; valor: number; qtd: number };
export type SplitResult = { conta: number; taxa: number; total: number; pessoas: number; quemExtra: number; media: number; grupos: SplitGroup[]; soma: number };

const cents = (v: number) => Math.round(Number((v * 100).toFixed(6))) / 100;

export function splitBill(o: { total: number; taxa: number; pessoas: number; extra?: number; quemExtra?: number }): SplitResult {
  const pessoas = Math.min(1000, Math.max(1, Math.floor(o.pessoas || 1)));
  const taxa = Math.max(0, o.taxa || 0) / 100;
  const total = Math.max(0, o.total || 0);
  const extra = Math.min(total, Math.max(0, o.extra || 0));
  const quem = extra > 0 ? Math.min(pessoas, Math.max(1, Math.floor(o.quemExtra || pessoas))) : 0;
  // Conta em centavos inteiros (taxa em centésimos de %), para o meio centavo arredondar sempre para cima.
  const pct = Math.round(taxa * 10000);
  const comTaxa = (v: number) => Math.round(Math.round(v * 100) * (10000 + pct) / 10000);
  const totalCent = comTaxa(total);
  const extraCent = comTaxa(extra);
  const ideal: number[] = [];
  const pagos: number[] = [];
  let falta = totalCent;
  for (let i = 0; i < pessoas; i++) {
    ideal.push((totalCent - extraCent) / pessoas + (i < quem ? extraCent / quem : 0));
    pagos.push(Math.floor(ideal[i] + 1e-9));
    falta -= pagos[i];
  }
  const ordem = ideal.map((_, k) => k).sort((x, y) => (ideal[y] - pagos[y]) - (ideal[x] - pagos[x]) || x - y);
  for (let k = 0; k < falta; k++) pagos[ordem[k % pessoas]]++;
  const grupos: SplitGroup[] = [];
  let soma = 0;
  for (let j = 0; j < pessoas; j++) {
    const consumiu = j < quem;
    const c = pagos[j];
    soma += c;
    const g = grupos.find((x) => x.extra === consumiu && x.valor === c / 100);
    if (g) g.qtd++; else grupos.push({ extra: consumiu, valor: c / 100, qtd: 1 });
  }
  return { conta: total, taxa: cents((totalCent - Math.round(total * 100)) / 100), total: totalCent / 100, pessoas, quemExtra: quem, media: cents(totalCent / pessoas / 100), grupos, soma: soma / 100 };
}
