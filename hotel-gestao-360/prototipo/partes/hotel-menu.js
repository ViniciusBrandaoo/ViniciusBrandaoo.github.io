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
    ["Equipe", "pessoas", [["funcionarios", "Funcionários"], ["ponto", "Ponto e Diárias"], ["pagamentoshotel", "Pagamentos da Equipe"]]]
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
  // Menu lateral no desenho do Gestor 360 (08/12/2026): lista única, sem seção que abre e fecha;
  // o nome de cada grupo vira um rótulo pequeno em cima dos itens.
  // Itens do menu (08/12/2026): as telas do dia a dia ficam soltas; as parecidas viram abas de um item.
  var MENU = [
    ["Hospedagem", "hotel", [["hospedagem", "Hospedagem do Dia"]]],
    ["Caixa", "financeiro", [["caixa", "Caixa do Dia"]]],
    ["Café e Governança", "hotel", [["cafe", "Café da Manhã"], ["frigobar", "Frigobar"], ["governanca", "Governança"]]],
    ["Contas a Pagar", "financeiro", [["contas", "Contas a Pagar"]]],
    ["Empresas", "financeiro", [["empresas", "Empresas"]]],
    ["Cartões e Fluxo", "financeiro", [["fluxo", "Fluxo de Caixa"], ["cartoes", "Cartões"]]],
    ["Fechamento", "fechamento", [["pendencias", "Pendências"], ["conferencia", "Conferência"], ["fechamentomes", "Fechamento do Mês"]]],
    ["Equipe", "pessoas", [["funcionarios", "Funcionários"], ["ponto", "Ponto e Diárias"], ["pagamentoshotel", "Pagamentos da Equipe"]]]
  ];
  var ICONE_GRUPO = {};
  GRUPOS.forEach(function (g) { ICONE_GRUPO[g[0]] = g[1]; });
  var montar0 = function () {
    var nav = U.el("nav");
    if (!nav) return;
    var cont = T.contadores();
    var item = function (m) {
      var n = cont[m.chave] || 0;
      return '<div class="lateral-item-caixa"><button type="button" class="nav-item" data-ir="' + m.chave + '"' + (T.atual === m.chave ? ' aria-current="true"' : "") + ">" +
        U.iconeSvg(T.ICONES_MODULO[m.chave] || ICONE_GRUPO[m.grupo] || "dashboard") + '<span class="dica">' + U.esc(m.nome) + "</span>" +
        (n > 0 ? '<span class="contador' + (m.chave === "contas" ? " urgente" : "") + '" aria-hidden="true"></span>' : "") + "</button></div>";
    };
    var vis = T.MODULOS.filter(function (m) { return !m.noMenuLateral && !m.oculto && T.podeVer(m.chave); });
    // Cada grupo é um item só; as telas dele ficam em abas no topo da página.
    var html = vis.filter(function (m) { return m.grupo === "Visão geral"; }).map(item).join("");
    MENU.forEach(function (g) {
      var f = g[2].map(function (par) { return vis.find(function (m) { return m.chave === par[0]; }); }).filter(Boolean);
      if (!f.length) return;
      var ativo = f.some(function (m) { return m.chave === T.atual; });
      var pend = f.some(function (m) { return (cont[m.chave] || 0) > 0; });
      html += '<div class="lateral-item-caixa"><button type="button" class="nav-item" data-ir="' + f[0].chave + '"' + (ativo ? ' aria-current="true"' : "") + ">" +
        U.iconeSvg(T.ICONES_MODULO[f[0].chave] || g[1]) + '<span class="dica">' + U.esc(g[0]) + "</span>" + (pend ? '<span class="contador" aria-hidden="true"></span>' : "") + "</button></div>";
    });
    nav.innerHTML = html;
    if (T.atualizarLarguraLateral) T.atualizarLarguraLateral();
    U.todos("[data-ir]", nav).forEach(function (b) {
      b.addEventListener("click", function () { if (T.fecharLateralMovel) T.fecharLateralMovel(); T.ir(b.dataset.ir); });
    });
    var logo = document.querySelector(".lateral-logo");
    if (logo && !logo._ligado) { logo._ligado = true; logo.addEventListener("click", function () { if (T.fecharLateralMovel) T.fecharLateralMovel(); T.ir("dashboard"); }); }
  };

  // Rodapé da barra é só a engrenagem: quem está logado, telas de configuração, tema, Ajuda e Sair ficam dentro dela.
  T.montarConfiguracoes = function () {
    var botao = U.el("btn-config"), painel = U.el("popover-config");
    if (!botao || !painel) return;
    var itens = T.MODULOS.filter(function (m) { return m.noMenuLateral && !m.oculto && T.podeVer(m.chave); });
    var nome = (U.el("app-nome") || {}).textContent || "", perfil = (U.el("app-perfil") || {}).textContent || "";
    var tema = U.temaAtual ? U.temaAtual() : "claro";
    painel.innerHTML = (nome ? '<div class="capsula-popover-titulo">' + U.esc(nome) + '</div><p class="capsula-popover-texto" style="padding-top:0">' + U.esc(perfil) + "</p><hr>" : "") +
      (itens.length ? '<div class="capsula-popover-titulo">Configurações</div>' + itens.map(function (m) {
        return '<button type="button" class="capsula-popover-item" data-ir="' + m.chave + '">' + U.esc(m.nome) + "</button>"; }).join("") + "<hr>" : "") +
      '<div class="capsula-popover-titulo">Aparência</div><div class="capsula-popover-tema">' +
      '<button type="button" data-tema="claro" aria-pressed="' + (tema === "claro") + '">Claro</button>' +
      '<button type="button" data-tema="escuro" aria-pressed="' + (tema === "escuro") + '">Escuro</button></div><hr>' +
      '<button type="button" class="capsula-popover-item" data-config="ajuda">Ajuda</button>' +
      '<button type="button" class="capsula-popover-item" data-config="sair">Sair</button>';
    var pop = U.ligarPopoverCapsula(botao, painel);
    U.todos("[data-ir]", painel).forEach(function (b) { b.addEventListener("click", function () { pop.fechar(); T.ir(b.dataset.ir); }); });
    U.todos("[data-tema]", painel).forEach(function (b) { b.addEventListener("click", function () {
      if (U.aplicarTema) U.aplicarTema(b.dataset.tema, true);
      U.todos("[data-tema]", painel).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); }); });
    U.todos("[data-config]", painel).forEach(function (b) { b.addEventListener("click", function () {
      pop.fechar();
      if (b.dataset.config === "sair") { if (T.acoes["sair"]) T.acoes["sair"](); return; }
      U.abrirModal({ titulo: "Ajuda", corpo: '<p class="dica">Encontrou um número que não bate ou uma dúvida sobre o sistema? Fale direto com a Direção.</p>',
        acoes: [{ rotulo: "Fechar", classe: "primario", aoClicar: U.fecharModal }] });
    }); });
    ["btn-ajuda", "btn-usuario", "btn-rapido"].forEach(function (id) { var c = U.el(id) && U.el(id).closest(".lateral-item-caixa"); if (c) c.style.display = "none"; });
  };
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
    if (!cont) return;
    // Abas do grupo (Dia a dia, Financeiro...): as telas que antes eram itens do menu.
    var principal = PAI[T.atual] || T.atual;
    var grupo = MENU.filter(function (g) { return g[2].some(function (par) { return par[0] === principal; }); })[0];
    if (grupo) {
      var irmas = grupo[2].filter(function (par) { return T.podeVer(par[0]); });
      if (irmas.length > 1) {
        var pa = document.createElement("nav");
        pa.className = "pasta-abas"; pa.setAttribute("aria-label", grupo[0]);
        pa.innerHTML = irmas.map(function (par) { return '<button type="button" data-ir="' + par[0] + '"' + (par[0] === principal ? ' aria-current="page"' : "") + ">" + U.esc(par[1]) + "</button>"; }).join("");
        cont.insertBefore(pa, cont.firstChild);
        U.todos("button[data-ir]", pa).forEach(function (b) { b.addEventListener("click", function () { T.ir(b.dataset.ir); }); });
      }
    }
    if (!fam) return;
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

