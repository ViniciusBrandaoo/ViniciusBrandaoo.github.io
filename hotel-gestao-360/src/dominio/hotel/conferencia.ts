/**
 * Conferência automática do fechamento do hotel.
 *
 * Cruza os relatórios exportados do DataHotel entre si (e com o que o Hotel 360
 * já guarda) e aponta o que não bate: faturado × recebido × caixa × cartões ×
 * a receber das empresas × consumo × café × ocupação × estoque.
 *
 * Tudo em centavos. Funções puras: recebem os dados lidos e devolvem a lista de
 * resultados. Não alteram nada, em nenhum lugar.
 *
 * Cada regra devolve:
 *   OK         — os números batem (dentro da tolerância)
 *   DIVERGENTE — não bate; `esperado`, `encontrado` e `diferenca` dizem quanto
 *   ATENCAO    — não é erro de conta, mas pede olho humano (pendência, saldo negativo)
 */
import { lerValor, normalizarForma, type LinhaBruta } from "./importacao.js";
import { trocasDeApartamento, type VistoApto } from "./trocas.js";

export type Situacao = "OK" | "DIVERGENTE" | "ATENCAO";

export interface Resultado {
  regra: string;
  titulo: string;
  situacao: Situacao;
  esperado?: number;
  encontrado?: number;
  diferenca?: number;
  /** Como mostrar os números: dinheiro (centavos) ou contagem. Padrão: dinheiro. */
  unidade?: "centavos" | "un";
  /** O que a regra comparou (fonte A × fonte B). */
  entre: string;
  detalhes: string[];
}

// ------------------------------------------------------------------ leitura simples

const num = (s: string | undefined): number | null => {
  if (s === undefined) return null;
  const v = lerValor(s.trim());
  return typeof v === "number" && !Number.isNaN(v) ? v : null;
};
const celulas = (linha: string): string[] => linha.split(";").map((c) => c.trim());
const naoVazias = (linha: string): string[] => celulas(linha).filter((c) => c !== "");
const DATA = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const iso = (br: string): string => { const m = DATA.exec(br.trim()); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };
const linhasDe = (t: string): string[] => t.replace(/^﻿/, "").split(/\r?\n/);
const VALOR = /^-?(R\$\s*)?-?\d{1,3}(\.\d{3})*,\d{2}$|^-?(R\$\s*)?-?\d+,\d{2}$/;

export interface PorDia { data: string; valor: number }

/** "Receitas x Despesas": por dia, receitas e despesas. */
export function lerReceitasDespesas(texto: string): { dia: string; receitas: number; despesas: number }[] {
  const out: { dia: string; receitas: number; despesas: number }[] = [];
  for (const l of linhasDe(texto)) {
    const t = naoVazias(l);
    if (t.length >= 3 && DATA.test(t[0]!) && VALOR.test(t[1]!) && VALOR.test(t[2]!)) {
      out.push({ dia: iso(t[0]!), receitas: num(t[1])!, despesas: num(t[2])! });
    }
  }
  return out;
}

/** "Resumo de Faturamento Diário": por dia, consumo, diária, venda de balcão. */
export function lerFaturamentoDiario(texto: string): { dia: string; consumo: number; diaria: number; venda: number; total: number }[] {
  const ls = linhasDe(texto);
  const cab = ls.map(celulas).find((c) => c[0] === "DATA");
  if (!cab) return [];
  const idx = (nome: string) => cab.findIndex((c) => c.toUpperCase().startsWith(nome));
  const [iC, iD, iV, iT] = [idx("CONSUMO"), idx("DI"), idx("VENDA"), idx("TOTAL")];
  const out: { dia: string; consumo: number; diaria: number; venda: number; total: number }[] = [];
  for (const l of ls) {
    const c = celulas(l);
    if (!DATA.test(c[0] ?? "")) continue;
    out.push({ dia: iso(c[0]!), consumo: num(c[iC]) ?? 0, diaria: num(c[iD]) ?? 0, venda: num(c[iV]) ?? 0, total: num(c[iT]) ?? 0 });
  }
  return out;
}

/** "Relatório de Faturamento Analítico": diária por reserva e noite, e os subtotais. */
export function lerFaturamentoAnalitico(texto: string): {
  diarias: { reserva: string; dia: string; valor: number }[];
  subDiaria: number | null; subConsumo: number | null; subVendas: number | null; total: number | null;
} {
  const diarias: { reserva: string; dia: string; valor: number }[] = [];
  const subs: number[] = [];
  let total: number | null = null;
  for (const l of linhasDe(texto)) {
    const t = naoVazias(l);
    if (!t.length) continue;
    if (/^[A-Z]{2,4}\d{5,8}$/.test(t[0]!) && DATA.test(t[1] ?? "") && /^HOSPEDAGEM/i.test(t[2] ?? "")) {
      const v = num(t[t.length - 1]);
      if (v !== null) diarias.push({ reserva: t[0]!, dia: iso(t[1]!), valor: v });
    } else if (/^Sub-Total$/i.test(t[0]!) || (/^Sub-Total$/i.test(t[1] ?? "") && t.length === 3)) {
      const v = num(t[t.length - 1]);
      if (v !== null) subs.push(v);
    } else if (/^Total Geral$/i.test(t[0]!)) {
      total = num(t[t.length - 1]);
    }
  }
  return { diarias, subDiaria: subs[0] ?? null, subConsumo: subs[1] ?? null, subVendas: subs[2] ?? null, total };
}

