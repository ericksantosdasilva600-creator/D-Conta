// Cálculos das calculadoras do Dá Conta. Tudo roda no navegador; nada é enviado.
// Tabelas de 2026: Portaria Interministerial MPS/MF nº 13/2026 (INSS) e Leis 15.191/2025 e 15.270/2025 (IRRF).
// Ano das tabelas abaixo. Trocou de ano? Siga ATUALIZAR-TABELAS.md (raiz do repositório) e rode `pnpm tabelas`.
(function (root) {
  var ANO_TABELAS = 2026;
  var INSS =[[1621.00, 0.075], [2902.84, 0.09], [4354.27, 0.12], [8475.55, 0.14]];
  var IR = [[2428.80, 0, 0], [2826.65, 0.075, 182.16], [3751.05, 0.15, 394.16], [4664.68, 0.225, 675.49], [Infinity, 0.275, 908.73]];
  var DEPENDENTE = 189.59, SIMPLIFICADO = 607.20;
  function cents(v) { return Math.round(Number((v * 100).toFixed(6))) / 100; }
  function inss(bruto) {
    var total = 0, anterior = 0;
    for (var i = 0; i < INSS.length; i++) {
      var teto = INSS[i][0];
      if (bruto <= anterior) break;
      total += (Math.min(bruto, teto) - anterior) * INSS[i][1];
      anterior = teto;
    }
    return cents(total);
  }
  function tabelaIR(base) {
    if (base <= 0) return 0;
    for (var i = 0; i < IR.length; i++) if (base <= IR[i][0]) return Math.max(0, base * IR[i][1] - IR[i][2]);
    return 0;
  }
  // Redução da Lei 15.270/2025: zera o imposto até R$ 5.000 e cai até sumir em R$ 7.350.
  function comReducao(imposto, rendimento) {
    if (rendimento <= 5000) return 0;
    if (rendimento > 7350) return cents(imposto);
    return cents(Math.max(0, imposto - Math.max(0, 978.62 - 0.133145 * rendimento)));
  }
  function salarioLiquido(bruto, dependentes, outros) {
    var i = inss(bruto), legal = bruto - i - (dependentes || 0) * DEPENDENTE;
    var imposto = Math.min(tabelaIR(legal), tabelaIR(bruto - SIMPLIFICADO));
    var irrf = comReducao(imposto, bruto);
    return { bruto: cents(bruto), inss: i, irrf: irrf, outros: cents(outros || 0), liquido: cents(bruto - i - irrf - (outros || 0)) };
  }
  function decimoTerceiro(salario, meses, media, dependentes) {
    var bruto = cents((salario + (media || 0)) * meses / 12);
    var i = inss(bruto), base = bruto - i - (dependentes || 0) * DEPENDENTE;
    // Como no salário e nas férias, vale o menor imposto entre as deduções legais e o desconto simplificado.
    var irrf = comReducao(Math.min(tabelaIR(base), tabelaIR(bruto - SIMPLIFICADO)), bruto);
    var primeira = cents(bruto / 2);
    return { bruto: bruto, inss: i, irrf: irrf, primeira: primeira, segunda: cents(bruto - primeira - i - irrf), liquido: cents(bruto - i - irrf) };
  }
  // CLT, arts. 130, 142 e 143. Férias e terço pagam INSS e IR (em separado do salário do mês); o abono é isento,
  // mas o terço sobre ele entra no IR (Solução de Consulta Cosit nº 209/2021).
  function diasFerias(faltas) {
    var f = faltas || 0;
    return f <= 5 ? 30 : f <= 14 ? 24 : f <= 23 ? 18 : f <= 32 ? 12 : 0;
  }
  function ferias(salario, media, faltas, vender, dependentes) {
    var direito = diasFerias(faltas), vendidos = vender ? Math.floor(direito / 3) : 0, gozo = direito - vendidos;
    var dia = (salario + (media || 0)) / 30;
    var valor = dia * gozo, terco = valor / 3, abono = dia * vendidos, tercoAbono = abono / 3;
    var i = inss(cents(valor + terco)), tributavel = valor + terco + tercoAbono;
    var legal = tributavel - i - (dependentes || 0) * DEPENDENTE;
    var irrf = comReducao(Math.min(tabelaIR(legal), tabelaIR(tributavel - SIMPLIFICADO)), tributavel);
    var bruto = cents(valor + terco + abono + tercoAbono);
    return { direito: direito, gozo: gozo, vendidos: vendidos, ferias: cents(valor), terco: cents(terco), abono: cents(abono + tercoAbono), bruto: bruto, inss: i, irrf: irrf, liquido: cents(bruto - i - irrf) };
  }
  // Rescisão (CLT, arts. 146, 477, 484-A e 487; Lei 4.090/1962; Lei 12.506/2011; Súmulas 171 e 261 do TST).
  // Datas em "AAAA-MM-DD". Aviso indenizado, férias indenizadas com o terço e multa do FGTS não têm INSS nem IR
  // (Nota PGFN 485/2016; Receita Federal). O 13º paga INSS e IR em separado; o saldo de salário, como um salário.
  var DIA = 86400000;
  function dataUTC(s) { var p = String(s || "").split("-"); var t = Date.UTC(+p[0], +p[1] - 1, +p[2]); return isNaN(t) ? null : t; }
  function maisMeses(t, n) {
    var d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth() + n, dia = d.getUTCDate();
    var ultimo = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return Date.UTC(y, m, Math.min(dia, ultimo));
  }
  function anosCompletos(adm, fim) { var k = 0; while (maisMeses(adm, 12 * (k + 1)) <= fim + DIA) k++; return k; }
  // Avos do 13º. Com `saida` (aviso indenizado que atravessa o fim do ano), soma os avos do ano da saída
  // até dezembro e os do ano seguinte até a data projetada (Lei 4.090/1962; CLT, art. 487, §1º).
  function avosDecimo(adm, fim, saida) {
    var anoIni = new Date(saida == null ? fim : saida).getUTCFullYear(), anoFim = new Date(fim).getUTCFullYear(), avos = 0;
    for (var ano = anoIni; ano <= anoFim; ano++) {
      for (var m = 0; m < 12; m++) {
        var ini = Math.max(Date.UTC(ano, m, 1), adm), fimMes = Math.min(Date.UTC(ano, m + 1, 0), fim);
        if (fimMes >= ini && (fimMes - ini) / DIA + 1 >= 15) avos++;
      }
    }
    return avos;
  }
  function avosFerias(adm, fim) {
    var ini = maisMeses(adm, 12 * anosCompletos(adm, fim)), m = 0;
    while (maisMeses(ini, m + 1) <= fim + DIA) m++;
    if ((fim + DIA - maisMeses(ini, m)) / DIA > 14) m++;
    return Math.min(12, m);
  }
  function rescisao(p) {
    var adm = dataUTC(p.admissao), saida = dataUTC(p.saida), sal = p.salario || 0, tipo = p.tipo || "sem";
    if (adm === null || saida === null || saida < adm) return null;
    var dia = sal / 30, d = new Date(saida);
    var ultimoDoMes = d.getUTCDate() === new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    var inicioMes = Math.max(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), adm);
    var diasSaldo = ultimoDoMes && inicioMes === Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) ? 30 : Math.min(30, (saida - inicioMes) / DIA + 1);
    var anos = anosCompletos(adm, saida), diasAviso = 0, aviso = 0, projetado = saida;
    if ((tipo === "sem" || tipo === "acordo") && p.avisoIndenizado) {
      // No acordo, o aviso indenizado sai pela metade; aqui o tempo projetado também é a metade.
      var cheio = 30 + 3 * Math.min(20, anos), metade = tipo === "acordo";
      diasAviso = metade ? Math.floor(cheio / 2) : cheio;
      aviso = dia * (metade ? cheio / 2 : cheio);
      projetado = saida + diasAviso * DIA;
    }
    var justa = tipo === "justa";
    var avos13 = justa ? 0 : avosDecimo(adm, projetado, saida), avosF = justa ? 0 : avosFerias(adm, projetado);
    // Se o aviso projetado completa um novo período aquisitivo, ele entra como férias indenizadas inteiras.
    var periodosExtra = justa ? 0 : anosCompletos(adm, projetado) - anos;
    var decimo = sal * avos13 / 12, vencidas = sal * (p.vencidas || 0) * 4 / 3, proporcionais = sal * (avosF / 12 + periodosExtra) * 4 / 3;
    var saldo = dia * diasSaldo;
    var mult = tipo === "sem" ? 0.4 : tipo === "acordo" ? 0.2 : 0;
    var multa = mult && p.fgts > 0 ? (p.fgts + 0.08 * (saldo + aviso + decimo)) * mult : 0;
    var liq = salarioLiquido(cents(saldo), p.dependentes);
    var d13 = decimoTerceiro(sal, avos13, 0, p.dependentes);
    var adiantamento = Math.min(cents(p.adiantamento || 0), d13.bruto);
    var bruto = cents(saldo + aviso + decimo + vencidas + proporcionais + multa);
    var inssT = cents(liq.inss + d13.inss), irT = cents(liq.irrf + d13.irrf);
    return {
      anos: anos, diasSaldo: diasSaldo, saldo: cents(saldo), diasAviso: diasAviso, aviso: cents(aviso), avos13: avos13, decimo: cents(decimo),
      vencidas: cents(vencidas), avosFerias: avosF, proporcionais: cents(proporcionais), multa: cents(multa), percMulta: mult * 100,
      bruto: bruto, inss: inssT, irrf: irT, adiantamento: adiantamento, liquido: cents(bruto - inssT - irT - adiantamento)
    };
  }
  function reserva(gasto, meses, guardado, aporte) {
    var meta = cents(gasto * meses), falta = Math.max(0, cents(meta - (guardado || 0)));
    return { meta: meta, falta: falta, mesesAteMeta: falta === 0 ? 0 : aporte > 0 ? Math.ceil(falta / aporte) : null };
  }
  // Quanto falta para a meta: progresso, quanto guardar por mês até um mês escolhido e/ou em quantos meses chega
  // guardando um valor fixo. Depósito no fim de cada mês; rendimento opcional ao mês, sem imposto nem taxas.
  // Com rendimento i: saldo = G(1 + i)^n + P[(1 + i)^n − 1] / i, então P = (meta − G(1 + i)^n) × i / ((1 + i)^n − 1).
  function metaFalta(o) {
    var meta = o.meta > 0 ? Math.min(1e12, o.meta) : 0;
    if (!meta) return null;
    var g = Math.max(0, o.guardado || 0), i = Math.max(0, Math.min(10, o.taxa || 0)) / 100, a = Math.max(0, o.aporte || 0);
    var falta = Math.max(0, cents(meta - g)), r = { meta: cents(meta), guardado: cents(g), falta: falta, progresso: Math.min(100, Math.floor(g / meta * 100)), meses: null, porMes: null, mesesAteMeta: null };
    if (falta === 0) { r.mesesAteMeta = 0; return r; }
    var n = o.meses == null ? null : Math.round(o.meses);
    if (n !== null && n > 0 && n <= 1200) {
      var f = Math.pow(1 + i, n), resto = meta - g * f, p = resto <= 0 ? 0 : i === 0 ? resto / n : resto * i / (f - 1);
      p = Math.ceil(Number((p * 100).toFixed(6))) / 100;
      r.meses = n; r.porMes = p; r.porSemana = cents(p * 12 / 52); r.depositado = cents(p * n);
      r.rendimento = Math.max(0, cents(meta - g - p * n));
    } else if (n !== null) r.meses = n;
    if (a > 0) {
      var saldo = g, m = 0;
      while (saldo < meta - 0.005 && m < 1200) { saldo = saldo * (1 + i) + a; m++; }
      r.mesesAteMeta = saldo >= meta - 0.005 ? m : -1;
    }
    return r;
  }
  function horasExtras(salario, jornada, horas, adicional) {
    var hora = salario / (jornada || 220), extra = hora * (1 + (adicional === undefined ? 50 : adicional) / 100);
    return { hora: cents(hora), extra: cents(extra), total: cents(extra * horas) };
  }
  function orcamento(renda) {
    return { essenciais: cents(renda * 0.5), desejos: cents(renda * 0.3), futuro: cents(renda * 0.2) };
  }
  // Taxa mensal embutida na compra: resolve à vista = parcela × (1 − (1 + i)^−n) / i.
  function parcelamento(vista, parcela, n) {
    var total = cents(parcela * n), juros = cents(total - vista);
    if (total <= vista) return { total: total, juros: juros, taxa: 0 };
    var baixo = 0, alto = 10;
    for (var k = 0; k < 200; k++) {
      var i = (baixo + alto) / 2, presente = parcela * (1 - Math.pow(1 + i, -n)) / i;
      if (presente > vista) baixo = i; else alto = i;
    }
    return { total: total, juros: juros, taxa: Math.round(((baixo + alto) / 2) * 10000) / 100 };
  }
  // Juros compostos com aporte no fim de cada mês: M = C(1 + i)^n + A[(1 + i)^n − 1] / i.
  // Taxa anual vira mensal equivalente: (1 + a)^(1/12) − 1. Não considera Imposto de Renda nem taxas.
  function jurosCompostos(inicial, aporte, taxa, anual, meses) {
    var c = inicial || 0, a = aporte || 0, n = Math.max(0, Math.round(meses || 0));
    var i = anual ? Math.pow(1 + (taxa || 0) / 100, 1 / 12) - 1 : (taxa || 0) / 100;
    var anos = [], saldo = c;
    for (var m = 1; m <= n; m++) {
      saldo = saldo * (1 + i) + a;
      if (m % 12 === 0 || m === n) anos.push({ mes: m, investido: cents(c + a * m), total: cents(saldo) });
    }
    var final = n === 0 ? c : i === 0 ? c + a * n : c * Math.pow(1 + i, n) + a * (Math.pow(1 + i, n) - 1) / i;
    var investido = cents(c + a * n), total = cents(final);
    return { taxaMensal: Math.round(i * 1e6) / 1e4, investido: investido, juros: cents(total - investido), total: total, anos: anos };
  }
  // Reforma tributária: CBS e IBS são cobrados "por fora", sobre o preço sem o imposto.
  // reducao: 0, 30, 60 ou 100 (alíquota zero). incluso: o valor informado já tem o imposto dentro.
  function reforma(valor, incluso, cbsPct, ibsPct, reducao) {
    var f = 1 - (reducao || 0) / 100, cbsEf = (cbsPct || 0) / 100 * f, ibsEf = (ibsPct || 0) / 100 * f, t = cbsEf + ibsEf;
    var sem = incluso ? valor / (1 + t) : valor;
    var cbs = cents(sem * cbsEf), ibs = cents(sem * ibsEf), semC = cents(sem);
    var com = cents(semC + cbs + ibs), imposto = cents(cbs + ibs);
    return { semImposto: semC, cbs: cbs, ibs: ibs, imposto: imposto, comImposto: com, aliquotaEfetiva: Math.round(t * 10000) / 100, parteDoPreco: com ? Math.round(imposto / com * 10000) / 100 : 0 };
  }
  // Quanto rende: poupança, CDB e LCI/LCA no mesmo prazo, com aporte no fim de cada mês.
  // Poupança (Lei 8.177, art. 12, com a Lei 12.703): 0,5% ao mês + TR se a meta Selic passar de 8,5% ao ano;
  // senão, 70% da Selic ao ano em base mensal + TR. Poupança e LCI/LCA são isentas de IR para pessoa física.
  // CDB: IR regressivo da Receita (até 180 dias 22,5%; até 360, 20%; até 720, 17,5%; acima, 15%), cobrado só sobre o
  // rendimento de cada depósito pelo tempo que ele ficou aplicado. CDI estimado como Selic − 0,10 ponto. Sem IOF (prazo ≥ 1 mês).
  function aliquotaIR(dias) { return dias <= 180 ? 0.225 : dias <= 360 ? 0.2 : dias <= 720 ? 0.175 : 0.15; }
  function quantoRende(o) {
    var c = o.inicial || 0, a = o.aporte || 0, n = Math.max(1, Math.round(o.meses || 0));
    var selic = (o.selic || 0) / 100, tr = (o.tr || 0) / 100, cdi = Math.max(0, selic - 0.001);
    var mensal = function (anual) { return Math.pow(1 + anual, 1 / 12) - 1; };
    var juroPoup = selic > 0.085 ? 0.005 : mensal(0.7 * selic);
    var taxas = { poupanca: (1 + juroPoup) * (1 + tr) - 1, cdb: mensal(cdi * (o.pctCdb === undefined ? 100 : o.pctCdb) / 100), lci: mensal(cdi * (o.pctLci === undefined ? 90 : o.pctLci) / 100) };
    var investido = cents(c + a * n), saida = {};
    Object.keys(taxas).forEach(function (k) {
      var i = taxas[k], bruto = 0, ir = 0;
      // depósito inicial no mês 0 e um aporte no fim de cada mês 1..n
      for (var m = 0; m <= n; m++) {
        var v = m === 0 ? c : a;
        if (!v) continue;
        var meses = n - m, final = v * Math.pow(1 + i, meses);
        bruto += final;
        if (k === "cdb") ir += (final - v) * aliquotaIR(Math.round(meses * 365 / 12));
      }
      bruto = cents(bruto); ir = cents(ir);
      saida[k] = { taxaMensal: Math.round(i * 1e6) / 1e4, bruto: bruto, ir: ir, liquido: cents(bruto - ir), ganho: cents(bruto - ir - investido) };
    });
    saida.investido = investido; saida.cdi = Math.round(cdi * 1e4) / 100; saida.aliquotaInicial = aliquotaIR(Math.round(n * 365 / 12)) * 100;
    return saida;
  }
  // Plano para quitar dívidas: compara avalanche (maiores juros primeiro) e bola de neve (menor saldo primeiro).
  // Todo mês: juros entram no saldo, cada dívida recebe o mínimo e o que sobra do orçamento (soma dos mínimos + extra)
  // vai para a dívida da vez. Quando uma dívida acaba, o mínimo dela passa a ajudar as outras. Matemática pura, sem regra legal.
  function quitarDividas(o) {
    var lista = (o.dividas || []).filter(function (d) { return d && d.saldo > 0; }).map(function (d, i) {
      return { nome: d.nome || "Dívida " + (i + 1), saldo: d.saldo, inicial: d.saldo, taxa: (d.juros || 0) / 100, minimo: Math.max(0, d.minimo || 0), fim: 0 };
    });
    if (!lista.length) return null;
    var ordem = lista.slice().sort(o.metodo === "bola" ?
      function (a, b) { return a.inicial - b.inicial || b.taxa - a.taxa; } :
      function (a, b) { return b.taxa - a.taxa || a.inicial - b.inicial; });
    var orcamento = lista.reduce(function (s, d) { return s + d.minimo; }, 0) + Math.max(0, o.extra || 0);
    var juros = 0, pago = 0, mes = 0, LIMITE = 600;
    while (lista.some(function (d) { return d.saldo > 0.005; })) {
      if (++mes > LIMITE) return { impossivel: true, orcamento: cents(orcamento) };
      var antes = juros;
      lista.forEach(function (d) { if (d.saldo > 0.005) { var j = d.saldo * d.taxa; juros += j; d.saldo += j; } });
      var resta = orcamento;
      lista.forEach(function (d) { if (d.saldo > 0.005) { var p = Math.min(d.minimo, d.saldo, resta); d.saldo -= p; resta -= p; } });
      for (var k = 0; k < ordem.length && resta > 0.005; k++) {
        var d = ordem[k];
        if (d.saldo <= 0.005) continue;
        var p = Math.min(d.saldo, resta); d.saldo -= p; resta -= p;
      }
      pago += orcamento - resta;
      lista.forEach(function (d) { if (!d.fim && d.saldo <= 0.005) { d.saldo = 0; d.fim = mes; } });
      // se a dívida total não cai no primeiro mês, o orçamento não cobre nem os juros
      if (mes === 1 && orcamento <= juros - antes + 0.005) return { impossivel: true, orcamento: cents(orcamento) };
    }
    return { impossivel: false, meses: mes, juros: cents(juros), pago: cents(pago), orcamento: cents(orcamento),
      ordem: ordem.map(function (d) { return { nome: d.nome, mes: d.fim }; }) };
  }
  // Rotativo do cartão (Res. CMN 4.549/2017, com a Res. CMN 5.112/2023, e Lei 14.690/2023, art. 28): o saldo não pago
  // fica no rotativo só até a fatura seguinte; depois pode virar parcelamento. Juros e encargos somados não podem
  // passar do valor original da dívida. Parcelas pela Tabela Price. Não considera IOF, multa nem novas compras.
  function rotativo(o) {
    var saldo = cents(Math.max(0, (o.fatura || 0) - (o.pago || 0)));
    var tr = Math.max(0, o.taxaRotativo || 0) / 100, tp = Math.max(0, o.taxaParcelado || 0) / 100;
    var n = Math.max(1, Math.round(o.parcelas || 1));
    var jurosRot = cents(Math.min(saldo * tr, saldo));
    var proxima = cents(saldo + jurosRot);
    var semTeto = tp > 0 ? proxima * tp / (1 - Math.pow(1 + tp, -n)) : proxima / n;
    var jurosParc = cents(semTeto * n - proxima), teto = false;
    if (jurosRot + jurosParc > saldo + 0.005) { teto = true; jurosParc = cents(saldo - jurosRot); }
    var parcela = cents((proxima + jurosParc) / n);
    return { saldo: saldo, jurosRotativo: jurosRot, proximaFatura: proxima, parcela: parcela, parcelas: n,
      jurosParcelado: jurosParc, jurosTotal: cents(jurosRot + jurosParc), totalPago: cents(saldo + jurosRot + jurosParc),
      teto: teto, limiteJuros: saldo, taxaAnual: Math.round((Math.pow(1 + tr, 12) - 1) * 10000) / 100 };
  }
  // Melhor dia para comprar no cartão: a compra entra na fatura do primeiro fechamento na mesma data ou depois dela
  // (conta o dia do fechamento na fatura atual, o caso mais cauteloso). O melhor dia é o seguinte ao fechamento.
  // Dias que não existem no mês (31 em abril, por exemplo) viram o último dia do mês. Datas em UTC, formato AAAA-MM-DD.
  function diaDoMes(y, m, d) { var ultimo = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return Date.UTC(y, m, Math.min(d, ultimo)); }
  function proximoDia(t, dia, depois) {
    var x = new Date(t), y = x.getUTCFullYear(), m = x.getUTCMonth();
    for (var k = 0; k < 3; k++) { var c = diaDoMes(y, m + k, dia); if (depois ? c > t : c >= t) return c; }
    return diaDoMes(y, m + 3, dia);
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function faturaDa(t, fech, venc) {
    var c = proximoDia(t, fech, false), v = proximoDia(c, venc, true);
    return { compra: iso(t), fechamento: iso(c), vencimento: iso(v), dias: Math.round((v - t) / DIA) };
  }
  function melhorDiaCartao(o) {
    var fech = Math.min(31, Math.max(1, Math.round(o.fechamento || 1))), venc = Math.min(31, Math.max(1, Math.round(o.vencimento || 1)));
    var hoje = dataUTC(o.hoje), compra = (o.compra && dataUTC(o.compra)) || hoje;
    var ultimoFech = proximoDia(hoje - DIA, fech, false), melhor = ultimoFech + DIA;
    var pior = faturaDa(ultimoFech, fech, venc);
    return { compra: faturaDa(compra, fech, venc), melhor: faturaDa(melhor, fech, venc), pior: pior,
      melhorDia: new Date(melhor).getUTCDate(), menorPrazo: pior.dias };
  }
  // Dividir a conta: a taxa de serviço vale para tudo; os itens extras (bebidas, por exemplo) só para quem consumiu.
  // A conta é feita em centavos e a soma fecha exata: ninguém paga mais de 1 centavo acima da sua parte.
  function dividirConta(o) {
    var pessoas = Math.min(1000, Math.max(1, Math.floor(o.pessoas || 1))), taxa = Math.max(0, o.taxa || 0) / 100;
    var total = Math.max(0, o.total || 0), extra = Math.min(total, Math.max(0, o.extra || 0));
    var quem = extra > 0 ? Math.min(pessoas, Math.max(1, Math.floor(o.quemExtra || pessoas))) : 0;
    // Conta em centavos inteiros (taxa em centésimos de %), para o meio centavo arredondar sempre para cima.
    var pct = Math.round(taxa * 10000), comTaxa = function (v) { return Math.round(Math.round(v * 100) * (10000 + pct) / 10000); };
    var totalCent = comTaxa(total), extraCent = comTaxa(extra);
    // Parte ideal de cada um em centavos; arredonda para baixo e dá os centavos que faltam a quem ficou mais perto de subir.
    var ideal = [], pagos = [], falta = totalCent;
    for (var i = 0; i < pessoas; i++) { ideal.push((totalCent - extraCent) / pessoas + (i < quem ? extraCent / quem : 0)); pagos.push(Math.floor(ideal[i] + 1e-9)); falta -= pagos[i]; }
    var ordem = ideal.map(function (v, k) { return k; }).sort(function (x, y) { return (ideal[y] - pagos[y]) - (ideal[x] - pagos[x]) || x - y; });
    for (var k = 0; k < falta; k++) pagos[ordem[k % pessoas]]++;
    var grupos = [], soma = 0;
    for (var j = 0; j < pessoas; j++) {
      var consumiu = j < quem, c = pagos[j], g = null;
      soma += c;
      for (var q = 0; q < grupos.length; q++) if (grupos[q].extra === consumiu && grupos[q].valor === c / 100) g = grupos[q];
      if (g) g.qtd++; else grupos.push({ extra: consumiu, valor: c / 100, qtd: 1 });
    }
    return { conta: total, taxa: cents((totalCent - Math.round(total * 100)) / 100), total: totalCent / 100, pessoas: pessoas, quemExtra: quem,
      media: cents(totalCent / pessoas / 100), grupos: grupos, soma: soma / 100 };
  }
  // Custo por km do carro: combustível pelo consumo, mais os gastos fixos do ano e do mês divididos pelos km rodados.
  // A desvalorização só entra se a pessoa informar o valor do carro e a porcentagem.
  function custoKm(o) {
    var km = Math.max(0, o.km || 0), consumo = Math.max(0, o.consumo || 0), preco = Math.max(0, o.preco || 0);
    if (!km || !consumo) return null;
    var litros = km / consumo, combustivel = litros * preco;
    var depAno = Math.max(0, o.valorCarro || 0) * Math.min(100, Math.max(0, o.desvalorizacao || 0)) / 100;
    var anuais = Math.max(0, o.anuais || 0), manutencao = Math.max(0, o.manutencao || 0), mensais = Math.max(0, o.mensais || 0);
    var fixos = anuais / 12 + manutencao / 12 + depAno / 12 + mensais;
    var mes = combustivel + fixos;
    return { litros: Math.round(litros * 10) / 10, combustivelMes: cents(combustivel), documentosMes: cents(anuais / 12), manutencaoMes: cents(manutencao / 12),
      desvalorizacaoMes: cents(depAno / 12), outrosMes: cents(mensais), totalMes: cents(mes), totalAno: cents(mes * 12),
      combustivelKm: Math.round(preco / consumo * 1000) / 1000, porKm: Math.round(mes / km * 1000) / 1000, cemKm: cents(mes / km * 100) };
  }
  // Álcool ou gasolina: o etanol compensa quando o preço dele dividido pelo da gasolina fica abaixo do rendimento relativo.
  // Sem o consumo do carro, usa a regra prática de 70% (o etanol rende cerca de 70% da gasolina).
  function alcoolGasolina(o) {
    var etanol = Math.max(0, o.etanol || 0), gasolina = Math.max(0, o.gasolina || 0);
    if (!etanol || !gasolina) return null;
    var cg = Math.max(0, o.consGasolina || 0), ce = Math.max(0, o.consEtanol || 0), doCarro = !!(cg && ce);
    if (cg && !ce) ce = cg * 0.7;
    var rend = doCarro ? ce / cg : 0.7, razao = etanol / gasolina;
    var r4 = function (v) { return Math.round(v * 10000) / 10000; };
    var melhor = r4(razao) < r4(rend) ? "etanol" : r4(razao) > r4(rend) ? "gasolina" : "empate";
    var r = { razao: r4(razao), rendimento: r4(rend), doCarro: doCarro, limiteEtanol: cents(gasolina * rend), melhor: melhor };
    if (cg) {
      r.kmEtanol = Math.round(etanol / ce * 1000) / 1000; r.kmGasolina = Math.round(gasolina / cg * 1000) / 1000;
      var km = Math.max(0, o.km || 0);
      if (km) { r.mesEtanol = cents(km / ce * etanol); r.mesGasolina = cents(km / cg * gasolina); r.economiaMes = cents(Math.abs(r.mesEtanol - r.mesGasolina)); r.economiaAno = cents(r.economiaMes * 12); }
    }
    return r;
  }
  // Alugar ou financiar: compara o patrimônio no fim do prazo do financiamento.
  // Quem paga menos por mês investe a diferença, para os dois lados gastarem o mesmo. Quem aluga investe a entrada e os custos da compra.
  // Taxas anuais viram mensais por juros compostos. O aluguel é reajustado a cada 12 meses. Não inclui seguros nem taxas do banco.
  function alugarFinanciar(o) {
    var valor = Math.max(0, o.valor || 0), entrada = Math.max(0, o.entrada || 0), aluguel = Math.max(0, o.aluguel || 0);
    var n = Math.round(Math.max(0, o.anos || 0) * 12);
    if (!valor || !aluguel || !n || entrada >= valor) return null;
    var mensal = function (a) { return Math.pow(1 + Math.max(-0.99, a || 0) / 100, 1 / 12) - 1; };
    var i = mensal(o.jurosAno), r = mensal(o.rendAno), reaj = Math.max(-99, o.reajAno || 0) / 100, custos = Math.max(0, o.custos || 0);
    var financiado = valor - entrada, price = o.sistema === "price";
    var pmt = i > 0 ? financiado * i / (1 - Math.pow(1 + i, -n)) : financiado / n, amort = financiado / n;
    var saldo = financiado, invCompra = 0, invAluga = entrada + custos, totalParcelas = 0, totalAluguel = 0, primeira = 0, ultima = 0, aluguelFinal = 0;
    for (var k = 1; k <= n; k++) {
      var juros = saldo * i, parcela = price ? pmt : amort + juros;
      saldo = Math.max(0, saldo - (parcela - juros));
      var alug = aluguel * Math.pow(1 + reaj, Math.floor((k - 1) / 12));
      invCompra *= 1 + r; invAluga *= 1 + r;
      if (parcela > alug) invAluga += parcela - alug; else invCompra += alug - parcela;
      totalParcelas += parcela; totalAluguel += alug;
      if (k === 1) primeira = parcela;
      ultima = parcela; aluguelFinal = alug;
    }
    var imovelFinal = valor * Math.pow(1 + Math.max(-99, o.valAno || 0) / 100, n / 12);
    var patCompra = cents(imovelFinal + invCompra), patAluga = cents(invAluga);
    return {
      meses: n, financiado: cents(financiado), primeiraParcela: cents(primeira), ultimaParcela: cents(ultima),
      totalParcelas: cents(totalParcelas), totalJuros: cents(totalParcelas - financiado), totalAluguel: cents(totalAluguel), aluguelFinal: cents(aluguelFinal),
      imovelFinal: cents(imovelFinal), investidoCompra: cents(invCompra), patrimonioFinanciar: patCompra, patrimonioAlugar: patAluga,
      diferenca: cents(Math.abs(patCompra - patAluga)), melhor: patCompra > patAluga ? "financiar" : patCompra < patAluga ? "alugar" : "empate",
      aluguelAno: Math.round(aluguel * 12 / valor * 10000) / 100
    };
  }
  // Quanto cobrar por hora como autônomo: o que a pessoa quer ganhar no ano mais os custos, dividido pelas horas que dá para cobrar.
  // 13º e férias opcionais: soma 1 mês (13º) e 1/3 de mês (adicional de férias); as semanas de folga já cobrem o mês de descanso.
  // Imposto informado pela pessoa, como % do que ela recebe. Margem extra opcional sobre o valor final.
  function valorHora(o) {
    var ganho = Math.max(0, o.ganho || 0);
    if (!ganho) return null;
    var custos = Math.max(0, o.custos || 0);
    var horasDia = Math.min(24, Math.max(0, o.horasDia || 0)), dias = Math.min(7, Math.max(0, o.diasSemana || 0));
    var folga = Math.min(51, Math.max(0, o.semanasFolga || 0)), parado = Math.min(90, Math.max(0, o.naoCobrado || 0)) / 100;
    var imposto = Math.min(90, Math.max(0, o.imposto || 0)) / 100, margem = Math.min(500, Math.max(0, o.margem || 0)) / 100;
    var horasAno = horasDia * dias * (52 - folga) * (1 - parado);
    if (!(horasAno > 0)) return null;
    var extras = o.extras ? ganho * (1 + 1 / 3) : 0;
    var paraVoce = ganho * 12 + extras, custosAno = custos * 12;
    var semImposto = (paraVoce + custosAno) * (1 + margem);
    var bruto = semImposto / (1 - imposto);
    var hora = bruto / horasAno;
    return {
      // Arredonda para cima: cobrar o valor mostrado precisa fechar a conta, não ficar 1 centavo abaixo.
      hora: Math.ceil(hora * 100 - 1e-6) / 100, dia: cents(hora * horasDia), faturarMes: cents(bruto / 12), faturarAno: cents(bruto),
      horasMes: Math.round(horasAno / 12 * 10) / 10, horasAno: Math.round(horasAno),
      horaVoce: cents(paraVoce / horasAno), horaCustos: cents(custosAno / horasAno), horaMargem: cents((semImposto - paraVoce - custosAno) / horasAno), horaImposto: cents((bruto - semImposto) / horasAno)
    };
  }
  // MEI 2026: DAS = 5% do salário mínimo (R$ 1.621, Decreto 12.797/2025) de INSS + R$ 1 de ICMS (comércio/indústria) e/ou R$ 5 de ISS (serviços).
  // Limite: R$ 81.000 no ano; no ano de abertura, R$ 6.750 por mês desde o mês de abertura (fração conta como mês inteiro).
  // Passou até 20%: deixa de ser MEI em 1º de janeiro do ano seguinte e paga imposto sobre o excesso. Mais de 20%: perde o MEI desde o início do ano (ou da abertura).
  // Fontes: Receita Federal, notícia de 02/01/2026 sobre o DAS-MEI e Manual do Desenquadramento do Simei (abr/2025). Revisar todo ano, em janeiro.
  var MEI = { inss: 81.05, icms: 1, iss: 5, limiteAno: 81000, limiteMes: 6750 };
  function mei(o) {
    var at = o.atividade === "servicos" || o.atividade === "ambos" ? o.atividade : "comercio";
    var das = MEI.inss + (at !== "servicos" ? MEI.icms : 0) + (at !== "comercio" ? MEI.iss : 0);
    var inicio = Math.min(12, Math.max(1, Math.floor(o.inicio || 1)));
    var ate = Math.min(12, Math.max(inicio, Math.floor(o.ate || inicio)));
    var mesesAtivos = 13 - inicio, mesesPassados = ate - inicio + 1, mesesRestantes = 12 - ate;
    var limite = inicio > 1 ? MEI.limiteMes * mesesAtivos : MEI.limiteAno;
    var faturado = Math.min(1e12, Math.max(0, o.faturado || 0));
    var media = faturado / mesesPassados;
    var previsto = typeof o.previsto === "number" && isFinite(o.previsto) && o.previsto >= 0 ? Math.min(1e12, o.previsto) : media;
    var projecao = faturado + previsto * mesesRestantes;
    var situacao = function (v) { return v <= limite ? "dentro" : v <= limite * 1.2 ? "ate20" : "acima20"; };
    var resta = Math.max(0, limite - faturado);
    return {
      das: cents(das), dasAno: cents(das * mesesAtivos), mesesAtivos: mesesAtivos, limite: limite, limite20: cents(limite * 1.2),
      faturado: cents(faturado), usado: Math.round(faturado / limite * 1000) / 10,
      resta: cents(resta), porMes: mesesRestantes ? cents(resta / mesesRestantes) : 0, mesesRestantes: mesesRestantes,
      media: cents(media), previsto: cents(previsto), projecao: cents(projecao), excesso: cents(Math.max(0, projecao - limite)),
      agora: situacao(faturado), situacao: situacao(projecao)
    };
  }
  // Média de notas da faculdade: média ponderada das notas já tiradas e a nota que falta tirar nas avaliações seguintes.
  // Avaliação sem nota (só com peso) conta como ainda por fazer. Peso em branco vale 1.
  // Exame final opcional: média final = média × (100 − peso do exame)% + exame × peso do exame%. Cada faculdade tem a sua regra.
  function mediaNotas(o) {
    // Sem nota máxima informada vale 10. Nota ou média acima de 10 nesse caso é outra escala (0 a 100, por exemplo):
    // em vez de cortar para 10 e dizer que a pessoa passou, pede para informar a nota máxima.
    if (!(o.maxima > 0)) {
      var acima = (o.notas || []).some(function (x) { return x && typeof x.nota === "number" && x.nota > 10; });
      if (acima || (typeof o.aprovacao === "number" && o.aprovacao > 10)) return { erro: "maxima" };
    }
    var maxima = o.maxima > 0 ? Math.min(1000, o.maxima) : 10;
    var aprovacao = Math.min(maxima, Math.max(0, typeof o.aprovacao === "number" && isFinite(o.aprovacao) ? o.aprovacao : 7));
    var itens = (o.notas || []).filter(function (x) { return x && (typeof x.nota === "number" || typeof x.peso === "number"); }).map(function (x) {
      var peso = typeof x.peso === "number" && isFinite(x.peso) ? Math.min(1000, Math.max(0, x.peso)) : 1;
      var nota = typeof x.nota === "number" && isFinite(x.nota) ? Math.min(maxima, Math.max(0, x.nota)) : null;
      return { nota: nota, peso: peso };
    }).filter(function (x) { return x.peso > 0; });
    if (!itens.length) return null;
    var soma = 0, pesoFeito = 0, pesoFalta = 0, feitas = 0;
    itens.forEach(function (x) { if (x.nota === null) pesoFalta += x.peso; else { soma += x.nota * x.peso; pesoFeito += x.peso; feitas++; } });
    var pesoTotal = pesoFeito + pesoFalta, r = { maxima: maxima, aprovacao: aprovacao, feitas: feitas, faltam: itens.length - feitas, media: pesoFeito ? cents(soma / pesoFeito) : null };
    if (pesoFalta > 0) {
      var precisa = (aprovacao * pesoTotal - soma) / pesoFalta;
      r.precisa = Math.max(0, Math.ceil(precisa * 100 - 1e-6) / 100); // para cima: tirar a nota mostrada basta
      r.melhorPossivel = cents((soma + maxima * pesoFalta) / pesoTotal);
      r.situacao = precisa <= 1e-9 ? "garantido" : precisa > maxima + 1e-9 ? "impossivel" : "falta";
      return r;
    }
    r.situacao = soma / pesoTotal >= aprovacao - 1e-9 ? "aprovado" : "abaixo";
    if (r.situacao === "abaixo" && typeof o.exameMinima === "number" && o.exameMinima > 0) {
      var pe = Math.min(100, Math.max(1, typeof o.pesoExame === "number" && o.pesoExame > 0 ? o.pesoExame : 50)) / 100;
      var exameMinima = Math.min(maxima, o.exameMinima);
      var exame = (exameMinima - (soma / pesoTotal) * (1 - pe)) / pe;
      r.exameMinima = exameMinima; r.pesoExame = Math.round(pe * 100);
      r.exame = Math.max(0, Math.ceil(exame * 100 - 1e-6) / 100);
      r.exameSituacao = exame > maxima + 1e-9 ? "impossivel" : "possivel";
    }
    return r;
  }
  // Faltas permitidas: a LDB exige frequência mínima de 75% do total de horas letivas (art. 24, VI, educação básica)
  // e a Resolução CFE 4/1986 aplica os 75% ao ensino superior. Faltas contadas em aulas (horas-aula), como no diário.
  // Limite = parte inteira de total × (100 − mínimo)%. Cada dia de aula pode contar mais de uma falta.
  function faltas(o) {
    var total = Math.floor(o.total > 0 ? Math.min(10000, o.total) : 0);
    if (!total) return null;
    var minimo = Math.min(100, Math.max(0, typeof o.minimo === "number" && isFinite(o.minimo) ? o.minimo : 75));
    var porDia = Math.max(1, Math.min(total, Math.floor(o.porDia > 0 ? o.porDia : 1)));
    var tem = Math.max(0, Math.min(total, Math.floor(o.faltas > 0 ? o.faltas : 0)));
    var limite = Math.floor(total * (100 - minimo) / 100 + 1e-9);
    var resta = limite - tem;
    return {
      total: total, minimo: minimo, porDia: porDia, faltas: tem, limite: limite, limiteDias: Math.floor(limite / porDia),
      resta: Math.max(0, resta), restaDias: Math.max(0, Math.floor(resta / porDia)),
      frequencia: cents((total - tem) / total * 100), usado: limite ? Math.round(Math.min(tem, limite) / limite * 100) : (tem ? 100 : 0),
      situacao: resta < 0 ? "reprovado" : resta === 0 ? "limite" : resta < porDia ? "quase" : "ok"
    };
  }
  // Água por dia: ingestão adequada de água total da EFSA (Scientific Opinion on Dietary Reference Values for water, 2010),
  // que soma bebidas e a água dos alimentos, para temperatura e atividade moderadas. A partir de 14 anos: 2,0 L (mulher) e 2,5 L (homem);
  // gestante +300 mL; amamentando +700 mL. Crianças: 2–3 anos 1,3 L; 4–8 anos 1,6 L; 9–13 anos 1,9 L (menina) e 2,1 L (menino).
  // Cerca de 20% vem da comida, então as bebidas ficam com 80% (arredondado a 50 mL). A regra popular de 35 mL por kg só aparece como comparação.
  function agua(o) {
    var faixa = ["2-3", "4-8", "9-13", "14+"].indexOf(o.faixa) >= 0 ? o.faixa : "14+";
    var mulher = o.sexo === "mulher";
    var total = faixa === "2-3" ? 1300 : faixa === "4-8" ? 1600 : faixa === "9-13" ? (mulher ? 1900 : 2100) : (mulher ? 2000 : 2500);
    var fase = faixa === "14+" && mulher && (o.fase === "gestante" || o.fase === "amamentando") ? o.fase : "";
    total += fase === "gestante" ? 300 : fase === "amamentando" ? 700 : 0;
    var bebidas = Math.round(total * 0.8 / 50) * 50;
    var peso = o.peso > 0 && o.peso <= 400 ? o.peso : 0;
    return {
      faixa: faixa, sexo: mulher ? "mulher" : "homem", fase: fase, total: total, bebidas: bebidas, comida: total - bebidas,
      copos: Math.ceil(bebidas / 250), garrafas: Math.round(bebidas / 500 * 10) / 10,
      porPeso: faixa === "14+" && peso ? Math.round(peso * 35 / 50) * 50 : 0
    };
  }
  // Planejador de estudos para provas: divide as horas de estudo de cada dia entre as matérias que ainda têm prova,
  // dando mais tempo às mais difíceis e às mais próximas (peso = dificuldade ÷ √dias até a prova).
  // Até 3 matérias por dia, em blocos de 30 min repartidos pelo peso (maior resto). Na véspera da prova, a matéria vira revisão com pelo menos metade do dia.
  function planoEstudos(o) {
    var hoje = dataUTC(o.hoje);
    if (hoje === null) return null;
    var LIMITE = 120;
    var materias = [], ignoradas = [];
    (o.materias || []).forEach(function (m, i) {
      var nome = String(m && m.nome || "").trim().slice(0, 60), prova = m && dataUTC(m.prova);
      if (!m || (!nome && !m.prova)) return;
      if (!nome) nome = "Matéria " + (i + 1);
      if (prova === null || prova <= hoje) { ignoradas.push(nome); return; }
      var dif = Math.min(3, Math.max(1, Math.round(m.dificuldade > 0 ? m.dificuldade : 2)));
      materias.push({ nome: nome, prova: prova, dificuldade: dif, minutos: 0, dias: 0 });
    });
    if (!materias.length) return { dias: [], materias: [], ignoradas: ignoradas, folgas: 0 };
    materias.sort(function (a, b) { return a.prova - b.prova || b.dificuldade - a.dificuldade; });
    var horas = Math.min(16, Math.max(0.5, o.horasDia > 0 ? o.horasDia : 2));
    var slots = Math.max(1, Math.round(horas * 2));
    var folga = o.folgas || [];
    var ultima = Math.min(materias[materias.length - 1].prova, hoje + LIMITE * DIA);
    var dias = [], folgas = 0;
    for (var t = hoje; t < ultima; t += DIA) {
      var ativas = materias.filter(function (m) { return m.prova > t; });
      if (!ativas.length) continue;
      var semana = new Date(t).getUTCDay();
      var vespera = ativas.filter(function (m) { return m.prova - t === DIA; });
      if (folga.indexOf(semana) >= 0 && !vespera.length) { folgas++; continue; }
      ativas.forEach(function (m) { m.peso = m.dificuldade / Math.sqrt((m.prova - t) / DIA); });
      var escolhidas = vespera.slice(0, Math.min(3, slots));
      ativas.slice().sort(function (a, b) { return b.peso - a.peso; }).forEach(function (m) {
        if (escolhidas.length < Math.min(3, slots) && escolhidas.indexOf(m) < 0) escolhidas.push(m);
      });
      var dados = escolhidas.map(function (m) { return { m: m, n: 0 }; }), livres = slots;
      if (vespera.length) {
        var meta = Math.ceil(slots / 2);
        dados.forEach(function (d) { if (vespera.indexOf(d.m) >= 0) { var mais = Math.min(livres, Math.ceil(meta / vespera.length)); d.n += mais; livres -= mais; } });
      }
      var somaPeso = dados.reduce(function (s, d) { return s + d.m.peso; }, 0);
      var base = dados.map(function (d) { var q = livres * d.m.peso / somaPeso; return { d: d, int: Math.floor(q), resto: q - Math.floor(q) }; });
      var sobra = livres - base.reduce(function (s, b) { return s + b.int; }, 0);
      base.sort(function (a, b) { return b.resto - a.resto; }).forEach(function (b, i) { b.d.n += b.int + (i < sobra ? 1 : 0); });
      var itens = dados.filter(function (d) { return d.n > 0; }).map(function (d) {
        d.m.minutos += d.n * 30; d.m.dias++;
        return { materia: d.m.nome, minutos: d.n * 30, revisao: vespera.indexOf(d.m) >= 0 };
      });
      itens.sort(function (a, b) { return b.revisao - a.revisao || b.minutos - a.minutos; });
      dias.push({ data: iso(t), itens: itens });
    }
    return {
      dias: dias, folgas: folgas, ignoradas: ignoradas, horasDia: slots / 2, cortado: materias[materias.length - 1].prova > ultima,
      materias: materias.map(function (m) { return { nome: m.nome, prova: iso(m.prova), dificuldade: m.dificuldade, minutos: m.minutos, dias: m.dias, diasAte: Math.round((m.prova - hoje) / DIA) }; })
    };
  }
  // Dias sem um mau hábito: conta os dias desde a data de início (dias de calendário, sem horário), mostra semanas,
  // marcos já alcançados, o próximo marco com a data e, se a pessoa informar quanto gastava por dia, o dinheiro que deixou de gastar.
  var MARCOS = [1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095, 1825];
  function diasSem(o) {
    var ini = dataUTC(o.inicio), hoje = dataUTC(o.hoje);
    if (ini === null || hoje === null || !/^\d{4}-\d{2}-\d{2}$/.test(String(o.inicio))) return null;
    var dias = Math.round((hoje - ini) / DIA);
    if (dias < 0) return { futuro: true };
    var gasto = o.gastoDia > 0 && o.gastoDia < 1e6 ? o.gastoDia : 0;
    var feitos = MARCOS.filter(function (m) { return m <= dias; });
    var anterior = feitos.length ? feitos[feitos.length - 1] : 0;
    var proximo = null;
    for (var i = 0; i < MARCOS.length; i++) if (MARCOS[i] > dias) { proximo = MARCOS[i]; break; }
    return {
      dias: dias, semanas: Math.floor(dias / 7), restoDias: dias % 7, marcos: feitos,
      proximo: proximo, falta: proximo ? proximo - dias : 0, dataProximo: proximo ? iso(ini + proximo * DIA) : null,
      progresso: proximo ? Math.floor((dias - anterior) / (proximo - anterior) * 100) : 100,
      economia: cents(dias * gasto), porMes: cents(30 * gasto), porAno: cents(365 * gasto)
    };
  }
  // Rastreador de hábitos para imprimir: monta a grade de um mês (dias com a letra do dia da semana) e a lista de hábitos,
  // completando com linhas em branco para escrever à mão. Aceita até 10 hábitos; nomes vazios viram linhas em branco.
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function rastreador(o) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(o && o.mes || ""));
    if (!m) return null;
    var ano = +m[1], mes = +m[2];
    if (mes < 1 || mes > 12 || ano < 1900 || ano > 2200) return null;
    var total = new Date(Date.UTC(ano, mes, 0)).getUTCDate(), dias = [];
    for (var d = 1; d <= total; d++) {
      var sem = new Date(Date.UTC(ano, mes - 1, d)).getUTCDay();
      dias.push({ dia: d, letra: "DSTQQSS".charAt(sem), fimDeSemana: sem === 0 || sem === 6 });
    }
    var nomes = (o.habitos || []).map(function (h) { return String(h == null ? "" : h).replace(/\s+/g, " ").trim().slice(0, 40); }).filter(Boolean).slice(0, 10);
    var minimo = Math.min(10, Math.max(0, Math.floor(o.linhas || 0)));
    while (nomes.length < minimo) nomes.push("");
    return { ano: ano, mes: mes, nomeMes: MESES[mes - 1], dias: dias, habitos: nomes };
  }
  // Planilha de gastos: soma os gastos do mês por categoria e compara com a renda.
  // As categorias são as mesmas da planilha em Excel (scripts/planilha-de-gastos.py).
  var CATEGORIAS_GASTOS = ["Moradia", "Contas da casa", "Mercado", "Comer fora e delivery", "Transporte", "Saúde", "Educação", "Lazer", "Compras pessoais", "Dívidas e cartão", "Outros"];
  function planilhaGastos(o) {
    var renda = Math.max(0, Number(o && o.renda) || 0), somas = {}, total = 0, quantos = 0;
    ((o && o.gastos) || []).forEach(function (g) {
      var v = Number(g && g.valor);
      if (!isFinite(v) || v <= 0) return;
      var c = CATEGORIAS_GASTOS.indexOf(g.categoria) >= 0 ? g.categoria : "Outros";
      somas[c] = (somas[c] || 0) + v;
      total += v;
      quantos++;
    });
    if (!quantos && !renda) return null;
    total = cents(total);
    var categorias = CATEGORIAS_GASTOS.filter(function (c) { return somas[c]; }).map(function (c) {
      var t = cents(somas[c]);
      return { categoria: c, total: t, parte: total ? Math.round(t / total * 1000) / 10 : 0 };
    }).sort(function (a, b) { return b.total - a.total; });
    return {
      renda: cents(renda), total: total, quantos: quantos, saldo: cents(renda - total),
      parteRenda: renda ? Math.round(total / renda * 1000) / 10 : null, categorias: categorias
    };
  }
  // Calendário de contas do mês: põe cada conta no dia do vencimento (dia 29 a 31 vai para o último dia nos meses mais curtos),
  // monta as semanas do mês (começando no domingo), soma o total e as duas quinzenas e marca as contas que caem no fim de semana.
  // Aceita o mês como "AAAA-MM" (campo de mês) ou "MM/AAAA" (digitado nos navegadores que mostram caixa de texto).
  function mesISO(v) {
    var t = String(v == null ? "" : v).trim(), b = /^(\d{1,2})\s*[\/.-]\s*(\d{4})$/.exec(t);
    return b ? b[2] + "-" + String(+b[1]).padStart(2, "0") : t;
  }
  function calendarioContas(o) {
    var m = /^(\d{4})-(\d{2})$/.exec(mesISO(o && o.mes));
    if (!m) return null;
    var ano = +m[1], mes = +m[2];
    if (mes < 1 || mes > 12 || ano < 1900 || ano > 2200) return null;
    var ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    var contas = [];
    ((o && o.contas) || []).slice(0, 60).forEach(function (c, i) {
      var dia = Math.floor(Number(c && c.dia));
      if (!isFinite(dia) || dia < 1 || dia > 31) return;
      var v = Number(c.valor);
      var real = Math.min(dia, ultimo), sem = new Date(Date.UTC(ano, mes - 1, real)).getUTCDay();
      contas.push({
        nome: String(c.nome == null ? "" : c.nome).replace(/\s+/g, " ").trim().slice(0, 40) || "Conta " + (i + 1),
        dia: dia, diaReal: real, valor: isFinite(v) && v > 0 ? cents(Math.min(v, 1e9)) : 0,
        semana: "DSTQQSS".charAt(sem), semanaCurta: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][sem], fimDeSemana: sem === 0 || sem === 6, ajustada: real !== dia
      });
    });
    if (!contas.length) return null;
    contas.sort(function (a, b) { return a.diaReal - b.diaReal; });
    var total = 0, q1 = 0, q2 = 0, porDia = {};
    contas.forEach(function (c) {
      total += c.valor;
      if (c.diaReal <= 15) q1 += c.valor; else q2 += c.valor;
      (porDia[c.diaReal] = porDia[c.diaReal] || []).push(c);
    });
    var semanas = [], linha = [], inicio = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
    for (var k = 0; k < inicio; k++) linha.push(null);
    for (var d = 1; d <= ultimo; d++) {
      var s = (inicio + d - 1) % 7;
      linha.push({ dia: d, fimDeSemana: s === 0 || s === 6, contas: porDia[d] || [] });
      if (linha.length === 7) { semanas.push(linha); linha = []; }
    }
    if (linha.length) { while (linha.length < 7) linha.push(null); semanas.push(linha); }
    var maior = null;
    Object.keys(porDia).forEach(function (dk) {
      var soma = cents(porDia[dk].reduce(function (t, c) { return t + c.valor; }, 0));
      if (soma > 0 && (!maior || soma > maior.total)) maior = { dia: +dk, total: soma };
    });
    return {
      ano: ano, mes: mes, nomeMes: MESES[mes - 1], ultimoDia: ultimo, contas: contas, semanas: semanas,
      total: cents(total), primeiraQuinzena: cents(q1), segundaQuinzena: cents(q2), maiorDia: maior,
      noFimDeSemana: contas.filter(function (c) { return c.fimDeSemana; }).length
    };
  }
  // Arquivo de agenda (.ics) com um evento de dia inteiro por conta e por mês, a partir do mês escolhido,
  // com aviso às 9h da véspera. Usa datas fixas (sem regra de repetição) para o dia 31 cair no último dia de cada mês.
  function icsContas(o) {
    var m = /^(\d{4})-(\d{2})$/.exec(mesISO(o && o.mes));
    if (!m) return null;
    var ano = +m[1], mes = +m[2], meses = Math.min(24, Math.max(1, Math.floor(o.meses || 12)));
    var carimbo = /^\d{8}T\d{6}Z$/.test(String(o.agora)) ? String(o.agora) : "20260101T000000Z";
    var txt = function (s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, " "); };
    var p2 = function (n) { return String(n).padStart(2, "0"); };
    var ymd = function (x) { return x.getUTCFullYear() + p2(x.getUTCMonth() + 1) + p2(x.getUTCDate()); };
    var saida = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Da Conta//Calendario de contas//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Contas do mês"];
    for (var i = 0; i < meses; i++) {
      var a = ano + Math.floor((mes - 1 + i) / 12), mm = (mes - 1 + i) % 12 + 1;
      var r = calendarioContas({ mes: a + "-" + p2(mm), contas: o.contas });
      if (!r) return null;
      var dt0 = function (c) { return new Date(Date.UTC(a, mm - 1, c.diaReal)); };
      var usados = {};
      r.contas.forEach(function (c) {
        // Identificador ligado à conta (nome + dia), para reimportar sem trocar uma conta por outra.
        var base = ymd(dt0(c)) + "-" + (c.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "conta") + "-" + c.dia;
        usados[base] = (usados[base] || 0) + 1;
        var uid = usados[base] > 1 ? base + "-" + usados[base] : base;
        var dt = new Date(Date.UTC(a, mm - 1, c.diaReal)), fim = new Date(dt.getTime() + 864e5);
        var valor = c.valor ? " · R$ " + c.valor.toFixed(2).replace(".", ",") : "";
        saida.push("BEGIN:VEVENT", "UID:" + uid + "@da-conta.calendario", "DTSTAMP:" + carimbo,
          "DTSTART;VALUE=DATE:" + ymd(dt), "DTEND;VALUE=DATE:" + ymd(fim), "SUMMARY:" + txt("Vence: " + c.nome + valor),
          "DESCRIPTION:" + txt("Conta anotada no calendário de contas do Dá Conta."), "TRANSP:TRANSPARENT",
          "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + txt("Amanhã vence: " + c.nome), "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT");
      });
    }
    saida.push("END:VCALENDAR");
    // Linhas com mais de 75 bytes são dobradas, como pede o formato iCalendar (RFC 5545).
    return saida.map(function (l) {
      var out = "", atual = "", bytes = 0;
      Array.from(l).forEach(function (ch) {
        var cp = ch.codePointAt(0), b = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
        if (bytes + b > 75) { out += atual + "\r\n "; atual = ""; bytes = 1; }
        atual += ch; bytes += b;
      });
      return out + atual;
    }).join("\r\n") + "\r\n";
  }
  function desafio52(inicial) {
    var semanas = [];
    for (var s = 1; s <= 52; s++) semanas.push(cents(inicial * s));
    return { semanas: semanas, total: cents(inicial * 1378) };
  }
  root.DaContaCalc = { ANO_TABELAS: ANO_TABELAS, inss: inss, salarioLiquido: salarioLiquido, decimoTerceiro: decimoTerceiro, diasFerias: diasFerias, ferias: ferias, rescisao: rescisao, avosDecimo: avosDecimo, avosFerias: avosFerias, reserva: reserva, metaFalta: metaFalta, horasExtras: horasExtras, orcamento: orcamento, parcelamento: parcelamento, jurosCompostos: jurosCompostos, aliquotaIR: aliquotaIR, quantoRende: quantoRende, quitarDividas: quitarDividas, rotativo: rotativo, melhorDiaCartao: melhorDiaCartao, dividirConta: dividirConta, custoKm: custoKm, alcoolGasolina: alcoolGasolina, alugarFinanciar: alugarFinanciar, valorHora: valorHora, mei: mei, mediaNotas: mediaNotas, faltas: faltas, agua: agua, diasSem: diasSem, rastreador: rastreador, planilhaGastos: planilhaGastos, calendarioContas: calendarioContas, icsContas: icsContas, CATEGORIAS_GASTOS: CATEGORIAS_GASTOS, planoEstudos: planoEstudos, desafio52: desafio52, reforma: reforma };

  if (typeof document === "undefined") return;
  var brl = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  var num = function (id) { var el = document.getElementById(id); var v = el ? parseFloat(el.value) : 0; return isFinite(v) ? Math.min(1e12, Math.max(0, v)) : 0; };
  var linhas = function (itens) {
    return itens.map(function (x) { return '<div class="line' + (x[2] ? " total" : "") + '"><span>' + x[0] + "</span><b>" + brl(x[1]) + "</b></div>"; }).join("");
  };
  var telas = {
    decimo: function () {
      var campoMeses = document.getElementById("meses"), vazio = !campoMeses || campoMeses.value.trim() === "";
      var s = num("salario"), m = vazio ? 12 : Math.min(12, Math.floor(num("meses")));
      if (!s) return null;
      if (m < 1) return { erro: "Com menos de 1 mês trabalhado (15 dias ou mais) no ano, não há 13º a receber." };
      var r = decimoTerceiro(s, m, num("media"), num("dependentes"));
      return linhas([["1ª parcela, sem descontos", r.primeira], ["2ª parcela, já com os descontos", r.segunda], ["INSS", r.inss], ["Imposto de Renda", r.irrf], ["Total líquido do 13º", r.liquido, 1]]);
    },
    liquido: function () {
      var s = num("salario");
      if (!s) return null;
      var r = salarioLiquido(s, num("dependentes"), num("outros"));
      return linhas([["Salário bruto", r.bruto], ["INSS", r.inss], ["Imposto de Renda", r.irrf], ["Outros descontos", r.outros], ["Salário líquido", r.liquido, 1]]);
    },
    reserva: function () {
      var g = num("gasto");
      if (!g) return null;
      var r = reserva(g, num("mesesReserva") || 6, num("guardado"), num("aporte"));
      var prazo = r.falta === 0 ? "Sua reserva já chegou à meta." : r.mesesAteMeta ? "No ritmo informado, faltam " + r.mesesAteMeta + (r.mesesAteMeta === 1 ? " mês." : " meses.") : "Informe quanto pode guardar por mês para ver o prazo.";
      return linhas([["Meta da reserva", r.meta], ["Quanto falta", r.falta, 1]]) + '<p class="note">' + prazo + "</p>";
    },
  };
  telas.ferias = function () {
    var s = num("salario");
    if (!s) return null;
    var r = ferias(s, num("media"), Math.floor(num("faltas")), document.getElementById("vender").value === "1", num("dependentes"));
    if (!r.direito) return '<p class="note">Com mais de 32 faltas sem justificativa, a CLT não prevê férias nesse período.</p>';
    var itens = [["Férias de " + r.gozo + " dias", r.ferias], ["Um terço das férias", r.terco]];
    if (r.vendidos) itens.push(["Venda de " + r.vendidos + " dias, com o terço", r.abono]);
    return linhas(itens.concat([["INSS", r.inss], ["Imposto de Renda", r.irrf], ["Total líquido das férias", r.liquido, 1]]));
  };
  telas.rescisao = function () {
    var s = num("salario"), tipo = document.getElementById("tipo").value;
    if (!s) return null;
    var r = rescisao({ salario: s, admissao: document.getElementById("admissao").value, saida: document.getElementById("saida").value, tipo: tipo,
      avisoIndenizado: document.getElementById("aviso").value === "1", vencidas: Math.floor(num("vencidas")), fgts: num("fgts"), adiantamento: num("adiantamento"), dependentes: num("dependentes") });
    if (!r) return '<p class="note">Confira as datas: a saída precisa ser depois da admissão.</p>';
    var itens = [["Saldo de salário (" + r.diasSaldo + (r.diasSaldo === 1 ? " dia)" : " dias)"), r.saldo]];
    if (r.aviso) itens.push(["Aviso prévio indenizado (" + (tipo === "acordo" ? "metade de " + (30 + 3 * Math.min(20, r.anos)) : r.diasAviso) + " dias)", r.aviso]);
    if (r.avos13) itens.push(["13º proporcional (" + r.avos13 + "/12)", r.decimo]);
    if (r.vencidas) itens.push(["Férias vencidas com o terço", r.vencidas]);
    if (r.avosFerias) itens.push(["Férias proporcionais (" + r.avosFerias + "/12) com o terço", r.proporcionais]);
    if (r.multa) itens.push(["Multa de " + r.percMulta + "% do FGTS", r.multa]);
    itens.push(["INSS", r.inss], ["Imposto de Renda", r.irrf]);
    if (r.adiantamento) itens.push(["Adiantamento do 13º já recebido", r.adiantamento]);
    itens.push(["Total líquido estimado", r.liquido, 1]);
    var notas = { sem: "Você também pode sacar todo o FGTS e pedir o seguro-desemprego, se cumprir os requisitos.", acordo: "No acordo você saca até 80% do FGTS e não tem seguro-desemprego.", pedido: "Quem pede demissão não saca o FGTS nem recebe seguro-desemprego. Se não cumprir o aviso, a empresa pode descontar até um salário.", justa: "Na justa causa a lei não paga 13º nem férias proporcionais. Há decisões do TST que garantem as férias proporcionais; vale consultar o sindicato." };
    var fgts = (tipo === "sem" || tipo === "acordo") && !num("fgts") ? " Informe o saldo do FGTS para estimar a multa." : "";
    return linhas(itens) + '<p class="note">' + notas[tipo] + fgts + "</p>";
  };
  telas.horas = function () {
    var s = num("salario");
    if (!s) return null;
    var r = horasExtras(s, num("jornada") || 220, num("horas"), parseFloat(document.getElementById("adicional").value));
    return linhas([["Sua hora normal", r.hora], ["Sua hora extra", r.extra], ["Total das horas extras", r.total, 1]]);
  };
  telas.reforma = function () {
    var v = num("valor");
    if (!v) return null;
    var incluso = document.getElementById("incluso").value === "sim", red = parseFloat(document.getElementById("reducao").value) || 0;
    var r = reforma(v, incluso, num("cbs"), num("ibs"), red);
    var pct = function (x) { return x.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%"; };
    var teste = document.getElementById("cenario").value === "2026";
    return linhas([["Preço sem os impostos", r.semImposto], ["CBS (federal)", r.cbs], ["IBS (estados e municípios)", r.ibs], ["Total de imposto", r.imposto], ["Preço final ao cliente", r.comImposto, 1]]) +
      '<p class="note">Alíquota somada de ' + pct(r.aliquotaEfetiva) + ' sobre o preço sem imposto. Do preço final, ' + pct(r.parteDoPreco) + ' são CBS e IBS.' +
      (teste ? ' Em 2026 os valores aparecem na nota, mas não são pagos à parte: servem de teste e são abatidos do PIS e da Cofins.' : ' As alíquotas do sistema completo ainda não foram fixadas: este número é uma simulação.') + '</p>';
  };
  var cenarios = { "2026": [0.9, 0.1], "2033": [8.8, 17.7] };
  document.addEventListener("change", function (e) {
    if (!e.target || e.target.id !== "cenario") return;
    var c = cenarios[e.target.value]; if (!c) return;
    document.getElementById("cbs").value = c[0]; document.getElementById("ibs").value = c[1];
  });
  telas.orcamento = function () {
    var v = num("renda");
    if (!v) return null;
    var r = orcamento(v);
    return linhas([["50% para o essencial", r.essenciais], ["30% para o que você quer", r.desejos], ["20% para o futuro", r.futuro]]);
  };
  telas.parcelar = function () {
    var v = num("vista"), p = num("parcela"), n = Math.floor(num("vezes"));
    if (!v || !p || !n) return null;
    var r = parcelamento(v, p, n);
    var taxa = r.taxa.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    var txt = r.juros > 0 ? "Esse parcelamento embute cerca de " + taxa + "% de juros ao mês. Compare com o que o seu dinheiro renderia guardado." : "Não há juros: o total parcelado não passa do preço à vista.";
    return linhas([["Total parcelado", r.total], [r.juros > 0 ? "Juros pagos" : "Economia ou diferença", Math.abs(r.juros), 1]]) + '<p class="note">' + txt + "</p>";
  };
  telas.juros = function () {
    var c = num("inicial"), a = num("aporte"), t = num("taxa"), p = num("prazo");
    if (!(c || a) || !p) return null;
    var emAnos = document.getElementById("unidadePrazo").value === "anos";
    var meses = Math.min(1200, Math.round(emAnos ? p * 12 : p));
    var r = jurosCompostos(c, a, t, document.getElementById("unidadeTaxa").value === "ano", meses);
    var pct = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 4 }); };
    var tabela = r.anos.length > 1 ? '<table><thead><tr><th>Período</th><th>Investido</th><th>Total</th></tr></thead><tbody>' + r.anos.map(function (x) {
      var rot = x.mes % 12 === 0 ? (x.mes / 12) + (x.mes === 12 ? " ano" : " anos") : x.mes + (x.mes === 1 ? " mês" : " meses");
      return "<tr><td>" + rot + "</td><td>" + brl(x.investido) + "</td><td>" + brl(x.total) + "</td></tr>";
    }).join("") + "</tbody></table>" : "";
    return linhas([["Total investido", r.investido], ["Juros ganhos", r.juros], ["Valor final estimado", r.total, 1]]) +
      '<p class="note">Taxa usada: ' + pct(r.taxaMensal) + "% ao mês, em " + meses + (meses === 1 ? " mês" : " meses") + ". É uma estimativa sem Imposto de Renda e taxas.</p>" + tabela;
  };
  telas.rende = function () {
    var c = num("inicial"), a = num("aporte"), meses = Math.min(600, Math.round(num("meses")));
    if (!(c || a) || !meses) return null;
    // O padrão só vale para campo vazio: um 0 digitado de propósito continua 0.
    var v = function (id, d) { var el = document.getElementById(id); return el && String(el.value).trim() !== "" ? num(id) : d; };
    var pCdb = v("pctCdb", 100), pLci = v("pctLci", 90);
    var r = quantoRende({ inicial: c, aporte: a, meses: meses, selic: v("selic", 13.75), tr: num("tr"), pctCdb: pCdb, pctLci: pLci });
    var nomes = { poupanca: "Poupança", cdb: "CDB (" + pCdb.toLocaleString("pt-BR") + "% do CDI)", lci: "LCI ou LCA (" + pLci.toLocaleString("pt-BR") + "% do CDI)" };
    var ordem = ["poupanca", "cdb", "lci"].sort(function (x, y) { return r[y].liquido - r[x].liquido; });
    var pct = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }); };
    var tabela = '<table><thead><tr><th>Opção</th><th>Imposto</th><th>Você recebe</th></tr></thead><tbody>' + ordem.map(function (k, j) {
      return "<tr><td>" + (j === 0 ? "<b>" + nomes[k] + "</b>" : nomes[k]) + "</td><td>" + brl(r[k].ir) + "</td><td>" + (j === 0 ? "<b>" + brl(r[k].liquido) + "</b>" : brl(r[k].liquido)) + "</td></tr>";
    }).join("") + "</tbody></table>";
    var melhor = r[ordem[0]];
    return linhas([["Total que você vai guardar", r.investido], ["Ganho líquido na melhor opção", melhor.ganho], ["Melhor opção: " + nomes[ordem[0]], melhor.liquido, 1]]) + tabela +
      '<p class="note">Em ' + meses + (meses === 1 ? " mês" : " meses") + ", com CDI estimado em " + pct(r.cdi) + "% ao ano. Poupança rendendo " + pct(r.poupanca.taxaMensal) + "% ao mês. No CDB, o Imposto de Renda do valor inicial fica em " + pct(r.aliquotaInicial) + "%; cada depósito mensal paga conforme o tempo que ficou aplicado. É uma estimativa: taxas mudam e não há garantia de rendimento.</p>";
  };
  telas.dividas = function () {
    var dividas = [];
    for (var i = 1; i <= 6; i++) {
      var el = document.getElementById("saldo" + i);
      if (!el || !num("saldo" + i)) continue;
      dividas.push({ nome: document.getElementById("nome" + i).value.trim().slice(0, 40), saldo: num("saldo" + i), juros: num("juros" + i), minimo: num("minimo" + i) });
    }
    if (!dividas.length) return null;
    var extra = num("extra"), av = quitarDividas({ dividas: dividas, extra: extra, metodo: "avalanche" }), bo = quitarDividas({ dividas: dividas, extra: extra, metodo: "bola" });
    if (av.impossivel) return '<p class="note">Com ' + brl(av.orcamento) + " por mês, as dívidas não acabam em 50 anos: o pagamento não cobre os juros. Aumente o valor extra, confira os pagamentos mínimos ou procure renegociar os juros com o credor.</p>";
    var esc = function (t) { return t.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var tempo = function (m) { var a = Math.floor(m / 12), r = m % 12; return (a ? a + (a === 1 ? " ano" : " anos") : "") + (a && r ? " e " : "") + (r ? r + (r === 1 ? " mês" : " meses") : ""); };
    var melhor = bo.juros < av.juros - 0.005 ? bo : av, nomeMelhor = melhor === av ? "Avalanche" : "Bola de neve";
    var tabela = '<table><thead><tr><th>Método</th><th>Prazo</th><th>Juros pagos</th></tr></thead><tbody>' +
      "<tr><td>Avalanche: maiores juros primeiro</td><td>" + tempo(av.meses) + "</td><td>" + brl(av.juros) + "</td></tr>" +
      "<tr><td>Bola de neve: menor dívida primeiro</td><td>" + tempo(bo.meses) + "</td><td>" + brl(bo.juros) + "</td></tr></tbody></table>";
    var ordem = '<p class="note"><b>Ordem no método ' + nomeMelhor.toLowerCase() + ":</b></p><ol>" + melhor.ordem.map(function (d) { return "<li>" + esc(d.nome) + ": quitada no mês " + d.mes + "</li>"; }).join("") + "</ol>";
    var dif = cents(Math.abs(av.juros - bo.juros));
    var txt = dif < 0.01 ? "Aqui os dois métodos dão o mesmo resultado." : melhor === av ? "A avalanche economiza " + brl(dif) + " em juros. A bola de neve quita a primeira dívida mais cedo, o que ajuda a manter o ânimo." : "Aqui a bola de neve sai " + brl(dif) + " mais barata em juros e ainda quita a primeira dívida mais cedo.";
    return linhas([["Você vai pagar por mês", melhor.orcamento], ["Juros até quitar tudo", melhor.juros]]) +
      '<div class="line total"><span>Livre das dívidas em</span><b>' + tempo(melhor.meses) + "</b></div>" +
      tabela + ordem + '<p class="note">' + txt + " É uma estimativa: considera juros fixos e pagamentos em dia, sem multas, tarifas, IOF ou renegociação.</p>";
  };
  telas.rotativo = function () {
    var f = num("fatura");
    if (!f) return null;
    var r = rotativo({ fatura: f, pago: num("pago"), taxaRotativo: num("taxaRot"), taxaParcelado: num("taxaParc"), parcelas: Math.min(24, Math.floor(num("parcelas")) || 12) });
    if (!r.saldo) return '<p class="note">Você vai pagar a fatura inteira, então não entra nada no rotativo e não há juros. Continue assim!</p>';
    var pct = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }); };
    var teto = r.teto ? '<p class="note"><b>Aqui entra o teto:</b> pelas parcelas e taxas informadas, os juros passariam de ' + brl(r.limiteJuros) + ". Pela lei, juros e encargos somados não podem passar do valor original da dívida, então a calculadora limitou a conta a esse valor. Se o banco cobrar mais, reclame no SAC, na ouvidoria e no Procon.</p>" : "";
    return linhas([["Vai para o rotativo", r.saldo], ["Juros de 1 mês no rotativo", r.jurosRotativo], ["Fica para a próxima fatura", r.proximaFatura, 1]]) +
      '<p class="note">Uma taxa de ' + pct(num("taxaRot")) + "% ao mês equivale a cerca de " + pct(r.taxaAnual) + "% ao ano. O rotativo só pode durar até a fatura seguinte: se não der para pagar tudo nela, o banco pode oferecer um parcelamento.</p>" +
      "<h3>Se parcelar na fatura seguinte</h3>" +
      linhas([[r.parcelas + "x de", r.parcela], ["Juros do rotativo e do parcelamento", r.jurosTotal], ["Total pago pela dívida", r.totalPago, 1]]) + teto +
      '<p class="note">É uma estimativa com juros fixos e pagamentos em dia. Não inclui IOF, multa, juros de atraso nem compras novas. Confira as taxas e o Custo Efetivo Total (CET) na sua fatura.</p>';
  };
  telas.conta = function () {
    var total = num("total"), pessoas = Math.floor(num("pessoas"));
    if (!total || !pessoas) return null;
    var campoTaxa = document.getElementById("taxa"), taxa = campoTaxa && campoTaxa.value !== "" ? num("taxa") : 10;
    if (num("extra") > total) return '<p class="note">Os itens à parte não podem passar do valor da conta. O valor da conta é a soma de tudo, incluindo esses itens.</p>';
    var r = dividirConta({ total: total, taxa: taxa, pessoas: pessoas, extra: num("extra"), quemExtra: num("quemExtra") });
    var pct = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }); };
    var partes = r.grupos.map(function (g) {
      var um = g.qtd === 1, quem = r.quemExtra ? (g.extra ? "" : " não") + (um ? " consumiu" : " consumiram") + " os itens à parte" : "";
      var rot = g.qtd + (um ? " pessoa" : " pessoas") + (quem ? " que" + quem : "") + (um ? " paga" : " pagam");
      return '<div class="line total"><span>' + rot + "</span><b>" + brl(g.valor) + "</b></div>";
    }).join("");
    var tipos = r.grupos.reduce(function (a, g) { a[g.extra] = 1; return a; }, {});
    var centavos = r.grupos.length > Object.keys(tipos).length ? '<p class="note">A diferença de 1 centavo entre algumas pessoas é para a soma fechar exatamente o valor da conta.</p>' : "";
    return linhas([["Valor da conta", r.conta], ["Taxa de serviço (" + pct(taxa) + "%)", r.taxa], ["Total a pagar", r.total, 1]]) +
      "<h3>Quanto cada um paga</h3>" + partes + centavos +
      '<p class="note">A taxa de serviço foi dividida na mesma proporção do que cada um consumiu. Confira o total com o valor impresso na conta antes de pagar.</p>';
  };
  telas.km = function () {
    var km = num("km"), consumo = num("consumo"), preco = num("preco");
    if (!km || !consumo || !preco) return null;
    var r = custoKm({ km: km, consumo: consumo, preco: preco, anuais: num("anuais"), manutencao: num("manutencao"), mensais: num("mensais"), valorCarro: num("valorCarro"), desvalorizacao: num("desvalorizacao") });
    var real = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 3 }); };
    var itens = [["Combustível (" + r.litros.toLocaleString("pt-BR") + " litros)", r.combustivelMes]];
    if (r.documentosMes) itens.push(["IPVA, seguro e licenciamento", r.documentosMes]);
    if (r.manutencaoMes) itens.push(["Manutenção", r.manutencaoMes]);
    if (r.desvalorizacaoMes) itens.push(["Desvalorização do carro", r.desvalorizacaoMes]);
    if (r.outrosMes) itens.push(["Estacionamento, pedágio e outros", r.outrosMes]);
    itens.push(["Custo total por mês", r.totalMes, 1]);
    return '<div class="line total"><span>Custo por km</span><b>' + real(r.porKm) + "</b></div>" +
      '<div class="line"><span>Só o combustível, por km</span><b>' + real(r.combustivelKm) + "</b></div>" +
      '<div class="line"><span>Cada 100 km rodados</span><b>' + brl(r.cemKm) + "</b></div>" +
      "<h3>Quanto o carro custa por mês</h3>" + linhas(itens) +
      '<div class="line"><span>Custo por ano</span><b>' + brl(r.totalAno) + "</b></div>" +
      '<p class="note">É uma estimativa com os valores que você informou. O consumo real muda com o trânsito, a estrada e o jeito de dirigir.</p>';
  };
  telas.hora = function () {
    var opt = function (id, d) { var el = document.getElementById(id); var v = el && el.value !== "" ? parseFloat(el.value) : NaN; return isFinite(v) ? Math.max(0, v) : d; };
    var ex = document.getElementById("extras");
    var r = valorHora({ ganho: num("ganho"), custos: num("custos"), horasDia: opt("horasDia", 8), diasSemana: opt("diasSemana", 5), semanasFolga: opt("folga", 4),
      naoCobrado: opt("naoCobrado", 25), imposto: num("imposto"), margem: num("margem"), extras: ex ? ex.checked : true });
    if (!r) return num("ganho") > 0 ? '<p class="note">Com essas horas, dias e folgas não sobra nenhuma hora para cobrar. Revise esses campos.</p>' : null;
    var h = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }); };
    var partes = [["Para você", r.horaVoce], ["Custos do trabalho", r.horaCustos]];
    if (r.horaMargem) partes.push(["Margem de segurança", r.horaMargem]);
    if (r.horaImposto) partes.push(["Impostos", r.horaImposto]);
    return '<div class="line total"><span>Cobre no mínimo por hora</span><b>' + brl(r.hora) + "</b></div>" +
      linhas([["Valor de um dia de trabalho", r.dia], ["Quanto faturar por mês", r.faturarMes], ["Quanto faturar por ano", r.faturarAno]]) +
      '<p class="note">Isso considera cerca de ' + h(r.horasMes) + " horas cobradas por mês (" + h(r.horasAno) + " no ano). O resto do tempo vai para folgas e tarefas que ninguém paga.</p>" +
      "<h3>Para onde vai cada hora cobrada</h3>" + linhas(partes) +
      '<p class="note">É uma estimativa com os números que você informou. Ela mostra o mínimo para fechar a sua conta, não o preço do mercado: pesquise quanto outros profissionais da sua área cobram. O imposto muda conforme o regime (MEI, Simples, autônomo): confirme com um contador.</p>';
  };
  telas.notas = function () {
    var raw = function (id) { var el = document.getElementById(id); if (!el || el.value.trim() === "") return undefined; var v = parseFloat(el.value.replace(",", ".")); return isFinite(v) ? v : undefined; };
    var notas = [];
    for (var i = 1; i <= 8; i++) notas.push({ nota: raw("nota" + i), peso: raw("peso" + i) });
    var r = mediaNotas({ notas: notas, aprovacao: raw("aprovacao"), maxima: raw("maxima"), exameMinima: raw("exameMinima"), pesoExame: raw("pesoExame") });
    if (!r) return null;
    if (r.erro === "maxima") return '<p class="note">Alguma nota passou de 10. Se a sua faculdade usa outra escala (de 0 a 100, por exemplo), informe a nota máxima em "Minhas notas não vão de 0 a 10" e calcule de novo.</p>';
    var n = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }); };
    var linha = function (rot, val, total) { return '<div class="line' + (total ? " total" : "") + '"><span>' + rot + "</span><b>" + val + "</b></div>"; };
    var aval = function (k) { return k === 1 ? "1 avaliação" : k + " avaliações"; };
    var html = r.media !== null ? linha(r.faltam ? "Sua média até agora" : "Sua média", n(r.media), r.faltam === 0) : "";
    if (r.faltam) {
      html += linha(r.faltam === 1 ? "Nota que você precisa na avaliação que falta" : "Média que você precisa nas " + aval(r.faltam) + " que faltam", r.situacao === "impossivel" ? "acima de " + n(r.maxima) : n(r.precisa), 1);
      html += '<p class="note">' + (r.situacao === "garantido" ? "Boa notícia: mesmo tirando zero no que falta, você já chega à média " + n(r.aprovacao) + ". Continue estudando para garantir uma nota melhor." :
        r.situacao === "impossivel" ? "Mesmo tirando " + n(r.maxima) + " em tudo, a média chega a " + n(r.melhorPossivel) + ", abaixo de " + n(r.aprovacao) + ". Veja se a sua faculdade tem exame final, recuperação ou trabalho extra e converse com o professor." :
        "Para fechar com média " + n(r.aprovacao) + ", tire pelo menos " + n(r.precisa) + (r.faltam === 1 ? " na avaliação que falta." : " de média, levando em conta o peso de cada uma.")) + "</p>";
    } else if (r.situacao === "aprovado") {
      html += '<p class="note">Você passou da média ' + n(r.aprovacao) + ". Parabéns! Confira também as faltas: em muitas faculdades elas reprovam mesmo com nota boa.</p>";
    } else {
      html += '<p class="note">A média ficou abaixo de ' + n(r.aprovacao) + ".</p>";
      if (r.exame !== undefined) html += linha("Nota que você precisa no exame final", r.exameSituacao === "impossivel" ? "acima de " + n(r.maxima) : n(r.exame), 1) +
        '<p class="note">Pela regra que você informou: o exame vale ' + r.pesoExame + "% e a média final precisa chegar a " + n(r.exameMinima) + "." + (r.exameSituacao === "impossivel" ? " Mesmo com nota máxima no exame não dá; converse com a coordenação sobre as opções." : "") + "</p>";
      else html += '<p class="note">Se a sua faculdade tem exame final, abra "Minha faculdade tem exame final" e calcule de novo para ver a nota que você precisa.</p>';
    }
    return html + '<p class="note">É uma estimativa. Arredondamento, provas substitutivas e a regra do exame mudam de faculdade para faculdade: confira no regimento ou no plano de ensino.</p>';
  };
  telas.faltas = function () {
    var raw = function (id) { var el = document.getElementById(id); if (!el || el.value.trim() === "") return undefined; var v = parseFloat(el.value.replace(",", ".")); return isFinite(v) ? v : undefined; };
    var r = faltas({ total: raw("total"), porDia: raw("porDia"), faltas: raw("jaTenho"), minimo: raw("minimo") });
    if (!r) return null;
    var n = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }); };
    var linha = function (rot, val, total) { return '<div class="line' + (total ? " total" : "") + '"><span>' + rot + "</span><b>" + val + "</b></div>"; };
    var f = function (k) { return k === 1 ? "1 falta" : k + " faltas"; };
    var d = function (k) { return k === 1 ? "1 dia" : k + " dias"; };
    var html = linha("Máximo de faltas na disciplina", f(r.limite) + (r.porDia > 1 ? " (" + d(r.limiteDias) + " de aula)" : "")) +
      linha("Faltas que você já tem", f(r.faltas)) +
      linha("Faltas que ainda pode ter", r.situacao === "reprovado" ? "nenhuma" : f(r.resta) + (r.porDia > 1 ? " (" + d(r.restaDias) + " inteiros)" : ""), 1) +
      linha("Sua frequência se não faltar mais", n(r.frequencia) + "%");
    html += '<p class="note">' + (r.situacao === "reprovado" ? "Você passou do limite: com " + f(r.faltas) + " a frequência fica abaixo de " + n(r.minimo) + "%, e isso reprova mesmo com nota boa. Procure a secretaria ou a coordenação para saber se há como compensar alguma ausência, como os exercícios domiciliares em caso de doença." :
      r.situacao === "limite" ? "Atenção: você está exatamente no limite. Mais uma falta e a frequência fica abaixo de " + n(r.minimo) + "%." :
      r.situacao === "quase" ? "Cuidado: as faltas que sobram não chegam a um dia inteiro de aula (cada dia conta " + f(r.porDia) + "). Faltar mais um dia já passa do limite." :
      "Você já usou " + r.usado + "% das faltas permitidas. Guarde as que sobram para imprevistos, como uma doença.") + "</p>";
    return html + '<p class="note">É uma estimativa. A conta usa a parte inteira de ' + n(100 - r.minimo) + '% das aulas. Confira no plano de ensino o total de aulas e como a sua faculdade conta as faltas (por aula ou por dia).</p>';
  };
  telas.agua = function () {
    var val = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
    var sexo = val("sexo");
    if (!sexo) return null;
    var r = agua({ sexo: sexo, faixa: val("faixa"), fase: val("fase"), peso: num("peso") });
    var l = function (ml) { return (ml / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + "\u00a0L"; };
    var linha = function (rot, v, total) { return '<div class="line' + (total ? " total" : "") + '"><span>' + rot + "</span><b>" + v + "</b></div>"; };
    var html = linha("Água total do dia", l(r.total)) +
      linha("Vem da comida (uns 20%)", l(r.comida)) +
      linha("Para beber no dia", l(r.bebidas), 1) +
      linha("Em copos de 250 mL", r.copos + "\u00a0copos") +
      linha("Em garrafinhas de 500 mL", r.garrafas.toLocaleString("pt-BR") + "\u00a0" + (r.garrafas === 1 ? "garrafinha" : "garrafinhas"));
    if (r.porPeso) html += linha("Regra popular: 35 mL por kg", l(r.porPeso));
    if (r.fase) html += '<p class="note">' + (r.fase === "gestante" ? "Na gravidez, a referência soma 300 mL ao valor de uma mulher que não está grávida." : "Amamentando, a referência soma 700 mL ao valor de uma mulher que não está amamentando.") + "</p>";
    if (r.porPeso && Math.abs(r.porPeso - r.bebidas) >= 500) html += '<p class="note">A regra dos 35 mL por kg dá ' + l(r.porPeso) + ", bem diferente da referência. Ela é só um atalho popular, não uma recomendação oficial; use a referência acima como ponto de partida.</p>";
    html += '<p class="note">Contam água, chás, sucos, leite e outras bebidas. Em dia quente, com treino ou muito suor, você precisa de mais: beba aos poucos ao longo do dia, sem esperar a sede apertar. Urina amarelo-clara é um bom sinal.</p>';
    return html + '<p class="note">É uma estimativa para pessoas saudáveis, com base na referência da autoridade europeia de segurança alimentar (EFSA), e não substitui orientação médica. Quem tem doença nos rins, no coração ou recebeu ordem de limitar líquidos deve seguir o que o médico disse.</p>';
  };
  telas.mei = function () {
    var val = function (id, d) { var el = document.getElementById(id); return el ? el.value : d; };
    var prev = document.getElementById("previsto");
    var previsto = prev && prev.value !== "" && isFinite(parseFloat(prev.value)) ? Math.max(0, parseFloat(prev.value)) : null;
    var r = mei({ atividade: val("atividade", "comercio"), inicio: parseInt(val("inicio", "1"), 10), ate: parseInt(val("ateMes", "1"), 10), faturado: num("faturado"), previsto: previsto });
    var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    var inicio = parseInt(val("inicio", "1"), 10) || 1;
    var pct = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"; };
    var html = '<div class="line total"><span>DAS por mês em 2026</span><b>' + brl(r.das) + "</b></div>" +
      linhas([["DAS no ano (" + r.mesesAtivos + (r.mesesAtivos === 1 ? " mês)" : " meses)"), r.dasAno], ["Seu limite de faturamento em 2026", r.limite], ["Você já faturou", r.faturado]]) +
      '<div class="line"><span>Parte do limite já usada</span><b>' + pct(r.usado) + "</b></div>" +
      linhas([["Ainda pode faturar no ano", r.resta]]);
    if (r.mesesRestantes && r.resta) html += linhas([["Média por mês até dezembro, sem passar do limite", r.porMes]]);
    if (inicio > 1) html += '<p class="note">Como o MEI foi aberto em ' + MESES[inicio - 1] + ", o limite é proporcional: R$ 6.750 por mês, de " + MESES[inicio - 1] + " a dezembro.</p>";
    if (r.mesesRestantes) {
      html += "<h3>Se continuar assim até dezembro</h3>" +
        linhas([["Faturamento por mês daqui para frente", r.previsto], ["Faturamento previsto no ano", r.projecao, true]]);
    }
    var ja = r.agora === r.situacao;
    if (r.situacao === "dentro") {
      html += '<p class="note"><b>Dentro do limite.</b> ' + (r.mesesRestantes ? "Nesse ritmo, o ano fecha abaixo de " + brl(r.limite) + "." : "O ano fechou abaixo de " + brl(r.limite) + ".") + "</p>";
    } else if (r.situacao === "ate20") {
      html += '<p class="note"><b>' + (ja ? "Você já passou do limite" : "Atenção: nesse ritmo, você passa do limite") + " em até 20%</b> (" + brl(r.excesso) + " a mais). Você deixa de ser MEI em 1º de janeiro de 2027 e paga imposto sobre o valor que passou, junto com o DAS de janeiro. Avise a Receita até o último dia útil do mês seguinte ao que passou do limite.</p>";
    } else {
      html += '<p class="note"><b>' + (ja ? "Você já passou do limite" : "Cuidado: nesse ritmo, você passa do limite") + " em mais de 20%</b> (acima de " + brl(r.limite20) + "). Nesse caso a empresa deixa de ser MEI desde " + (inicio > 1 ? "a abertura" : "1º de janeiro de 2026") + " e paga os impostos de microempresa desse período. Fale com um contador o quanto antes.</p>";
    }
    return html + '<p class="note">É uma estimativa com as regras de 2026 e os números que você informou. O DAS vence todo dia 20. Confira sua situação no Portal do Empreendedor e, na dúvida, fale com um contador.</p>';
  };
  telas.imovel = function () {
    var opt = function (id, d) { var el = document.getElementById(id); var v = el && el.value !== "" ? parseFloat(el.value) : NaN; return isFinite(v) ? Math.min(1000, Math.max(0, v)) : d; };
    var sistema = document.getElementById("sistema");
    var r = alugarFinanciar({ valor: num("valor"), entrada: num("entrada"), aluguel: num("aluguel"), jurosAno: Math.min(1000, num("juros")), anos: Math.min(50, num("anos")),
      sistema: sistema ? sistema.value : "sac", custos: num("custos"), rendAno: opt("rendimento", 7), valAno: opt("valorizacao", 4), reajAno: opt("reajuste", 4) });
    if (!r) return null;
    var titulo = r.melhor === "financiar" ? "Financiar deixa você com mais patrimônio" : r.melhor === "alugar" ? "Alugar e investir deixa você com mais patrimônio" : "Empate: os dois caminhos dão no mesmo";
    var anos = (r.meses / 12).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    return '<div class="line total"><span>' + titulo + "</span><b>" + brl(r.diferenca) + "</b></div>" +
      '<p class="note">Diferença de patrimônio depois de ' + anos + " anos, se quem paga menos por mês investir a diferença.</p>" +
      "<h3>Financiando</h3>" + linhas([["Valor financiado", r.financiado], ["Primeira parcela", r.primeiraParcela], ["Última parcela", r.ultimaParcela], ["Total pago em parcelas", r.totalParcelas], ["Só de juros", r.totalJuros], ["Imóvel valorizado no fim", r.imovelFinal], ["Dinheiro investido no fim", r.investidoCompra], ["Patrimônio no fim", r.patrimonioFinanciar, 1]]) +
      "<h3>Alugando e investindo</h3>" + linhas([["Total pago de aluguel", r.totalAluguel], ["Aluguel no último ano", r.aluguelFinal], ["Patrimônio no fim", r.patrimonioAlugar, 1]]) +
      '<p class="note">O aluguel equivale a ' + r.aluguelAno.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "% do valor do imóvel por ano. É uma estimativa: não inclui seguros obrigatórios do financiamento, taxas do banco, condomínio, IPTU nem manutenção. Valorização, rendimento e reajuste mudam com o tempo. Antes de assinar, peça a simulação oficial ao banco com o CET.</p>";
  };
  telas.combustivel = function () {
    var etanol = num("etanol"), gasolina = num("gasolina");
    if (!etanol || !gasolina) return null;
    var r = alcoolGasolina({ etanol: etanol, gasolina: gasolina, consEtanol: num("consEtanol"), consGasolina: num("consGasolina"), km: num("kmMes") });
    var pct = function (v) { return (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"; };
    var real = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 3 }); };
    var titulo = r.melhor === "etanol" ? "Abasteça com etanol" : r.melhor === "gasolina" ? "Abasteça com gasolina" : "Tanto faz: os dois custam o mesmo por km";
    var html = '<div class="line total"><span>' + titulo + "</span><b>" + pct(r.razao) + "</b></div>" +
      '<p class="note">O etanol custa ' + pct(r.razao) + " do preço da gasolina. " + (r.doCarro ? "No seu carro, ele rende " + pct(r.rendimento) + " da gasolina." : "Pela regra dos 70%, ele compensa abaixo de 70%.") + "</p>" +
      '<div class="line"><span>Preço máximo do etanol para compensar</span><b>' + brl(r.limiteEtanol) + "</b></div>";
    if (r.kmEtanol) {
      html += "<h3>Quanto custa cada km</h3>" +
        '<div class="line"><span>Com etanol' + (r.doCarro ? "" : " (estimado)") + "</span><b>" + real(r.kmEtanol) + "</b></div>" +
        '<div class="line"><span>Com gasolina</span><b>' + real(r.kmGasolina) + "</b></div>";
      if (r.mesEtanol) {
        html += "<h3>No mês</h3>" + linhas([["Gastando com etanol", r.mesEtanol], ["Gastando com gasolina", r.mesGasolina]]) +
          (r.economiaMes ? linhas([["Economia escolhendo " + (r.melhor === "etanol" ? "o etanol" : "a gasolina") + ", por mês", r.economiaMes, 1], ["Em um ano", r.economiaAno]]) : "");
      }
    }
    return html + '<p class="note">É uma estimativa. O rendimento real muda com o carro, o trânsito e o jeito de dirigir. Só use etanol se o carro for flex.</p>';
  };
  telas.cartao = function () {
    var fech = num("fechamento"), venc = num("vencimento");
    if (!fech || !venc) return null;
    var hoje = new Date(), hojeIso = hoje.getFullYear() + "-" + String(hoje.getMonth() + 1).padStart(2, "0") + "-" + String(hoje.getDate()).padStart(2, "0");
    var campo = document.getElementById("compra"), compra = campo && /^\d{4}-\d{2}-\d{2}$/.test(campo.value) ? campo.value : hojeIso;
    var r = melhorDiaCartao({ fechamento: fech, vencimento: venc, hoje: hojeIso, compra: compra });
    var data = function (t) { return new Date(t + "T12:00:00Z").toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }); };
    var dias = function (n) { return n === 1 ? "1 dia" : n + " dias"; };
    var linha = function (rot, val, total) { return '<div class="line' + (total ? " total" : "") + '"><span>' + rot + "</span><b>" + val + "</b></div>"; };
    var quando = compra === hojeIso ? "Se comprar hoje" : "Se comprar em " + data(r.compra.compra);
    return linha("Melhor dia de compra", "dia " + r.melhorDia, 1) +
      '<p class="note">A próxima vez é ' + data(r.melhor.compra) + ": a compra só vence em " + data(r.melhor.vencimento) + ", " + dias(r.melhor.dias) + " depois. Evite o dia do fechamento e os dias logo antes dele: aí o prazo cai para cerca de " + dias(r.menorPrazo) + ".</p>" +
      "<h3>" + quando + "</h3>" +
      linha("Entra na fatura que fecha em", data(r.compra.fechamento)) + linha("Você paga em", data(r.compra.vencimento)) + linha("Prazo até pagar", dias(r.compra.dias), 1) +
      '<p class="note">É uma estimativa. Cada banco tem sua regra para compras feitas no próprio dia do fechamento, e o vencimento muda quando cai em fim de semana ou feriado. Confira o "melhor dia de compra" no app do seu cartão.</p>';
  };
  telas.estudos = function () {
    var materias = [];
    for (var i = 1; i <= 8; i++) {
      var nome = document.getElementById("materia" + i), prova = document.getElementById("prova" + i), dif = document.getElementById("dif" + i);
      if (nome && prova) materias.push({ nome: nome.value, prova: prova.value, dificuldade: dif ? Number(dif.value) : 2 });
    }
    var hoje = new Date(), hojeIso = hoje.getFullYear() + "-" + String(hoje.getMonth() + 1).padStart(2, "0") + "-" + String(hoje.getDate()).padStart(2, "0");
    var folgas = [];
    document.querySelectorAll("input[data-folga]:checked").forEach(function (b) { folgas.push(Number(b.dataset.folga)); });
    var r = planoEstudos({ hoje: hojeIso, materias: materias, horasDia: num("horasDia"), folgas: folgas });
    if (!r || (!r.materias.length && !r.ignoradas.length)) return null;
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var data = function (s, longo) { return new Date(s + "T12:00:00Z").toLocaleDateString("pt-BR", longo ? { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" } : { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" }); };
    var tempo = function (min) { var h = Math.floor(min / 60), m = min % 60; return (h ? h + "h" : "") + (m ? (h ? String(m).padStart(2, "0") : m + " min") : ""); };
    var linha = function (rot, val, total) { return '<div class="line' + (total ? " total" : "") + '"><span>' + rot + "</span><b>" + val + "</b></div>"; };
    var aviso = r.ignoradas.length ? '<p class="note">Ficaram de fora porque a data da prova está vazia ou já passou: ' + r.ignoradas.map(esc).join(", ") + ".</p>" : "";
    if (!r.materias.length) return aviso + '<p class="note">Coloque a data de uma prova a partir de amanhã para montar o plano.</p>';
    var html = "<h3>Quanto tempo cada matéria recebe</h3>" + r.materias.map(function (m) {
      return linha(esc(m.nome) + " · prova " + data(m.prova, true), m.minutos ? tempo(m.minutos) + " em " + (m.dias === 1 ? "1 dia" : m.dias + " dias") : "sem tempo");
    }).join("") + aviso;
    var semTempo = r.materias.filter(function (m) { return !m.minutos; });
    if (semTempo.length) html += '<p class="note">Não sobrou tempo para ' + semTempo.map(function (m) { return esc(m.nome); }).join(", ") + ". Aumente as horas por dia ou estude um pouco hoje mesmo.</p>";
    var curtas = r.materias.filter(function (m) { return m.minutos && m.diasAte <= 3; });
    if (curtas.length) html += '<p class="note">A prova de ' + curtas.map(function (m) { return esc(m.nome); }).join(", ") + " está muito perto. Foque no que mais cai e em exercícios de provas antigas.</p>";
    html += '<h3>Seu plano dia a dia</h3><table class="plano"><thead><tr><th>Dia</th><th>O que estudar</th></tr></thead><tbody>' + r.dias.map(function (d) {
      return "<tr><td>" + data(d.data) + "</td><td>" + d.itens.map(function (x) { return (x.revisao ? "<b>Revisão de " + esc(x.materia) + "</b>" : esc(x.materia)) + " · " + tempo(x.minutos); }).join("<br>") + "</td></tr>";
    }).join("") + "</tbody></table>";
    if (r.cortado) html += '<p class="note">O plano mostra só os próximos 120 dias. Monte de novo mais perto das provas mais distantes.</p>';
    html += '<p class="note"><button type="button" class="cta alt" data-imprimir>Imprimir ou salvar em PDF</button></p>';
    return html + '<p class="note">É uma sugestão para começar. Ajuste pelo que você já sabe de cada matéria, pelo conteúdo que vai cair e pelo seu ritmo. Estude em blocos de 25 a 30 minutos com pausas, como no Pomodoro, e use os últimos dias para revisar e fazer exercícios.</p>';
  };
  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest("[data-imprimir]")) window.print();
  });
  var CHAVE = "nyvo.desafio52";
  var lerMarcas = function () { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } };
  var gravar = function (d) { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) {} };
  function resumoDesafio() {
    var boxes = document.querySelectorAll("#semanas input"), soma = 0, feitas = 0;
    boxes.forEach(function (b) { if (b.checked) { soma += parseFloat(b.value); feitas++; } });
    var el = document.getElementById("guardado52");
    if (el) el.textContent = feitas + " de 52 semanas · " + brl(soma) + " guardados";
  }
  telas.desafio = function () {
    var v = num("inicial");
    if (!v) return null;
    var r = desafio52(v), d = lerMarcas(), marcadas = d.inicial === v ? d.marcadas || [] : [];
    var grade = r.semanas.map(function (x, i) {
      return '<label><input type="checkbox" value="' + x + '" data-s="' + (i + 1) + '"' + (marcadas.indexOf(i + 1) >= 0 ? " checked" : "") + "><span>Sem. " + (i + 1) + "</span><b>" + brl(x) + "</b></label>";
    }).join("");
    setTimeout(resumoDesafio, 0);
    return linhas([["Total em 52 semanas", r.total, 1]]) + '<p class="note" id="guardado52"></p><div id="semanas" class="weeks" data-inicial="' + v + '">' + grade + "</div>";
  };
  document.addEventListener("change", function (e) {
    var g = document.getElementById("semanas");
    if (!g || !g.contains(e.target)) return;
    var marcadas = [];
    g.querySelectorAll("input:checked").forEach(function (b) { marcadas.push(Number(b.dataset.s)); });
    gravar({ inicial: Number(g.dataset.inicial), marcadas: marcadas });
    resumoDesafio();
  });
  var CHAVE_RASTREADOR = "nyvo.rastreador";
  telas.rastreador = function () {
    var mes = document.getElementById("mes"), habitos = [];
    for (var i = 1; i <= 8; i++) { var el = document.getElementById("hab" + i); if (el) habitos.push(el.value); }
    var r = rastreador({ mes: mes ? mes.value : "", habitos: habitos, linhas: 8 });
    if (!r) return null;
    try { localStorage.setItem(CHAVE_RASTREADOR, JSON.stringify(habitos.map(function (h) { return String(h).slice(0, 40); }))); } catch (e) {}
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var objetivo = document.getElementById("objetivo"), alvo = objetivo ? objetivo.value.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    var cab = '<th scope="col" class="nome">Hábito</th>' + r.dias.map(function (d) {
      return '<th scope="col"' + (d.fimDeSemana ? ' class="fds"' : "") + "><small>" + d.letra + "</small>" + d.dia + "</th>";
    }).join("") + '<th scope="col" class="soma">Total</th>';
    var corpo = r.habitos.map(function (h) {
      return '<tr><th scope="row" class="nome">' + (h ? esc(h) : '<span class="branco"></span><span class="sr-only">Linha em branco</span>') + "</th>" + r.dias.map(function (d) { return "<td" + (d.fimDeSemana ? ' class="fds"' : "") + "></td>"; }).join("") + '<td class="soma"></td></tr>';
    }).join("");
    var titulo = "Rastreador de hábitos · " + r.nomeMes + " de " + r.ano;
    return '<div class="folha-habitos"><h2 class="folha-titulo">' + titulo + "</h2>" + (alvo ? '<p class="folha-alvo">Objetivo do mês: <b>' + esc(alvo) + "</b></p>" : "") +
      '<div class="grade-rolagem" tabindex="0" role="region" aria-label="' + titulo + '"><table class="rastreador"><thead><tr>' + cab + "</tr></thead><tbody>" + corpo + "</tbody></table></div>" +
      '<p class="folha-rodape">Pinte o quadrinho do dia em que cumpriu o hábito. No fim do mês, some os dias na coluna Total. · Dá Conta: ericksantosdasilva600-creator.github.io/D-Conta</p></div>' +
      '<p class="note"><button type="button" class="cta alt" data-imprimir>Imprimir ou salvar em PDF</button></p>' +
      '<p class="note">A folha sai na horizontal, em uma página A4. Se a impressora cortar as bordas, escolha "Ajustar à página" na janela de impressão.</p>';
  };
  document.addEventListener("DOMContentLoaded", function () {
    var form = document.querySelector('form[data-calc="rastreador"]');
    if (!form) return;
    var mes = document.getElementById("mes"), agora = new Date();
    if (mes && !mes.value) mes.value = agora.getFullYear() + "-" + String(agora.getMonth() + 1).padStart(2, "0");
    var salvos = null;
    try { salvos = JSON.parse(localStorage.getItem(CHAVE_RASTREADOR)); } catch (e) {}
    if (Array.isArray(salvos)) salvos.slice(0, 8).forEach(function (h, i) { var el = document.getElementById("hab" + (i + 1)); if (el && typeof h === "string") el.value = h; });
  });
  var CHAVE_PLANILHA = "nyvo.planilhaGastos";
  var escHtml = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function linhaGasto(g) {
    g = g || {};
    var n = document.querySelectorAll("#gastos .gasto").length + 1;
    var ops = CATEGORIAS_GASTOS.map(function (c) { return '<option' + (g.categoria === c ? " selected" : "") + ">" + c + "</option>"; }).join("");
    var f = document.createElement("fieldset");
    f.className = "divida gasto";
    f.innerHTML = "<legend>Gasto " + n + '</legend><label for="desc' + n + '">O que foi<input id="desc' + n + '" data-campo="descricao" type="text" maxlength="40" autocomplete="off" value="' + escHtml(g.descricao || "") + '"></label>' +
      '<label for="cat' + n + '">Categoria<select id="cat' + n + '" data-campo="categoria"><option value="">Escolha (sem escolha vai para Outros)</option>' + ops + "</select></label>" +
      '<label for="val' + n + '">Valor (R$)<input id="val' + n + '" data-campo="valor" type="number" inputmode="decimal" min="0" step="any" value="' + (g.valor > 0 ? g.valor : "") + '"></label>';
    document.getElementById("gastos").appendChild(f);
    return f;
  }
  function lerPlanilha() {
    var gastos = [];
    document.querySelectorAll("#gastos .gasto").forEach(function (f) {
      var campo = function (k) { var el = f.querySelector('[data-campo="' + k + '"]'); return el ? el.value : ""; };
      var v = parseFloat(campo("valor"));
      gastos.push({ descricao: campo("descricao").replace(/\s+/g, " ").trim().slice(0, 40), categoria: campo("categoria"), valor: isFinite(v) ? Math.min(1e9, Math.max(0, v)) : 0 });
    });
    return { renda: num("renda"), gastos: gastos };
  }
  telas.planilha = function () {
    var d = lerPlanilha(), r = planilhaGastos(d);
    if (!r) return null;
    try { localStorage.setItem(CHAVE_PLANILHA, JSON.stringify(d)); } catch (e) {}
    var html = "";
    if (r.categorias.length) {
      html += "<h3>Para onde foi o dinheiro</h3>" + r.categorias.map(function (c) {
        return '<div class="line"><span>' + c.categoria + " · " + c.parte.toLocaleString("pt-BR") + "%</span><b>" + brl(c.total) + "</b></div>";
      }).join("");
    }
    html += linhas([["Renda do mês", r.renda], ["Total gasto", r.total], [r.saldo < 0 ? "Faltou" : "Sobrou", Math.abs(r.saldo), 1]]);
    if (!r.renda) html += '<p class="note">Informe a renda do mês para ver quanto sobrou.</p>';
    else if (r.saldo < 0) html += '<p class="note">Os gastos passaram a renda em ' + brl(-r.saldo) + ". Comece pela maior categoria da lista: é onde um corte pequeno faz mais diferença. O <a href=\"quitar-dividas.html\">plano para quitar dívidas</a> ajuda se a conta já virou dívida.</p>";
    else html += '<p class="note">Você gastou ' + r.parteRenda.toLocaleString("pt-BR") + "% da renda. Que tal mandar o que sobrou para a <a href=\"reserva-de-emergencia.html\">reserva de emergência</a>? Para dividir a renda do próximo mês, use o <a href=\"orcamento-50-30-20.html\">orçamento 50-30-20</a>.</p>";
    return html + '<p class="note"><button type="button" class="cta alt" data-baixar-csv>Baixar meus gastos (abre no Excel)</button> <button type="button" class="cta alt" data-apagar-planilha>Apagar deste aparelho</button></p>' +
      '<p class="note">Os gastos ficam salvos só neste navegador. Volte quando quiser para continuar anotando.</p>';
  };
  function csvGastos(d) {
    var cel = function (s) { s = String(s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var dinheiro = function (v) { return v.toFixed(2).replace(".", ","); };
    var r = planilhaGastos(d), lin = ["Descrição;Categoria;Valor"];
    d.gastos.forEach(function (g) { if (g.valor > 0) lin.push([cel(g.descricao || "-"), cel(CATEGORIAS_GASTOS.indexOf(g.categoria) >= 0 ? g.categoria : "Outros"), dinheiro(g.valor)].join(";")); });
    if (r) {
      lin.push("", "Resumo;;");
      r.categorias.forEach(function (c) { lin.push(cel(c.categoria) + ";;" + dinheiro(c.total)); });
      lin.push("Renda do mês;;" + dinheiro(r.renda), "Total gasto;;" + dinheiro(r.total), "Saldo;;" + dinheiro(r.saldo));
    }
    return "\ufeff" + lin.join("\r\n") + "\r\n";
  }
  document.addEventListener("click", function (e) {
    var alvo = e.target && e.target.closest ? e.target : null;
    if (!alvo || !document.getElementById("gastos")) return;
    if (alvo.closest("[data-mais-gasto]")) {
      var f = linhaGasto();
      f.querySelector("input").focus();
    } else if (alvo.closest("[data-baixar-csv]")) {
      var blob = new Blob([csvGastos(lerPlanilha())], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "meus-gastos-da-conta.csv";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } else if (alvo.closest("[data-apagar-planilha]")) {
      try { localStorage.removeItem(CHAVE_PLANILHA); } catch (err) {}
      document.getElementById("renda").value = "";
      document.getElementById("gastos").innerHTML = "";
      for (var i = 0; i < 5; i++) linhaGasto();
      document.getElementById("resultado").innerHTML = '<p class="note">Pronto, os gastos foram apagados deste aparelho.</p>';
      document.getElementById("depois").hidden = true;
    }
  });
  document.addEventListener("DOMContentLoaded", function () {
    var lista = document.getElementById("gastos");
    if (!lista) return;
    var d = null;
    try { d = JSON.parse(localStorage.getItem(CHAVE_PLANILHA)); } catch (e) {}
    var salvos = d && Array.isArray(d.gastos) ? d.gastos.slice(0, 200) : [];
    salvos.forEach(function (g) { linhaGasto(g && typeof g === "object" ? g : {}); });
    for (var i = salvos.length; i < 5; i++) linhaGasto();
    if (d && d.renda > 0) document.getElementById("renda").value = d.renda;
    if (salvos.length || (d && d.renda > 0)) setTimeout(function () { document.querySelector('form[data-calc="planilha"]').dispatchEvent(new Event("submit", { cancelable: true })); }, 0);
  });
  var CHAVE_CONTAS_MES = "nyvo.calendarioContas";
  var EXEMPLOS_CONTAS = ["Ex.: aluguel", "Ex.: luz", "Ex.: internet", "Ex.: fatura do cartão", "Ex.: água"];
  function linhaConta(c) {
    c = c || {};
    var n = document.querySelectorAll("#contas .conta").length + 1;
    var f = document.createElement("fieldset");
    f.className = "divida conta";
    f.innerHTML = "<legend>Conta " + n + '</legend><label for="cnome' + n + '">Nome<input id="cnome' + n + '" data-campo="nome" type="text" maxlength="40" autocomplete="off" placeholder="' + (EXEMPLOS_CONTAS[n - 1] || "") + '" value="' + escHtml(c.nome || "") + '"></label>' +
      '<label for="cdia' + n + '">Dia do vencimento<input id="cdia' + n + '" data-campo="dia" type="number" inputmode="numeric" min="1" max="31" step="1" placeholder="1 a 31" value="' + (c.dia >= 1 && c.dia <= 31 ? Math.floor(c.dia) : "") + '"></label>' +
      '<label for="cval' + n + '">Valor (R$, opcional)<input id="cval' + n + '" data-campo="valor" type="number" inputmode="decimal" min="0" step="any" value="' + (c.valor > 0 ? c.valor : "") + '"></label>';
    document.getElementById("contas").appendChild(f);
    return f;
  }
  function lerContasMes() {
    var contas = [];
    document.querySelectorAll("#contas .conta").forEach(function (f) {
      var campo = function (k) { var el = f.querySelector('[data-campo="' + k + '"]'); return el ? el.value : ""; };
      var dia = parseInt(campo("dia"), 10), v = parseFloat(campo("valor")), nome = campo("nome").replace(/\s+/g, " ").trim().slice(0, 40);
      if (!nome && !isFinite(dia) && !(v > 0)) return;
      contas.push({ nome: nome, dia: isFinite(dia) ? dia : 0, valor: isFinite(v) ? Math.min(1e9, Math.max(0, v)) : 0 });
    });
    var mes = document.getElementById("mes");
    return { mes: mes ? mesISO(mes.value) : "", contas: contas };
  }
  telas.contasMes = function () {
    var d = lerContasMes();
    var semDia = d.contas.filter(function (c) { return !c.dia; }).map(function (c) { return c.nome || "a conta de " + brl(c.valor); });
    if (semDia.length) return { erro: "Falta o dia de vencimento de: " + semDia.join(", ") + "." };
    var r = calendarioContas(d);
    if (!r) return { erro: "Escolha o mês e preencha pelo menos uma conta com o dia de vencimento." };
    try { localStorage.setItem(CHAVE_CONTAS_MES, JSON.stringify({ contas: d.contas })); } catch (e) {}
    var titulo = "Contas de " + r.nomeMes + " de " + r.ano;
    var cab = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(function (s) { return '<th scope="col">' + s + "</th>"; }).join("");
    var grade = r.semanas.map(function (sem) {
      return "<tr>" + sem.map(function (c) {
        if (!c) return '<td class="vazio"></td>';
        var itens = c.contas.map(function (x) { return "<li>" + escHtml(x.nome) + (x.valor ? " <b>" + brl(x.valor) + "</b>" : "") + "</li>"; }).join("");
        return "<td" + (c.fimDeSemana ? ' class="fds"' : "") + '><span class="num">' + c.dia + "</span>" + (itens ? "<ul>" + itens + "</ul>" : "") + "</td>";
      }).join("") + "</tr>";
    }).join("");
    var lista = r.contas.map(function (c) {
      return '<tr><td class="ok"><span class="caixa" aria-hidden="true"></span></td><td>' + c.diaReal + " (" + c.semanaCurta + ")" + (c.ajustada ? " *" : "") + "</td><td>" + escHtml(c.nome) + '</td><td class="v">' + (c.valor ? brl(c.valor) : "—") + "</td></tr>";
    }).join("");
    var html = '<div class="folha-contas"><h2 class="folha-titulo">' + titulo + "</h2>" +
      '<div class="grade-rolagem" tabindex="0" role="region" aria-label="Calendário: ' + titulo + '"><table class="cal-contas"><thead><tr>' + cab + "</tr></thead><tbody>" + grade + "</tbody></table></div>" +
      '<table class="lista-contas"><thead><tr><th scope="col">Paga</th><th scope="col">Dia</th><th scope="col">Conta</th><th scope="col" class="v">Valor</th></tr></thead><tbody>' + lista + "</tbody></table>" +
      linhas([["Vence do dia 1 ao 15", r.primeiraQuinzena], ["Vence do dia 16 ao " + r.ultimoDia, r.segundaQuinzena], ["Total das contas do mês", r.total, 1]]) +
      (r.contas.some(function (c) { return c.ajustada; }) ? '<p class="folha-rodape">* Este mês não tem esse dia: a conta foi para o último dia do mês. Confira a data no boleto.</p>' : "") +
      '<p class="folha-rodape">Marque o quadrinho quando pagar. · Dá Conta: ericksantosdasilva600-creator.github.io/D-Conta</p></div>';
    var dicas = [];
    if (r.maiorDia && r.total && r.maiorDia.total >= r.total * 0.4 && r.contas.length > 1) dicas.push("O dia " + r.maiorDia.dia + " concentra " + brl(r.maiorDia.total) + ". Se o salário cai depois disso, pergunte à empresa se dá para mudar o vencimento de alguma conta.");
    if (r.noFimDeSemana) dicas.push((r.noFimDeSemana === 1 ? "1 conta vence" : r.noFimDeSemana + " contas vencem") + " em sábado ou domingo neste mês. Para não arriscar multa, pague na sexta ou confira no boleto se ele aceita o próximo dia útil.");
    if (!r.total) dicas.push("Coloque os valores para ver quanto sai em cada metade do mês.");
    html += dicas.map(function (t) { return '<p class="note">' + t + "</p>"; }).join("");
    html += '<p class="note"><button type="button" class="cta alt" data-imprimir>Imprimir ou salvar em PDF</button> <button type="button" class="cta alt" data-baixar-ics>Colocar na agenda do celular</button> <button type="button" class="cta alt" data-apagar-contas>Apagar deste aparelho</button></p>' +
      '<p class="note">A agenda recebe as contas dos próximos 12 meses, com aviso às 9h da véspera. Abra o arquivo baixado no celular ou importe no Google Agenda. As contas ficam salvas só neste navegador.</p>';
    return html;
  };
  document.addEventListener("click", function (e) {
    var alvo = e.target && e.target.closest ? e.target : null;
    if (!alvo || !document.getElementById("contas")) return;
    if (alvo.closest("[data-mais-conta]")) {
      if (document.querySelectorAll("#contas .conta").length >= 60) return;
      linhaConta().querySelector("input").focus();
    } else if (alvo.closest("[data-baixar-ics]")) {
      var d = lerContasMes(), agora = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
      var ics = icsContas({ mes: d.mes, contas: d.contas, meses: 12, agora: agora });
      if (!ics) return;
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
      a.download = "contas-do-mes-da-conta.ics";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } else if (alvo.closest("[data-apagar-contas]")) {
      try { localStorage.removeItem(CHAVE_CONTAS_MES); } catch (err) {}
      document.getElementById("contas").innerHTML = "";
      for (var i = 0; i < 5; i++) linhaConta();
      document.getElementById("resultado").innerHTML = '<p class="note">Pronto, as contas foram apagadas deste aparelho.</p>';
      document.getElementById("depois").hidden = true;
    }
  });
  document.addEventListener("DOMContentLoaded", function () {
    var lista = document.getElementById("contas");
    if (!lista) return;
    var mes = document.getElementById("mes"), agora = new Date();
    if (mes && !mes.value) mes.value = agora.getFullYear() + "-" + String(agora.getMonth() + 1).padStart(2, "0");
    var d = null;
    try { d = JSON.parse(localStorage.getItem(CHAVE_CONTAS_MES)); } catch (e) {}
    var salvas = d && Array.isArray(d.contas) ? d.contas.slice(0, 60) : [];
    salvas.forEach(function (c) { linhaConta(c && typeof c === "object" ? c : {}); });
    for (var i = salvas.length; i < 5; i++) linhaConta();
    if (salvas.length) setTimeout(function () { document.querySelector('form[data-calc="contasMes"]').dispatchEvent(new Event("submit", { cancelable: true })); }, 0);
  });
  var CHAVE_META = "nyvo.metaFalta";
  // Meses entre este mês e o mês da meta ("AAAA-MM"): o depósito do mês da meta conta.
  var mesesAte = function (alvo, agora) {
    var p = mesISO(alvo).split("-");
    if (p.length !== 2 || !+p[0] || !+p[1]) return null;
    return (+p[0] * 12 + +p[1]) - (agora.getFullYear() * 12 + agora.getMonth() + 1);
  };
  var nomeMes = function (agora, n) { return new Date(agora.getFullYear(), agora.getMonth() + n, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };
  telas.metaFalta = function () {
    var campo = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
    var agora = new Date(), quando = campo("quando");
    var r = metaFalta({ meta: num("valorMeta"), guardado: num("jaTenho"), meses: quando ? mesesAte(quando, agora) : null, aporte: num("porMes"), taxa: num("taxaMes") });
    if (!r) return null;
    var nome = campo("nomeMeta").trim().slice(0, 60);
    try { localStorage.setItem(CHAVE_META, JSON.stringify({ nome: nome, meta: num("valorMeta"), guardado: num("jaTenho"), quando: quando, aporte: num("porMes"), taxa: num("taxaMes") })); } catch (e) {}
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var meses = function (n) { return n === 1 ? "1 mês" : n.toLocaleString("pt-BR") + " meses"; };
    var html = linhas([[nome ? "Meta: " + esc(nome) : "Valor da meta", r.meta], ["Você já tem", r.guardado], ["Quanto falta", r.falta, 1]]);
    html += '<p class="note">Você já percorreu ' + r.progresso + '% do caminho.</p><progress class="barra" max="100" value="' + r.progresso + '" aria-label="Caminho até a meta">' + r.progresso + "%</progress>";
    if (r.falta === 0) return html + '<p class="note">Meta alcançada. Parabéns! Que tal começar a próxima?</p>';
    if (r.meses !== null && r.porMes === null) html += r.meses > 1200 ? '<p class="note">Escolha uma data em até 100 anos.</p>' : '<p class="note">O mês da meta precisa ser depois deste mês. Escolha uma data mais para frente.</p>';
    if (r.porMes !== null) {
      html += "<h3>Para chegar lá em " + nomeMes(agora, r.meses) + "</h3>";
      if (r.porMes === 0) html += '<p class="note">Só com o rendimento informado o que você já tem chega à meta nesse prazo.</p>';
      else {
        html += linhas([["Guardar por mês", r.porMes, 1], ["Ou por semana, mais ou menos", r.porSemana]]);
        html += '<p class="note">São ' + meses(r.meses) + " de depósitos, " + brl(r.depositado) + " ao todo" + (r.rendimento > 0 ? ", e cerca de " + brl(r.rendimento) + " vêm do rendimento." : ".") + "</p>";
      }
    }
    if (r.mesesAteMeta > 0) html += "<h3>Guardando " + brl(num("porMes")) + " por mês</h3>" + '<div class="line total"><span>Você chega lá em</span><b>' + meses(r.mesesAteMeta) + "</b></div>" + '<p class="note">Isso dá ' + nomeMes(agora, r.mesesAteMeta) + ".</p>";
    else if (r.mesesAteMeta === -1) html += '<p class="note">Com esse valor por mês a meta levaria mais de 100 anos. Tente guardar um pouco mais ou rever a meta.</p>';
    if (r.porMes === null && r.mesesAteMeta === null) html += '<p class="note">Informe o mês em que quer chegar lá ou quanto pode guardar por mês para ver o plano.</p>';
    return html + '<p class="note">É uma estimativa com depósito no fim de cada mês' + (num("taxaMes") ? " e rendimento fixo, sem imposto nem taxas. Rendimento não é garantido." : ", sem rendimento.") + " Os dados ficam salvos só neste navegador.</p>" +
      '<p class="note"><button type="button" class="cta alt" data-apagar-meta>Apagar deste aparelho</button></p>';
  };
  document.addEventListener("DOMContentLoaded", function () {
    var form = document.querySelector('form[data-calc="metaFalta"]');
    if (!form) return;
    var q = document.getElementById("quando"), agora = new Date();
    var prox = new Date(agora.getFullYear(), agora.getMonth() + 1, 1);
    q.min = prox.getFullYear() + "-" + String(prox.getMonth() + 1).padStart(2, "0");
    document.addEventListener("click", function (e) {
      if (!e.target || !e.target.closest || !e.target.closest("[data-apagar-meta]")) return;
      try { localStorage.removeItem(CHAVE_META); } catch (err) {}
      form.reset();
      document.getElementById("resultado").hidden = true;
      document.getElementById("depois").hidden = true;
    });
    var d = null;
    try { d = JSON.parse(localStorage.getItem(CHAVE_META)); } catch (e) {}
    if (!d || !d.meta) return;
    document.getElementById("nomeMeta").value = String(d.nome || "").slice(0, 60);
    document.getElementById("valorMeta").value = d.meta;
    if (d.guardado) document.getElementById("jaTenho").value = d.guardado;
    if (d.quando && /^\d{4}-\d{2}$/.test(d.quando)) q.value = d.quando;
    if (d.aporte) document.getElementById("porMes").value = d.aporte;
    if (d.taxa) document.getElementById("taxaMes").value = d.taxa;
    setTimeout(function () { form.dispatchEvent(new Event("submit", { cancelable: true })); }, 0);
  });
  var CHAVE_HABITO = "nyvo.diasSem";
  var NOME_MARCO = { 1: "1 dia", 3: "3 dias", 7: "1 semana", 14: "2 semanas", 30: "1 mês", 60: "2 meses", 90: "3 meses", 180: "6 meses", 365: "1 ano", 730: "2 anos", 1095: "3 anos", 1825: "5 anos" };
  var hojeLocal = function () { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  telas.habito = function () {
    var campo = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
    var inicio = campo("inicio");
    if (!inicio) return null;
    var r = diasSem({ inicio: inicio, hoje: hojeLocal(), gastoDia: num("gastoDia") });
    if (!r) return null;
    if (r.futuro) return '<p class="note">A data de início está no futuro. Escolha hoje ou um dia que já passou.</p>';
    var nome = campo("habito").trim().slice(0, 60);
    try { localStorage.setItem(CHAVE_HABITO, JSON.stringify({ habito: nome, inicio: inicio, gastoDia: num("gastoDia") })); } catch (e) {}
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var linha = function (rot, val, total) { return '<div class="line' + (total ? " total" : "") + '"><span>' + rot + "</span><b>" + val + "</b></div>"; };
    var dias = function (n) { return n === 1 ? "1 dia" : n.toLocaleString("pt-BR") + " dias"; };
    var data = function (s) { return new Date(s + "T12:00:00Z").toLocaleDateString("pt-BR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }); };
    var html = linha(nome ? "Dias sem " + esc(nome) : "Dias sem o mau hábito", dias(r.dias), 1);
    if (r.dias >= 7) html += linha("Em semanas", r.semanas + (r.semanas === 1 ? " semana" : " semanas") + (r.restoDias ? " e " + dias(r.restoDias) : ""));
    html += linha("Desde", data(inicio));
    if (r.proximo) {
      html += linha("Próximo marco", NOME_MARCO[r.proximo] + " em " + data(r.dataProximo));
      html += '<p class="note">' + (r.falta === 1 ? "Falta " : "Faltam ") + dias(r.falta) + ' para o próximo marco.</p><progress class="barra" max="100" value="' + r.progresso + '" aria-label="Caminho até o próximo marco">' + r.progresso + "%</progress>";
    } else html += '<p class="note">Você passou de 5 anos. Que conquista!</p>';
    if (r.marcos.length) html += '<h3>Marcos alcançados</h3><ul class="marcos">' + r.marcos.map(function (m) { return "<li>" + NOME_MARCO[m] + "</li>"; }).join("") + "</ul>";
    else html += '<p class="note">O primeiro dia é o mais importante. Amanhã você alcança o primeiro marco.</p>';
    if (r.porMes) html += "<h3>Dinheiro que ficou no bolso</h3>" + linha("Até hoje", brl(r.economia), 1) + linha("Em 1 mês", brl(r.porMes)) + linha("Em 1 ano", brl(r.porAno)) +
      '<p class="note">Que tal mandar esse dinheiro para uma meta, como a <a href="reserva-de-emergencia.html">reserva de emergência</a>?</p>';
    html += '<p class="note"><button type="button" class="cta alt" data-recomecar>Recaí: recomeçar a contagem hoje</button> <button type="button" class="cta alt" data-apagar-habito>Apagar deste aparelho</button></p>';
    return html + '<p class="note">O contador fica salvo só neste navegador. Volte quando quiser para ver os dias aumentarem.</p>';
  };
  document.addEventListener("click", function (e) {
    var alvo = e.target && e.target.closest ? e.target : null;
    if (!alvo) return;
    var form = document.querySelector('form[data-calc="habito"]');
    if (!form) return;
    if (alvo.closest("[data-recomecar]")) {
      document.getElementById("inicio").value = hojeLocal();
      form.dispatchEvent(new Event("submit", { cancelable: true }));
    } else if (alvo.closest("[data-apagar-habito]")) {
      try { localStorage.removeItem(CHAVE_HABITO); } catch (err) {}
      form.reset();
      var saida = document.getElementById("resultado");
      saida.innerHTML = '<p class="note">Pronto, o contador foi apagado deste aparelho.</p>';
      document.getElementById("depois").hidden = true;
    }
  });
  document.addEventListener("DOMContentLoaded", function () {
    var form = document.querySelector('form[data-calc="habito"]');
    if (!form) return;
    var ini = document.getElementById("inicio");
    ini.max = hojeLocal();
    var d = null;
    try { d = JSON.parse(localStorage.getItem(CHAVE_HABITO)); } catch (e) {}
    if (!d || !d.inicio) return;
    ini.value = d.inicio;
    document.getElementById("habito").value = d.habito || "";
    if (d.gastoDia) document.getElementById("gastoDia").value = d.gastoDia;
    // Espera o envio do formulário ser ligado (logo abaixo) antes de calcular.
    setTimeout(function () { form.dispatchEvent(new Event("submit", { cancelable: true })); }, 0);
  });
  function pomodoro(box) {
    var tempos = { foco: 25, pausa: 5 }, modo = "foco", resta = tempos.foco * 60, fim = 0, rel = null, ciclos = 0;
    var tela = box.querySelector("#tempo"), iniciar = box.querySelector("#iniciar"), info = box.querySelector("#ciclos"), titulo = document.title;
    function bip() { try { var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(); o.connect(a.destination); o.start(); o.stop(a.currentTime + 0.4); } catch (e) {} }
    function mostra() {
      var m = String(Math.floor(resta / 60)).padStart(2, "0"), s = String(resta % 60).padStart(2, "0");
      tela.textContent = m + ":" + s;
      document.title = rel ? m + ":" + s + " · " + (modo === "foco" ? "Foco" : "Pausa") : titulo;
      info.textContent = ciclos === 1 ? "1 ciclo concluído" : ciclos + " ciclos concluídos";
    }
    function para() { clearInterval(rel); rel = null; iniciar.textContent = "Iniciar"; }
    function troca(novo) {
      para(); modo = novo; resta = tempos[novo] * 60;
      box.querySelectorAll("[data-modo]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.modo === novo)); });
      mostra();
    }
    iniciar.addEventListener("click", function () {
      if (rel) { para(); mostra(); return; }
      fim = Date.now() + resta * 1000; iniciar.textContent = "Pausar";
      rel = setInterval(function () {
        resta = Math.max(0, Math.round((fim - Date.now()) / 1000));
        if (resta === 0) { bip(); if (modo === "foco") ciclos++; troca(modo === "foco" ? "pausa" : "foco"); return; }
        mostra();
      }, 250);
      mostra();
    });
    box.querySelector("#zerar").addEventListener("click", function () { troca(modo); });
    box.querySelectorAll("[data-modo]").forEach(function (b) { b.addEventListener("click", function () { troca(b.dataset.modo); }); });
    mostra();
  }
  document.addEventListener("DOMContentLoaded", function () {
    var pomo = document.getElementById("pomodoro");
    if (pomo) pomodoro(pomo);
    var form = document.querySelector("form[data-calc]");
    if (!form) return;
    var saida = document.getElementById("resultado"), acoes = document.getElementById("depois");
    var mesAtual = document.getElementById("ateMes");
    // Mês anterior: o mês atual ainda não acabou e deixaria a média e a projeção baixas demais.
    if (mesAtual && !mesAtual.dataset.fixo) mesAtual.value = String(Math.max(1, new Date().getMonth()));
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var html = telas[form.dataset.calc]();
      var erro = html && typeof html === "object" ? html.erro : "";
      if (erro) html = "";
      saida.hidden = false;
      saida.innerHTML = html || '<p class="note">' + escHtml(erro || "Preencha os campos obrigatórios para calcular.") + "</p>";
      acoes.hidden = !html;
      saida.focus();
    });
  });
})(globalThis);