/* ============================================================================
   Pedido da Fernanda (02/12/2026): RH com pagamentos por CLT, diárias e Ticket;
   levantamento das despesas fixas e das contas em atraso; materiais no estoque.
   ========================================================================== */
(function () {
  var brl = function (c) { return L.brl(c || 0); };
  var esc = U.esc;
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var mesBR = function (c) { return MESES[Number(c.slice(5, 7)) - 1] + " de " + c.slice(0, 4); };
  var mesCurto = function (c) { return MESES[Number(c.slice(5, 7)) - 1].slice(0, 3) + "/" + c.slice(2, 4); };
  var somaMes = function (c, n) { var a = Number(c.slice(0, 4)), m = Number(c.slice(5, 7)) - 1 + n; a += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return a + "-" + String(m + 1).padStart(2, "0"); };

  // ---------------------------------------------------------- Pagamentos da Equipe
  var mod = { grupo: "Equipe", chave: "pagamentoshotel", nome: "Pagamentos da Equipe" };
  var iPonto = T.MODULOS.findIndex(function (m) { return m.chave === "ponto"; });
  T.MODULOS.splice(iPonto + 1, 0, mod);
  T.ICONES_MODULO.pagamentoshotel = "folha";
  T.MODULOS_DELEGAVEIS.push(mod);
  ["RH", "FINANCEIRO"].forEach(function (p) { var x = T.PERFIS[p]; if (x && x.modulos !== "*" && x.modulos.indexOf("pagamentoshotel") === -1) x.modulos.push("pagamentoshotel"); });

  function tipoVinculo(v) {
    var t = String(v || "").toLowerCase();
    if (!t || t === "clt") return "CLT";
    if (/diar/.test(t)) return "Diarista";
    return v;
  }
  T.filtros.pagMes = T.filtros.pagMes || null;
  T.telas.pagamentoshotel = function () {
    var meses = {}; (L.estado.folhaMes || []).forEach(function (f) { if (f.competencia) meses[f.competencia] = true; });
    var lista = Object.keys(meses).sort();
    var comp = T.filtros.pagMes && meses[T.filtros.pagMes] ? T.filtros.pagMes : (lista[lista.length - 1] || L.hoje().slice(0, 7));
    var folha = (L.estado.folhaMes || []).filter(function (f) { return f.competencia === comp; })
      .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); });
    var linhas = folha.map(function (f) {
      var caixa = (f.pagamentosCaixa || []);
      var diarias = caixa.filter(function (p) { return /di[aá]ria/i.test(p.tipo || ""); }).reduce(function (a, p) { return a + (p.valor || 0); }, 0);
      var refeicoes = caixa.reduce(function (a, p) { return a + (p.valor || 0); }, 0) - diarias;
      var sal = f.valorSalario || 0, prod = f.valorProdutividade || 0, tic = f.valorTicket || 0;
      return { f: f, vinculo: tipoVinculo(f.vinculo), sal: sal, prod: prod, tic: tic, diarias: diarias, refeicoes: refeicoes, total: sal + prod + tic + diarias + refeicoes,
        pago: f.situacao === "Pago" || !!f.dataPagamento };
    });
    var soma = function (k) { return linhas.reduce(function (a, x) { return a + x[k]; }, 0); };
    var clt = linhas.filter(function (x) { return x.vinculo === "CLT"; });
    T._export = { nome: "pagamentos-equipe-" + comp, cab: ["Funcionário", "Função", "Vínculo", "Salário", "Produtividade", "Ticket", "Diárias pelo caixa", "Refeições pelo caixa", "Total", "Situação"],
      linhas: linhas.map(function (x) { return [x.f.nome, x.f.funcao || "", x.f.vinculo || "CLT", H.reaisCsv(x.sal), H.reaisCsv(x.prod), H.reaisCsv(x.tic), H.reaisCsv(x.diarias), H.reaisCsv(x.refeicoes), H.reaisCsv(x.total), x.pago ? "Pago" : "A pagar"]; }) };

    var html = T.cabecalho("Pagamentos da Equipe", "Quanto cada pessoa recebe no mês: salário (CLT), produtividade, Ticket e diárias pagas pelo caixa.");
    html += '<div class="barra-ferramentas"><span class="filtro-rotulo">Mês</span>' + U.seletorRico({ rotulo: "Mês da folha", valor: comp,
      itens: lista.slice().reverse().map(function (m) { return { valor: m, rotulo: mesBR(m) }; }), atributos: { filtro: "pagMes" } }) + "</div>";
    if (!linhas.length) return html + '<div class="painel">' + U.vazioHtml("Nenhuma folha lançada", "Os salários do mês aparecem aqui quando a folha for lançada.") + "</div>";
    if (!soma("sal")) html += '<div class="painel nota-linha"><span>Os salários de ' + mesBR(comp) + ' ainda não foram lançados; por enquanto aparecem só os pagamentos feitos pelo caixa.</span></div>';
    html += '<div class="grade-kpi">' + [
      { rotulo: "Total da equipe", valor: brl(soma("total")), nota: linhas.length + " pessoas em " + mesBR(comp), hero: true },
      { rotulo: "Salários (CLT)", valor: brl(clt.reduce(function (a, x) { return a + x.sal; }, 0)), nota: clt.length + " com carteira" + (linhas.length > clt.length ? " · " + (linhas.length - clt.length) + " em outra situação" : "") },
      { rotulo: "Ticket (Alelo)", valor: brl(soma("tic")), nota: linhas.filter(function (x) { return x.tic; }).length + " pessoas" },
      { rotulo: "Pago pelo caixa", valor: brl(soma("diarias") + soma("refeicoes")), nota: "sangrias do caixa" }
    ].map(U.kpiHtml).join("") + "</div>";
    html += U.painelHtml("Por pessoa", mesBR(comp), U.tabelaHtml([
      { rotulo: "Funcionário", conteudo: function (x) { return '<div class="principal">' + esc(String(x.f.nome).replace(/\s*\(.*\)$/, "")) + '</div><div class="secundario">' + esc(x.f.funcao || "") + " · " + (x.vinculo === "CLT" ? "CLT" : '<span style="color:#B7791F">' + esc(x.vinculo) + "</span>") + "</div>"; } },
      { rotulo: "Salário", direita: true, conteudo: function (x) { return brl(x.sal); } },
      { rotulo: "Produtividade", direita: true, conteudo: function (x) { return brl(x.prod); } },
      { rotulo: "Ticket", direita: true, conteudo: function (x) { return brl(x.tic); } },
      { rotulo: "Pelo caixa", direita: true, conteudo: function (x) { return brl(x.diarias + x.refeicoes) + (x.diarias && x.refeicoes ? '<div class="secundario">diárias ' + brl(x.diarias) + "</div>" : ""); } },
      { rotulo: "Total", direita: true, conteudo: function (x) { return "<strong>" + brl(x.total) + "</strong>"; } },
      { rotulo: "Situação", direita: true, conteudo: function (x) { return x.pago ? '<span class="pastilha ok">Pago</span>' + (x.f.dataPagamento ? '<div class="secundario">' + L.dataBR(x.f.dataPagamento).slice(0, 5) + "</div>" : "") : '<span class="pastilha atencao">A pagar</span>'; } }
    ], linhas) + '<div class="nota-linha"><span>Total: salários ' + brl(soma("sal")) + " · produtividade " + brl(soma("prod")) + " · Ticket " + brl(soma("tic")) + " · diárias " + brl(soma("diarias")) + " · refeições " + brl(soma("refeicoes")) + "</span></div>");
    var obs = folha.filter(function (f) { return f.observacoes; });
    if (obs.length) html += U.painelHtml("Observações da Direção", "", '<ul class="lista-simples" style="margin:0;padding:6px 20px 16px 36px">' +
      obs.map(function (f) { return "<li><b>" + esc(f.nome) + ":</b> " + esc(f.observacoes) + "</li>"; }).join("") + "</ul>");
    return html;
  };

  // ---------------------------------------------------------- Contas fixas mês a mês
  var norm = function (t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(function (w) { return w.length > 3; }); };
  function contaDaFixa(r, comp) {
    var chave = norm(r.descricao);
    return (L.estado.contas || []).filter(function (c) {
      if (String(c.vencimento || "").slice(0, 7) !== comp || c.status === "CANCELADO") return false;
      if (c.recorrenciaId === r.id || (r.fornecedorId && c.fornecedorId === r.fornecedorId)) return true;
      var d = norm(c.descricao); return chave.some(function (w) { return d.indexOf(w) !== -1; });
    })[0] || null;
  }
  T.situacaoFixas = function (ate, nMeses) {
    var meses = []; for (var i = nMeses - 1; i >= 0; i--) meses.push(somaMes(ate, -i));
    var fixas = (L.estado.contasRecorrentes || []).filter(function (r) { return r.ativa !== false; })
      .sort(function (a, b) { return (a.dia || 0) - (b.dia || 0); });
    var linhas = fixas.map(function (r) {
      return { r: r, meses: meses.map(function (m) {
        if (r.inicio && m < r.inicio.slice(0, 7)) return { m: m, st: "fora" };
        var c = contaDaFixa(r, m);
        if (!c) return { m: m, st: "falta" };
        return { m: m, st: c.status === "PAGO" ? "pago" : L.statusConta(c) === "VENCIDO" ? "vencida" : "lancada", c: c };
      }) };
    });
    return { meses: meses, linhas: linhas, faltam: linhas.reduce(function (a, l) { return a + l.meses.filter(function (x) { return x.st === "falta"; }).length; }, 0) };
  }
  var rec0 = T.telas.recorrentes;
  T.telas.recorrentes = function () {
    var html = rec0.apply(this, arguments);
    var s = T.situacaoFixas(L.hoje().slice(0, 7), 4);
    if (!s.linhas.length) return html;
    var ROT = { pago: ["ok", "paga"], lancada: ["info", "lançada"], vencida: ["critico", "vencida"], falta: ["atencao", "falta lançar"], fora: ["neutro", ""] };
    var painel = U.painelHtml("Despesas fixas mês a mês", s.faltam ? s.faltam + " lançamentos faltando" : "tudo lançado", U.tabelaHtml(
      [{ rotulo: "Conta", conteudo: function (l) { return '<div class="principal">' + esc(l.r.descricao) + '</div><div class="secundario">vence dia ' + (l.r.dia || "?") + " · previsto " + brl(l.r.valorPrevisto) + "</div>"; } }]
        .concat(s.meses.map(function (m, i) { return { rotulo: mesCurto(m), manter: true, conteudo: function (l) { var x = l.meses[i], t = ROT[x.st]; return t[1] ? '<span class="pastilha ' + t[0] + '">' + t[1] + "</span>" + (x.c ? '<div class="secundario">' + brl(x.c.valorPago || x.c.valor) + "</div>" : "") : ""; } }; })),
      s.linhas));
    var i = html.indexOf('<div class="painel');
    return i === -1 ? html + painel : html.slice(0, i) + painel + html.slice(i);
  };

  // ---------------------------------------------------------- Contas em atraso (todos os meses)
  var contas0 = T.telas.contas;
  T.telas.contas = function () {
    var html = contas0.apply(this, arguments);
    var hoje = L.hoje();
    var atr = (L.estado.contas || []).filter(function (c) { return c.status !== "PAGO" && c.status !== "CANCELADO" && c.vencimento && c.vencimento < hoje; })
      .sort(function (a, b) { return a.vencimento.localeCompare(b.vencimento); });
    var painel = atr.length ? U.painelHtml("Em atraso", atr.length + (atr.length === 1 ? " conta" : " contas") + " · " + brl(atr.reduce(function (a, c) { return a + c.valor; }, 0)), U.tabelaHtml([
      { rotulo: "Conta", conteudo: function (c) { var f = c.fornecedorId ? L.buscarPorId("fornecedores", c.fornecedorId) : null; return '<div class="principal">' + esc(c.descricao) + '</div><div class="secundario">' + esc(f ? (f.nomeFantasia || f.razaoSocial) : c.categoria || "") + "</div>"; } },
      { rotulo: "Venceu em", conteudo: function (c) { var d = H.diasEntre(c.vencimento, hoje); return L.dataBR(c.vencimento) + '<div class="secundario">há ' + d + (d === 1 ? " dia" : " dias") + "</div>"; } },
      { rotulo: "Valor", direita: true, conteudo: function (c) { return "<strong>" + brl(c.valor) + "</strong>"; } }
    ], atr)) : U.painelHtml("Em atraso", "nenhuma conta lançada está vencida", "");
    var i = html.indexOf('<div class="painel');
    return i === -1 ? html + painel : html.slice(0, i) + painel + html.slice(i);
  };

  // ---------------------------------------------------------- Materiais de limpeza e manutenção
  var MATERIAIS = [["Lâmpada", "Manutenção"], ["Pilha", "Manutenção"], ["Detergente", "Limpeza"], ["Desinfetante", "Limpeza"], ["Água sanitária", "Limpeza"],
    ["Papel higiênico", "Limpeza"], ["Sabonete", "Limpeza"], ["Saco de lixo", "Limpeza"]];
  T.acoes["hotel-materiais-padrao"] = function () {
    var n = 0;
    MATERIAIS.forEach(function (m) { if (!L.estado.enxovalItens.some(function (i) { return i.nome === m[0]; })) { L.criar("enxovalItens", { nome: m[0], minimo: 0, categoria: m[1] }); n++; } });
    T.renderizar(); U.avisar(n ? n + " materiais criados. Ajuste o mínimo de cada um em Editar." : "Os materiais já estavam cadastrados.");
  };
  var gov0 = T.telas.governanca;
  T.telas.governanca = function () {
    var html = gov0.apply(this, arguments).replace(">Movimentar enxoval<", ">Movimentar estoque<");
    var tem = L.estado.enxovalItens.some(function (i) { return i.categoria === "Limpeza" || i.categoria === "Manutenção"; });
    if (!tem && T.podeEditar()) html = html.replace('<div class="painel', '<div class="painel nota-linha"><span>Materiais de limpeza e manutenção (lâmpadas, detergente, papel higiênico...) também podem ser controlados aqui.</span><button class="botao miudo" data-acao="hotel-materiais-padrao">Cadastrar materiais</button></div><div class="painel');
    return html;
  };
})();