/** "Créditos e Débitos por Forma de Pagamento": por forma, créditos, débitos e saldo. */
export function lerCreditosDebitos(texto: string): { forma: string; creditos: number; debitos: number; saldo: number }[] {
  const out: { forma: string; creditos: number; debitos: number; saldo: number }[] = [];
  for (const l of linhasDe(texto)) {
    const t = naoVazias(l);
    const n = t.length;
    if (n < 4 || !VALOR.test(t[n - 1]!) || !VALOR.test(t[n - 2]!) || !VALOR.test(t[n - 3]!)) continue;
    if (/^Total/i.test(t[0]!) || /registro/i.test(t[0]!)) continue;
    const forma = t.slice(0, n - 3).join(" ");
    out.push({ forma: normalizarForma(forma) ?? "OUTRO", creditos: num(t[n - 3])!, debitos: num(t[n - 2])!, saldo: num(t[n - 1])! });
  }
  return out;
}

/** Totais de "Total Geral" (consumo por data, contas a receber...): último valor da linha. */
export function lerTotalGeral(texto: string): number | null {
  let v: number | null = null;
  for (const l of linhasDe(texto)) {
    if (!/Total Geral/i.test(l)) continue;
    const vs = naoVazias(l).filter((c) => /^R\$/.test(c));
    if (vs.length) v = num(vs[vs.length - 1]);
  }
  return v;
}

/** "Contas a Receber": os lançamentos em aberto. */
export function lerContasAReceber(texto: string): { lancto: string; vencimento: string; valor: number; descricao: string }[] {
  const out: { lancto: string; vencimento: string; valor: number; descricao: string }[] = [];
  let venc = "";
  for (const l of linhasDe(texto)) {
    const t = naoVazias(l);
    if (t.length === 1 && DATA.test(t[0]!)) { venc = iso(t[0]!); continue; }
    if (t.length >= 4 && /^\d{4,7}$/.test(t[0]!) && DATA.test(t[1]!)) {
      const v = num([...t].reverse().find((c) => /^R\$/.test(c)));
      if (v !== null) out.push({ lancto: t[0]!, vencimento: venc, valor: v, descricao: t.slice(2, -1).join(" ") });
    }
  }
  return out;
}

/** "Relatório Diário (RDS)". */
export function lerRds(texto: string): { ocupados: number; livres: number; reservados: number; governanca: number; bloqueados: number; receitaDiaria: number; receitaConsumo: number; dia?: string } {
  // O RDS separa os apartamentos em Ocupadas, Livres, Reservadas, Governança (em arrumação) e
  // Bloqueadas; o total do hotel é a soma das cinco linhas.
  const r: { ocupados: number; livres: number; reservados: number; governanca: number; bloqueados: number; receitaDiaria: number; receitaConsumo: number; dia?: string } =
    { ocupados: 0, livres: 0, reservados: 0, governanca: 0, bloqueados: 0, receitaDiaria: 0, receitaConsumo: 0 };
  const titulo = /\(RDS\)\s*-\s*(\d{2}\/\d{2}\/\d{4})/.exec(texto.slice(0, 2000));
  if (titulo) r.dia = iso(titulo[1]!);
  for (const l of linhasDe(texto)) {
    const t = naoVazias(l);
    if (t[0] === "Ocupadas") r.ocupados = Number(t[1]);
    else if (t[0] === "Livres") r.livres = Number(t[1]);
    else if (t[0] === "Reservadas") r.reservados = Number(t[1]) || 0;
    else if (/^Governan.a$/i.test(t[0] ?? "")) r.governanca = Number(t[1]) || 0;
    else if (t[0] === "Bloqueadas") r.bloqueados = Number(t[1]);
    else if (/^DI.RIA$/i.test(t[0] ?? "")) r.receitaDiaria = num(t[1]) ?? 0;
    else if (/^CONSUMO$/i.test(t[0] ?? "")) r.receitaConsumo = num(t[1]) ?? 0;
  }
  return r;
}

/** "Mapa de Ocupação Diário": reservas ocupando hoje, com situação de pagamento. */
export function lerMapaOcupacao(texto: string): { apto: string; reserva: string; pago: string }[] {
  const out: { apto: string; reserva: string; pago: string }[] = [];
  for (const l of linhasDe(texto)) {
    const t = naoVazias(l);
    const iCod = t.findIndex((c) => /^[A-Z]{2,4}\d{5,8}$/.test(c));
    if (iCod < 0 || !/^\d{2,4}$/.test(t[0]!)) continue;
    const pago = t.find((c, i) => i > iCod && /^(Sim|N.o|Parcial)$/i.test(c));
    out.push({ apto: t[0]!, reserva: t[iCod]!, pago: pago ?? "" });
  }
  return out;
}

