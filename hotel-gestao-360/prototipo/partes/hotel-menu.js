/* ============================================================================
   Menu do Acácia Hotel, enxuto (02/12/2026).
   - Só as telas do hotel; as da plataforma escolar ficam fora do menu.
   - Grupos pelo momento do trabalho: Dia a dia, Financeiro, Fechamento, Equipe.
   - Telas que são parte de outra viram abas dentro dela (Contas Fixas e
     Aprovações em Contas a Pagar; Boletos e Notas em Empresas; Comprovantes no
     Caixa; Relatórios em PDF na Conferência).
   - Cada perfil vê só o que usa. Nada é apagado: as telas continuam existindo.
   ========================================================================== */
(function () {
  var GRUPOS = [
    ["Dia a dia", "hotel", [["hospedagem", "Hospedagem do Dia"], ["caixa", "Caixa do Dia"], ["cafe", "Café da Manhã"], ["frigobar", "Frigobar"], ["governanca", "Governança"]]],
    ["Financeiro", "financeiro", [["contas", "Contas a Pagar"], ["empresas", "Empresas"], ["cartoes", "Cartões"], ["fluxo", "Fluxo de Caixa"]]],
    ["Fechamento", "fechamento", [["pendencias", "Pendências"], ["conferencia", "Conferência"], ["fechamentomes", "Fechamento do Mês"]]],
    ["Equipe", "pessoas", [["funcionarios", "Funcionários"], ["ponto", "Ponto e Diárias"]]]
  ];
  // Telas que viram aba dentro de outra (a primeira de cada lista é a principal).
  var FAMILIAS = [
    [["contas", "Contas do mês"], ["recorrentes", "Contas fixas"], ["aprovacoes", "Liberação"]],
    [["empresas", "Faturamento"], ["boletos", "Boletos e notas"]],
    [["caixa", "Caixa"], ["comprovantes", "Comprovantes"]],
    [["conferencia", "Conferência"], ["relatorioshotel", "Relatórios em PDF"]]
  ];
  var CONFIG = ["importacoes", "hotelconfig", "fornecedores", "acessos"];

  var noMenu = {}, ordem = [];
  T.MODULOS.forEach(function (m) { m.oculto = true; });
  var dash = T.MODULOS.find(function (m) { return m.chave === "dashboard"; });
  if (dash) { dash.oculto = false; dash.grupo = "Visão geral"; dash.nome = "Painel"; }
  GRUPOS.forEach(function (g) {
    g[2].forEach(function (par) {
      var m = T.MODULOS.find(function (x) { return x.chave === par[0]; });
      if (!m) return;
      m.oculto = false; m.grupo = g[0]; m.nome = par[1]; m.noMenuLateral = false;
      ordem.push(m);
    });
    T.ICONES_CATEGORIA[g[0]] = g[1];
  });
  CONFIG.forEach(function (k) {
    var m = T.MODULOS.find(function (x) { return x.chave === k; });
    if (m) { m.oculto = false; m.noMenuLateral = true; m.grupo = "Configuração"; }
  });
  // Ordem do menu: Painel, depois os grupos na ordem acima.
  ordem.forEach(function (m) { T.MODULOS.splice(T.MODULOS.indexOf(m), 1); });
  T.MODULOS.splice.apply(T.MODULOS, [T.MODULOS.indexOf(dash) + 1, 0].concat(ordem));
  T.GRUPOS_ACORDEAO = GRUPOS.map(function (g) { return g[0]; });

  // Aba ativa marca a tela principal no menu.
  var PAI = {};
  FAMILIAS.forEach(function (f) { f.forEach(function (par) { PAI[par[0]] = f[0][0]; }); });
  T.PAI_MENU = PAI;
  var montar0 = T.montarNav;
  T.montarNav = function () {
    var real = T.atual;
    if (PAI[real]) T.atual = PAI[real];
    try { montar0.apply(this, arguments); } finally { T.atual = real; }
  };
  var ir0 = T.ir;
  T.ir = function (destino, alvo) {
    ir0.call(this, destino, alvo);
    // Abrir uma aba deixa o grupo da tela principal aberto no menu.
    var pai = PAI[destino];
    if (pai && pai !== destino) {
      var m = T.MODULOS.find(function (x) { return x.chave === pai; });
      if (m && T.GRUPOS_ACORDEAO.indexOf(m.grupo) !== -1) { T._categoriaAberta = m.grupo; T.montarNav(); }
    }
  };

  // Abas no topo das telas de uma mesma família.
  var render0 = T.renderizar;
  T.renderizar = function () {
    render0.apply(this, arguments);
    var fam = FAMILIAS.filter(function (f) { return f.some(function (p) { return p[0] === T.atual; }); })[0];
    var cont = U.el("conteudo");
    if (!fam || !cont) return;
    var visiveis = fam.filter(function (p) { return T.podeVer(p[0]); });
    if (visiveis.length < 2) return;
    var abas = document.createElement("nav");
    abas.className = "abas-tela";
    abas.setAttribute("aria-label", "Partes desta tela");
    abas.innerHTML = visiveis.map(function (p) {
      return '<button type="button" data-ir="' + p[0] + '"' + (p[0] === T.atual ? ' aria-current="page"' : "") + ">" + U.esc(p[1]) + "</button>";
    }).join("");
    var cab = cont.querySelector(".cabecalho");
    if (cab && cab.parentNode) cab.parentNode.insertBefore(abas, cab.nextSibling); else cont.insertBefore(abas, cont.firstChild);
    U.todos("button[data-ir]", abas).forEach(function (b) { b.addEventListener("click", function () { T.ir(b.dataset.ir); }); });
  };

  // Perfis: cada um vê só o que usa no hotel.
  var P = T.PERFIS;
  P.RECEPCAO.modulos = ["dashboard", "hospedagem", "caixa", "comprovantes", "cafe", "frigobar", "pendencias"];
  P.RECEPCAO.resumo = "Hospedagem, caixa e comprovantes do dia, café, frigobar e pendências.";
  if (P.GOVERNANCA) { P.GOVERNANCA.modulos = ["dashboard", "governanca", "cafe", "pendencias"]; P.GOVERNANCA.resumo = "Governança, enxoval, café e pendências."; }
  if (P.FINANCEIRO) {
    P.FINANCEIRO.modulos = ["dashboard", "contas", "recorrentes", "aprovacoes", "empresas", "boletos", "cartoes", "fluxo", "caixa", "comprovantes", "hospedagem", "pendencias", "conferencia", "relatorioshotel", "fechamentomes", "fornecedores", "importacoes"];
    P.FINANCEIRO.resumo = "Contas, empresas, cartões, fluxo de caixa e fechamento.";
  }
  if (P.RH) { P.RH.modulos = ["dashboard", "funcionarios", "ponto", "pendencias"]; P.RH.resumo = "Funcionários, ponto e diárias."; }
})();