/** "Relatório de Estoque Atual": produtos e saldos. */
export function lerEstoque(texto: string): { codigo: string; descricao: string; saldo: number }[] {
  const out: { codigo: string; descricao: string; saldo: number }[] = [];
  for (const l of linhasDe(texto)) {
    const t = naoVazias(l);
    const iUn = t.findIndex((c) => c === "UN");
    const base = iUn >= 0 ? iUn : t.length;
    const saldoTxt = t[base - 1];
    if (!saldoTxt || !/^-?\d{1,3}(\.\d{3})*$|^-?\d+$/.test(saldoTxt)) continue;
    if (/^Relat|^Data|^C.digo/i.test(t[0]!)) continue;
    const saldo = Number(saldoTxt.replace(/\./g, ""));
    const ehCodigo = /^\d{2}$/.test(t[0]!);
    out.push({ codigo: ehCodigo ? t[0]! : "", descricao: ehCodigo ? t.slice(1, base - 1).join(" ") : "(sem nome)", saldo });
  }
  return out;
}

// ------------------------------------------------------------------ dados de entrada

export interface Reserva {
  codigo: string; checkin: string; checkout: string; apto: string; situacao: string;
  hospedes: number; vrTotal: number; diariaLancada: number; consumo: number; recebido: number;
  hospede?: string;
}
export interface Recebimento { codigo: string; dia: string; forma: string; valor: number; reserva: string; apto: string; pagador: string }
export interface CafeLinha { dia: string; apto: string; adultos: number; criancas: number; tipo: string }

export interface DadosConferencia {
  inicio: string; // AAAA-MM-DD
  fim: string;
  hoje: string;
  reservas: Reserva[];
  recebimentos: Recebimento[];
  receitasDespesas: ReturnType<typeof lerReceitasDespesas>;
  faturamentoDiario: ReturnType<typeof lerFaturamentoDiario>;
  faturamentoAnalitico: ReturnType<typeof lerFaturamentoAnalitico>;
  creditosDebitos: ReturnType<typeof lerCreditosDebitos>;
  contasAReceber: ReturnType<typeof lerContasAReceber>;
  consumoPorDataTotal: number | null;
  vendasItensVenda: number | null;
  rds: ReturnType<typeof lerRds> | null;
  mapa: ReturnType<typeof lerMapaOcupacao>;
  cafe: CafeLinha[];
  apartamentos: { numero: string; situacao: string }[];
  estoque: ReturnType<typeof lerEstoque>;
  /** Entradas do livro-caixa (Movimentação de Caixa), por dia e forma. */
  livroCaixa?: { dia: string; forma: string; valor: number }[];
  /** Quais relatórios foram enviados. Ausente = todos (modo do script). */
  tem?: Partial<Record<Fonte, boolean>>;
  /** Apartamento de cada reserva em cada importação anterior (para achar troca de apartamento). */
  historicoAptos?: VistoApto[];
  /** Saída real informada por reserva (código → AAAA-MM-DD): noites depois dela não precisam de diária. */
  saidasInformadas?: Record<string, string>;
}

/** Transforma as linhas lidas por `lerRelatorioReservasDataHotel` em reservas com valores em centavos. */
export function reservasDeLinhas(linhas: LinhaBruta[]): Reserva[] {
  return linhas.map((l) => ({
    codigo: l.codigo ?? "", checkin: iso(l.checkin ?? ""), checkout: iso(l.checkout ?? ""), apto: l.apartamento ?? "",
    situacao: l.situacao ?? "", hospedes: Number(l.n_hosp ?? 0) || 0, vrTotal: num(l.vr_total) ?? 0,
    diariaLancada: num(l.diarias_lancadas) ?? 0, consumo: num(l.consumos) ?? 0, recebido: num(l.valor_pago) ?? 0,
    ...((l.hospede ?? "").trim() ? { hospede: (l.hospede ?? "").trim() } : {}),
  }));
}
export function recebimentosDeLinhas(linhas: LinhaBruta[]): Recebimento[] {
  return linhas.map((l) => ({
    codigo: l.codigo ?? "", dia: iso(l.data ?? ""), forma: normalizarForma(l.forma ?? "") ?? "OUTRO",
    valor: num(l.valor) ?? 0, reserva: l.reserva ?? "", apto: l.apartamento ?? "", pagador: l.pagador ?? "",
  }));
}

// ------------------------------------------------------------------ regras

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const TOL = 0; // centavos: o hotel trabalha com valor exato

function comparar(regra: string, titulo: string, entre: string, esperado: number, encontrado: number, detalhes: string[] = [], tolerancia = TOL): Resultado {
  const dif = encontrado - esperado;
  return {
    regra, titulo, entre, esperado, encontrado, diferenca: dif,
    situacao: Math.abs(dif) <= tolerancia ? "OK" : "DIVERGENTE",
    detalhes: Math.abs(dif) <= tolerancia ? detalhes : [`Diferença de ${brl(dif)}.`, ...detalhes],
  };
}

const noPeriodo = (d: DadosConferencia, dia: string) => dia >= d.inicio && dia <= d.fim;
const diasEntre = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

function conferirTudo(d: DadosConferencia): Resultado[] {
  const out: Resultado[] = [];

  // C1/C2 — o dinheiro que entrou: Contas Recebidas × Receitas x Despesas
  {
    const porDia = new Map<string, number>();
    for (const r of d.recebimentos) if (noPeriodo(d, r.dia)) porDia.set(r.dia, (porDia.get(r.dia) ?? 0) + r.valor);
    d = { ...d, receitasDespesas: d.receitasDespesas.filter((x) => noPeriodo(d, x.dia)), faturamentoDiario: d.faturamentoDiario.filter((x) => noPeriodo(d, x.dia)) };
    out.push(comparar("C1", "Total recebido no período", "Contas Recebidas × Receitas x Despesas (receitas)",
      soma(d.receitasDespesas.map((x) => x.receitas)), soma([...porDia.values()])));
    const erros: string[] = [];
    for (const x of d.receitasDespesas) {
      const v = porDia.get(x.dia) ?? 0;
      if (v !== x.receitas) erros.push(`${x.dia}: Receitas x Despesas ${brl(x.receitas)}, Contas Recebidas ${brl(v)} (dif. ${brl(v - x.receitas)}).`);
    }
    out.push({ regra: "C2", titulo: "Recebimentos dia a dia", entre: "Contas Recebidas × Receitas x Despesas",
      situacao: erros.length ? "DIVERGENTE" : "OK", detalhes: erros.length ? erros : [`${d.receitasDespesas.length} dia(s) conferidos, todos batem.`] });
  }

  // C3 — recebimentos por dia e forma de pagamento: Contas Recebidas × livro-caixa (Movimentação de Caixa)
  if (d.livroCaixa) {
    const chave = (dia: string, forma: string) => `${dia}|${forma}`;
    const ultimoDiaCaixa = d.livroCaixa.reduce((m, x) => (x.dia > m ? x.dia : m), "");
    const cx = new Map<string, number>();
    const rc = new Map<string, number>();
    for (const x of d.livroCaixa) if (noPeriodo(d, x.dia)) cx.set(chave(x.dia, x.forma), (cx.get(chave(x.dia, x.forma)) ?? 0) + x.valor);
    for (const r of d.recebimentos) if (noPeriodo(d, r.dia) && r.dia <= ultimoDiaCaixa) rc.set(chave(r.dia, r.forma), (rc.get(chave(r.dia, r.forma)) ?? 0) + r.valor);
    const erros: string[] = [];
    const caixaAberto: string[] = [];
    for (const k of [...new Set([...cx.keys(), ...rc.keys()])].sort()) {
      const a = cx.get(k) ?? 0, b = rc.get(k) ?? 0;
      if (a === b) continue;
      const [dia, forma] = k.split("|");
      const linha = `${dia} ${forma}: livro-caixa ${brl(a)}, Contas Recebidas ${brl(b)} (dif. ${brl(b - a)}).`;
      // No último dia do livro-caixa, recebimento a mais é o que entrou depois do fechamento
      // do último caixa: fica no caixa ainda aberto, que o relatório só traz quando fechar.
      if (dia === ultimoDiaCaixa && b > a) caixaAberto.push(linha); else erros.push(linha);
    }
    const cxTotal = soma([...cx.values()]), rcTotal = soma([...rc.values()]);
    out.push({ regra: "C3", titulo: "Recebido por dia e forma de pagamento", entre: "Contas Recebidas × Movimentação de Caixa",
      situacao: erros.length ? "DIVERGENTE" : caixaAberto.length ? "ATENCAO" : "OK", esperado: cxTotal, encontrado: rcTotal, diferenca: rcTotal - cxTotal,
      detalhes: erros.length ? [...erros, ...caixaAberto]
        : caixaAberto.length ? [`Até ${ultimoDiaCaixa} os caixas fechados batem. No dia ${ultimoDiaCaixa} há recebimentos depois do fechamento do último caixa: ficam no caixa aberto e entram no livro-caixa quando ele fechar. Confira no próximo fechamento:`, ...caixaAberto]
        : [`${cx.size} combinação(ões) de dia e forma conferidas até ${ultimoDiaCaixa}, todas batem.`] });
  }

  // C4 — competência: faturamento diário × faturamento analítico (por dia)
  {
    const analiticoPorDia = new Map<string, number>();
    for (const x of d.faturamentoAnalitico.diarias) if (x.dia < d.hoje) analiticoPorDia.set(x.dia, (analiticoPorDia.get(x.dia) ?? 0) + x.valor);
    const erros: string[] = [];
    const fechados = d.faturamentoDiario.filter((f) => f.dia < d.hoje);
    for (const f of fechados) {
      const a = analiticoPorDia.get(f.dia) ?? 0;
      if (a !== f.diaria) erros.push(`${f.dia}: Resumo diário ${brl(f.diaria)}, Analítico ${brl(a)} (dif. ${brl(a - f.diaria)}).`);
    }
    out.push({ regra: "C4", titulo: "Diária por dia (competência)", entre: "Faturamento Diário × Faturamento Analítico",
      situacao: erros.length ? "DIVERGENTE" : "OK", esperado: soma(fechados.map((x) => x.diaria)), encontrado: soma([...analiticoPorDia.values()]),
      diferenca: soma([...analiticoPorDia.values()]) - soma(fechados.map((x) => x.diaria)),
      detalhes: [...(erros.length ? erros : [`${fechados.length} dia(s) fechados conferidos, todos batem.`]),
        `O dia ${d.hoje} fica de fora: está em andamento e os relatórios do dia são tirados em horários diferentes.`] });
  }

  // C5 — consumo: extrato das reservas × analítico × consumo por data
  {
    // Só reservas que começaram até o fim do período: consumo de quem entrou depois não está no analítico.
    const doExtrato = soma(d.reservas.filter((r) => r.checkin <= d.fim).map((r) => r.consumo));
    if (d.faturamentoAnalitico.subConsumo !== null) {
      out.push(comparar("C5a", "Consumo lançado nas reservas", "Extrato das reservas × Faturamento Analítico (consumo)", d.faturamentoAnalitico.subConsumo, doExtrato));
    }
    if (d.consumoPorDataTotal !== null && d.faturamentoAnalitico.subConsumo !== null) {
      out.push(comparar("C5b", "Consumo no período", "Relatório de Consumo × Faturamento Analítico (consumo)", d.faturamentoAnalitico.subConsumo, d.consumoPorDataTotal));
    }
  }

  // C6 — venda de balcão: resumo diário × analítico × vendas por item (que soma consumo + balcão)
  {
    const resumoVenda = soma(d.faturamentoDiario.map((x) => x.venda));
    if (d.faturamentoAnalitico.subVendas !== null) {
      out.push(comparar("C6a", "Venda de balcão", "Faturamento Diário × Faturamento Analítico (vendas)", d.faturamentoAnalitico.subVendas, resumoVenda));
    }
    if (d.vendasItensVenda !== null && d.faturamentoAnalitico.subVendas !== null && d.faturamentoAnalitico.subConsumo !== null) {
      out.push(comparar("C6b", "Vendas por item (consumo + balcão)", "Vendas Itens × (Analítico: consumo + vendas)",
        d.faturamentoAnalitico.subConsumo + d.faturamentoAnalitico.subVendas, d.vendasItensVenda));
    }
  }

  // C8 — a receber das empresas: faturado × contas a receber lançadas
  {
    const faturado = soma(d.recebimentos.filter((r) => r.forma === "FATURADO" && noPeriodo(d, r.dia)).map((r) => r.valor));
    const saldoFaturar = d.creditosDebitos.find((c) => c.forma === "FATURADO")?.saldo ?? 0;
    const aReceber = soma(d.contasAReceber.map((c) => c.valor));
    const r = comparar("C8", "Faturado para empresas × contas a receber", "Faturado (Contas Recebidas e Créditos x Débitos) × Contas a Receber",
      Math.max(faturado, saldoFaturar), aReceber,
      [`Faturado no período: ${brl(faturado)}. Saldo "Faturar empresa" no caixa: ${brl(saldoFaturar)}. Contas a receber lançadas: ${brl(aReceber)} em ${d.contasAReceber.length} título(s).`,
        "Faturado sem título a receber é dinheiro que ninguém está cobrando: lance as contas a receber das empresas."]);
    out.push(r);
  }

  // C9 — saldo de cada reserva: diária + consumo − recebido
  {
    const pendentes: string[] = [];
    const sobra: string[] = [];
    for (const r of d.reservas) {
      const devido = r.diariaLancada + r.consumo;
      const saldo = devido - r.recebido;
      if (r.situacao.toLowerCase().startsWith("checked-out") && saldo > 0) pendentes.push(`${r.codigo} (apto ${r.apto}): faltam ${brl(saldo)} (devido ${brl(devido)}, recebido ${brl(r.recebido)}).`);
      if (saldo < 0 && r.situacao.toLowerCase().startsWith("checked-out")) sobra.push(`${r.codigo} (apto ${r.apto}): recebido ${brl(-saldo)} a mais.`);
    }
    out.push({ regra: "C9a", titulo: "Hospedagens encerradas com saldo a receber", entre: "Extrato das reservas (diária + consumo × recebido)",
      situacao: pendentes.length ? "DIVERGENTE" : "OK", detalhes: pendentes.length ? pendentes : ["Nenhuma estadia encerrada com saldo em aberto."] });
    out.push({ regra: "C9b", titulo: "Hospedagens encerradas com recebimento a mais", entre: "Extrato das reservas (diária + consumo × recebido)",
      situacao: sobra.length ? "ATENCAO" : "OK", detalhes: sobra.length ? sobra : ["Nenhuma estadia com recebimento acima do devido."] });
  }

  // C10 — pagamento de hospedagem sem reserva identificável / reserva inexistente
  {
    const conhecidas = new Set(d.reservas.map((r) => r.codigo));
    const semReserva: string[] = [];
    for (const r of d.recebimentos) {
      if (r.reserva && !conhecidas.has(r.reserva)) semReserva.push(`Lançto ${r.codigo.replace(/^LR/, "")} (${r.dia}): reserva ${r.reserva} não está no relatório de reservas.`);
    }
    out.push({ regra: "C10", titulo: "Recebimentos de reserva desconhecida", entre: "Contas Recebidas × Relatório de Reservas",
      situacao: semReserva.length ? "ATENCAO" : "OK",
      detalhes: semReserva.length ? semReserva : ["Todo recebimento com código de reserva aponta para uma reserva conhecida."] });
  }

  // C11 — café: hóspedes presentes por dia (reservas) × lista de café do DataHotel
  {
    const erros: string[] = [];
    const dias = [...new Set(d.cafe.filter((c) => c.tipo !== "ANTECIPADO").map((c) => c.dia))].sort();
    for (const dia of dias) {
      const lista = soma(d.cafe.filter((c) => c.dia === dia && c.tipo !== "ANTECIPADO").map((c) => c.adultos + c.criancas));
      const presentes = soma(d.reservas.filter((r) => !r.situacao.toLowerCase().startsWith("cancel") && r.checkin < dia && r.checkout >= dia).map((r) => r.hospedes));
      if (lista !== presentes) erros.push(`${dia}: lista de café ${lista} pessoa(s), reservas com hóspedes ${presentes}.`);
    }
    out.push({ regra: "C11", titulo: "Café da manhã × hóspedes das reservas", entre: "Lista de Café × Relatório de Reservas (Nº Hósp.)",
      situacao: erros.length ? "ATENCAO" : "OK",
      detalhes: erros.length ? ["Conta quem dormiu na noite anterior (inclui quem sai no dia). Diferença pode ser quem não tomou café ou hóspede extra; a recepção confere:", ...erros] : [`${dias.length} dia(s) conferidos, todos batem.`] });
  }

  // C12 — ocupação de hoje: RDS × Mapa de Ocupação × reservas
  if (d.rds) {
    // A ocupação é a do dia do RDS (o relatório traz a data no título), não a de hoje.
    const dia = d.rds.dia ?? d.hoje;
    // Quem ainda está "Checked-in" ocupa o apto mesmo no dia da saída (o check-out só sai quando a recepção fecha).
    const emCasa = (r: Reserva) => /^checked-in/i.test(r.situacao) ? r.checkin <= dia : /^checked-out/i.test(r.situacao) && r.checkin <= dia && r.checkout > dia;
    const ocupadasReservas = new Set(d.reservas.filter(emCasa).map((r) => r.apto)).size;
    const detalhes = [`Dia ${dia}. RDS: ${d.rds.ocupados} ocupado(s). Mapa de Ocupação: ${d.mapa.length}. Reservas hospedadas na noite: ${ocupadasReservas}.`];
    const iguais = d.rds.ocupados === d.mapa.length && d.rds.ocupados === ocupadasReservas;
    out.push({ regra: "C12", titulo: "Ocupação de hoje", entre: "RDS × Mapa de Ocupação × Relatório de Reservas",
      situacao: iguais ? "OK" : "ATENCAO", unidade: "un", esperado: d.rds.ocupados, encontrado: d.mapa.length, diferenca: d.mapa.length - d.rds.ocupados,
      detalhes: iguais ? detalhes : [...detalhes, "Ocupação muda ao longo do dia: tire RDS, Mapa e Reservas no mesmo horário. Diferença aqui costuma ser check-in/out entre um relatório e outro."] });
    // pagamento dos ocupados hoje
    const naoPagos = d.mapa.filter((m) => /^n/i.test(m.pago) || /parcial/i.test(m.pago));
    out.push({ regra: "C12b", titulo: "Hóspedes em casa com pagamento pendente", entre: "Mapa de Ocupação",
      situacao: naoPagos.length ? "ATENCAO" : "OK",
      detalhes: naoPagos.length ? naoPagos.map((m) => `Apto ${m.apto} (reserva ${m.reserva}): ${/parcial/i.test(m.pago) ? "pagou só uma parte" : "ainda não pagou nada"}.`) : ["Todos pagos."] });
  }

  // C13 — apartamentos: cadastro × RDS
  if (d.rds && d.apartamentos.length) {
    const total = d.apartamentos.length;
    const bloq = d.apartamentos.filter((a) => /bloq/i.test(a.situacao)).length;
    const rdsTotal = d.rds.ocupados + d.rds.livres + d.rds.reservados + d.rds.governanca + d.rds.bloqueados;
    out.push({ regra: "C13", titulo: "Apartamentos: cadastro × RDS", entre: "Lista de Camareira × RDS",
      situacao: total === rdsTotal && bloq === d.rds.bloqueados ? "OK" : "DIVERGENTE", esperado: rdsTotal, encontrado: total,
      unidade: "un", diferenca: total - rdsTotal, detalhes: [`Camareira: ${total} apartamentos, ${bloq} bloqueado(s). RDS: ${rdsTotal} apartamentos, ${d.rds.bloqueados} bloqueado(s).`] });
  }

  // C14 — estoque negativo
  {
    const neg = d.estoque.filter((e) => e.saldo < 0);
    out.push({ regra: "C14", titulo: "Estoque com saldo negativo (frigobar e serviços)", entre: "Relatório de Estoque Atual",
      situacao: neg.length ? "ATENCAO" : "OK",
      detalhes: neg.length ? neg.map((e) => `${e.codigo || "(sem código)"} ${e.descricao}: ${e.saldo}.`) : ["Nenhum saldo negativo."] });
  }

  // C15 — hospedagens sem diária lançada ou noites faltando no analítico
  {
    const erros: string[] = [];
    for (const r of d.reservas) {
      if (r.situacao.toLowerCase().startsWith("cancel")) continue;
      const noites = diasEntre(r.checkin, r.checkout);
      if (noites <= 0) continue;
      const lancadas = d.faturamentoAnalitico.diarias.filter((x) => x.reserva === r.codigo);
      const noitesNoPeriodo = Array.from({ length: noites }, (_, i) => new Date(Date.parse(r.checkin) + i * 86_400_000).toISOString().slice(0, 10)).filter((dia) => noPeriodo(d, dia) && dia < d.hoje);
      const saida = d.saidasInformadas?.[r.codigo];
      const faltam = noitesNoPeriodo.filter((dia) => (!saida || dia < saida) && !lancadas.some((x) => x.dia === dia));
      if (faltam.length) erros.push(`${r.codigo} (apto ${r.apto}): sem diária lançada em ${faltam.join(", ")}.`);
    }
    out.push({ regra: "C15", titulo: "Noites sem diária lançada", entre: "Relatório de Reservas × Faturamento Analítico",
      situacao: erros.length ? "DIVERGENTE" : "OK", detalhes: erros.length ? erros : ["Toda noite do período tem diária lançada."] });
  }

  // C16 — troca de apartamento: o mesmo hóspede mudou de apartamento (não é hóspede novo nem estadia em dobro)
  {
    const br = (x: string) => x.slice(8, 10) + "/" + x.slice(5, 7);
    const trocas = trocasDeApartamento(d.reservas, d.historicoAptos ?? []).filter((x) => x.dia >= d.inicio);
    out.push({ regra: "C16", titulo: "Trocas de apartamento (mesmo hóspede)", entre: "Relatório de Reservas e importações anteriores",
      situacao: "OK",
      detalhes: trocas.length ? trocas.map((x) => `${x.hospede || "Hóspede"}: do ${x.de} para o ${x.para} ` +
        (x.tipo === "MESMA_RESERVA" ? `(mesma reserva ${x.codigos[0]}, apareceu na importação de ${br(x.dia)}).` : `em ${br(x.dia)} (reserva ${x.codigos[0]} terminou e a ${x.codigos[1]} começou no mesmo dia).`))
        : ["Nenhuma troca de apartamento no período."] });
  }

  return out;
}

/** Cada fonte (relatório do DataHotel) que uma regra precisa. */
export type Fonte =
  | "reservas" | "recebidas" | "receitas" | "fatDiario" | "analitico" | "creditos" | "aReceber"
  | "consumo" | "vendas" | "rds" | "mapa" | "cafe" | "camareira" | "estoque" | "caixa" | "banco" | "reservasEmpresa";

export const NOME_FONTE: Record<Fonte, string> = {
  reservas: "Relatório de Reservas (com extrato)", recebidas: "Relatório de Contas Recebidas",
  receitas: "Receitas x Despesas", fatDiario: "Resumo de Faturamento Diário", analitico: "Relatório de Faturamento Analítico",
  creditos: "Créditos e Débitos por Forma de Pgto.", aReceber: "Relatório de Contas a Receber",
  consumo: "Relatório de Consumo", vendas: "Relatório de Vendas Itens", rds: "Relatório Diário (RDS)",
  mapa: "Mapa de Ocupação Diário", cafe: "Lista de Café da Manhã", camareira: "Lista de Camareira", estoque: "Relatório de Estoque Atual", banco: "Extrato bancário (BB)", reservasEmpresa: "Relatório de Reservas por Empresas",
  caixa: "Resumo por Movimentação de Caixa",
};

const DEPENDE: Record<string, Fonte[]> = {
  C1: ["recebidas", "receitas"], C2: ["recebidas", "receitas"], C3: ["recebidas", "caixa"],
  C4: ["fatDiario", "analitico"], C5a: ["reservas", "analitico"], C5b: ["consumo", "analitico"],
  C6a: ["fatDiario", "analitico"], C6b: ["vendas", "analitico"],  C8: ["recebidas", "creditos", "aReceber"], C9a: ["reservas"], C9b: ["reservas"], C10: ["recebidas", "reservas"],
  C11: ["cafe", "reservas"], C12: ["rds", "mapa", "reservas"], C12b: ["mapa"], C13: ["rds", "camareira"],
  C14: ["estoque"], C15: ["reservas", "analitico"], C16: ["reservas"],
};

/**
 * Roda as regras. Se `d.tem` diz que um relatório não foi enviado, as regras que
 * dependem dele não rodam (em vez de acusar divergência falsa) e uma regra C0
 * lista o que faltou.
 */
export function conferir(d: DadosConferencia): Resultado[] {
  const todas = conferirTudo(d);
  if (!d.tem) return todas;
  const falta = (f: Fonte) => d.tem![f] === false;
  const rodaram = todas.filter((r) => !(DEPENDE[r.regra] ?? []).some(falta));
  const pulados = todas.length - rodaram.length;
  const faltando = (Object.keys(NOME_FONTE) as Fonte[]).filter(falta);
  if (!faltando.length) return rodaram;
  return [{
    regra: "C0", titulo: "Relatórios que não foram enviados", entre: "Arquivos desta conferência", situacao: "ATENCAO",
    detalhes: [`${pulados} regra(s) não rodaram por falta de: ${faltando.map((f) => NOME_FONTE[f]).join("; ")}.`],
  }, ...rodaram];
}

export function resumo(rs: Resultado[]): { ok: number; divergentes: number; atencao: number } {
  return {
    ok: rs.filter((r) => r.situacao === "OK").length,
    divergentes: rs.filter((r) => r.situacao === "DIVERGENTE").length,
    atencao: rs.filter((r) => r.situacao === "ATENCAO").length,
  };
}

/** Extrato de conta corrente do Banco do Brasil (texto do PDF). Um ou mais meses colados. */
export interface LancamentoBanco { dia: string; valor: number; historico: string; detalhe: string }
export function lerExtratoBanco(texto: string): { lancamentos: LancamentoBanco[]; meses: { inicio: string; saldoAnterior: number; saldoFinal: number; soma: number }[] } {
  const L = texto.split(/\r?\n/);
  const lancamentos: LancamentoBanco[] = [];
  const meses: { inicio: string; saldoAnterior: number; saldoFinal: number; soma: number }[] = [];
  const iso = (d: string) => d.split("/").reverse().join("-");
  const cent = (v: string, s: string) => Number(v.replace(/\./g, "").replace(",", "")) * (s === "+" ? 1 : -1);
  const cab = /^(Extrato|Cliente|Ag.ncia|Lan.amentos|Dia Documento|Informa..es)/;
  for (let i = 0; i < L.length; i++) {
    const m = /^(\d\d\/\d\d\/\d{4}) ([\d.]+,\d\d) \(([+-])\)(.*)$/.exec(L[i]!.trim());
    if (!m) continue;
    const [, d, v, s, resto] = m;
    let hist = resto!.replace(/^(\d+\s*)+/, "").trim(); // tira lote e documento
    if (/^Saldo Anterior/.test(hist)) { meses.push({ inicio: iso(d!), saldoAnterior: cent(v!, s!), saldoFinal: 0, soma: 0 }); continue; }
    if (/S A L D O/.test(hist)) { const u = meses[meses.length - 1]; if (u) u.saldoFinal = cent(v!, s!); continue; }
    if (/^Saldo do dia/.test(hist)) continue;
    let det = "";
    const prox = L[i + 1]?.trim() ?? "";
    if (prox && !/^\d\d\/\d\d\/\d{4} /.test(prox) && !cab.test(prox)) { det = prox; i++; }
    if (!hist) { hist = det; det = ""; }
    const valor = cent(v!, s!);
    lancamentos.push({ dia: iso(d!), valor, historico: hist, detalhe: det });
    const u = meses[meses.length - 1]; if (u) u.soma += valor;
  }
  return { lancamentos, meses };
}

/** Relatório de Reservas agrupado por Empresas: código da reserva → empresa ("" = sem empresa). */
export function lerReservasPorEmpresa(texto: string): Map<string, string> {
  const out = new Map<string, string>();
  let empresa = "";
  for (const bruta of texto.split(/\r?\n/)) {
    const c = bruta.split(";").map((x) => x.trim());
    const prim = c[0] ?? "";
    if (!prim) continue;
    if (/^[A-Z]{3}\d{6}$/.test(prim)) { out.set(prim, empresa); continue; }
    if (/^Total:/i.test(prim)) { empresa = ""; continue; }
    if (/^(Tipo Conta|DI.RIA|RECEBIMENTO|CONSUMO|DESCONTO|Relat|Per.odo|H.spede|C.d\. Res|Emitido|Resumo|Total Geral|\d+ registro)/i.test(prim)) continue;
    if (c.slice(1).every((x) => x === "") && /[A-Za-z]/.test(prim)) empresa = prim.replace(/\s+/g, " ");
  }
  return out;
}
