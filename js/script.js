
/* ================================================================
   DinDin — controle financeiro, versão básica (HTML + CSS + JavaScript)
   ----------------------------------------------------------------
   Como funciona, em resumo:
   1. Os dados vivem em `dados`: perfil (nome + renda fixa),
      lançamentos e contas a pagar.
   2. Toda mudança salva tudo no localStorage do navegador
      (a "gavetinha" que sobrevive ao fechar e reabrir a página).
   3. Depois de salvar, a tela é redesenhada do zero a partir dos
      dados — assim painel, lista e gráfico nunca dessincronizam.
   4. A renda fixa NÃO vira lançamento: ela entra direto no cálculo
      do saldo de cada mês, sem duplicar nada.

   Na fase 2 (Java/Spring + banco + login), só o passo 2 muda:
   em vez de localStorage, os dados vão para o servidor.
   ================================================================ */

/* ---------- Categorias e a cor de cada uma ---------- */
var CATEGORIAS = {
  entrada: ["Salário", "Freela", "Vendas", "Reembolso", "Outros"],
  gasto:   ["Moradia", "Mercado", "Transporte", "Contas", "Saúde", "Lazer", "Educação", "Outros"]
};
/* Uma cor chamativa pra cada categoria: aparece na etiqueta do
   lançamento, nas barras e na legenda dos Relatórios e no CSV. */
var CORES_CATEGORIA = {
  "Salário":    "#a3e635",  /* verde-claro */
  "Freela":     "#34d399",  /* verde-água */
  "Vendas":     "#fbbf24",  /* âmbar */
  "Reembolso":  "#60a5fa",  /* azul */
  "Moradia":    "#38bdf8",  /* azul-céu */
  "Mercado":    "#fb923c",  /* laranja */
  "Transporte": "#22a355",  /* verde-escuro */
  "Contas":     "#facc15",  /* amarelo */
  "Saúde":      "#f472b6",  /* rosa */
  "Lazer":      "#a78bfa",  /* roxo */
  "Educação":   "#2dd4bf",  /* verde-azulado */
  "Outros":     "#94a3b8"   /* cinza-azulado */
};
function corDaCategoria(nome) { return CORES_CATEGORIA[nome] || "#94a3b8"; }

/* ---------- Estado da tela ---------- */
var CHAVE = "controle-financeiro-v1";   /* mesma chave da v1: dados antigos são preservados */
var dados = carregar();                 /* { perfil, lancamentos: [], contas: [] } */
var mesVisivel = mesDeHoje();           /* "2026-12" */
var tipoFormulario = "gasto";           /* "gasto" ou "entrada" */
var editandoId = null;
var editandoContaId = null;
var filtroTipo = "todos";
var filtroConta = "pendentes";
var rendaFixaEscolha = null;            /* true / false / null (ainda não respondeu) */

/* ---------- Utilidades ---------- */
function novoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function pad(n) { return (n < 10 ? "0" : "") + n; }
function hojeISO() {
  var d = new Date();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function mesDeHoje() { return hojeISO().slice(0, 7); }
function somarDias(n) {
  var d = new Date();
  d.setDate(d.getDate() + n);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
var formatadorBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function moeda(valor) { return formatadorBRL.format(valor); }
/* Aceita "1234,56", "1.234,56", "1234.56" e devolve número (ou NaN) */
function lerValor(texto) {
  var limpo = String(texto).replace(/[R$\s]/g, "");
  if (limpo.indexOf(",") !== -1) limpo = limpo.replace(/\./g, "").replace(",", ".");
  return parseFloat(limpo);
}
function valorParaCampo(valor) { return valor.toFixed(2).replace(".", ","); }
function dataCurta(iso) {
  var meses = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  var partes = iso.split("-");
  return parseInt(partes[2], 10) + " de " + meses[parseInt(partes[1], 10) - 1];
}
function nomeDoMes(anoMes) {
  var nomes = ["janeiro","fevereiro","março","abril","maio","junho","julho",
               "agosto","setembro","outubro","novembro","dezembro"];
  var partes = anoMes.split("-");
  var nome = nomes[parseInt(partes[1], 10) - 1];
  return nome.charAt(0).toUpperCase() + nome.slice(1) + " de " + partes[0];
}
function diasAte(iso) {
  var alvo = new Date(iso + "T12:00:00");
  var hoje = new Date(hojeISO() + "T12:00:00");
  return Math.round((alvo - hoje) / 86400000);
}
function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, function (c) {
    return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
  });
}
function el(id) { return document.getElementById(id); }
function somar(lista) { return lista.reduce(function (t, item) { return t + item.valor; }, 0); }
function plural(n, singular, pluralTexto) { return n + " " + (n === 1 ? singular : pluralTexto); }

/* ---------- Salvar e carregar (localStorage) ---------- */
function carregar() {
  try {
    var salvo = localStorage.getItem(CHAVE);
    if (salvo) {
      var parsed = JSON.parse(salvo);
      if (Array.isArray(parsed.lancamentos) && Array.isArray(parsed.contas)) {
        if (!parsed.perfil) parsed.perfil = null;  /* dados da v1 ainda não têm perfil */
        return parsed;
      }
    }
  } catch (e) { /* se der erro, começa do zero */ }
  return { perfil: null, lancamentos: [], contas: [] };
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); }
  catch (e) { mostrarAviso("Não consegui salvar neste navegador."); }
}

/* Renda fixa do perfil (0 se a pessoa não tem ou ainda não respondeu) */
function rendaFixa() {
  if (dados.perfil && dados.perfil.rendaFixa && dados.perfil.rendaValor > 0) {
    return dados.perfil.rendaValor;
  }
  return 0;
}

/* ---------- Desenhar a tela inteira ---------- */
function desenhar() {
  desenharSaudacao();
  desenharPainel();
  desenharLista();
  desenharContas();
  desenharGrafico();
}
function desenharSaudacao() {
  var nome = dados.perfil && dados.perfil.nome ? dados.perfil.nome.split(" ")[0] : "";
  el("saudacaoNome").textContent = nome || "por aqui";
}
function lancamentosDoMes() {
  return dados.lancamentos.filter(function (l) { return l.data.slice(0, 7) === mesVisivel; });
}

function desenharPainel() {
  var doMes = lancamentosDoMes();
  var entradas = doMes.filter(function (l) { return l.tipo === "entrada"; });
  var gastos = doMes.filter(function (l) { return l.tipo === "gasto"; });
  var renda = rendaFixa();
  var totalEntradas = somar(entradas) + renda;   /* a renda fixa entra aqui, todo mês */
  var totalGastos = somar(gastos);
  var saldo = totalEntradas - totalGastos;

  el("mesNome").textContent = nomeDoMes(mesVisivel);
  el("mesResumo").textContent = mesVisivel === mesDeHoje() ? "mês atual" : "toque nas setas para navegar";
  el("saldoMes").textContent = moeda(saldo);
  el("saldoDetalhe").textContent = (doMes.length === 0 && renda === 0)
    ? "Nenhum lançamento neste mês ainda."
    : (saldo >= 0 ? "Sobrou dinheiro neste mês." : "Os gastos passaram das entradas neste mês.");
  el("totalEntradas").textContent = moeda(totalEntradas);
  el("qtdEntradas").textContent = renda > 0
    ? "inclui sua renda fixa de " + moeda(renda)
    : plural(entradas.length, "entrada lançada", "entradas lançadas");
  el("totalGastos").textContent = moeda(totalGastos);
  el("qtdGastos").textContent = plural(gastos.length, "gasto lançado", "gastos lançados");

  var pendentes = dados.contas.filter(function (c) { return !c.paga; });
  el("totalAPagar").textContent = moeda(somar(pendentes));
  var vencidas = pendentes.filter(function (c) { return diasAte(c.vencimento) < 0; }).length;
  el("qtdAPagar").textContent = pendentes.length === 0
    ? "Nenhuma conta pendente."
    : plural(pendentes.length, "conta pendente", "contas pendentes") +
      (vencidas > 0 ? " · " + plural(vencidas, "vencida", "vencidas") : "");
}

function etiquetaCategoria(nome) {
  return '<span class="etiqueta" style="--cat:' + corDaCategoria(nome) + '"><i></i>' + escapar(nome) + '</span>';
}

function desenharLista() {
  var busca = el("campoBusca").value.trim().toLowerCase();
  var categoria = el("filtroCategoria").value;
  var renda = rendaFixa();

  var visiveis = lancamentosDoMes().filter(function (l) {
    if (filtroTipo !== "todos" && l.tipo !== filtroTipo) return false;
    if (categoria && l.categoria !== categoria) return false;
    if (busca && (l.descricao + " " + l.categoria).toLowerCase().indexOf(busca) === -1) return false;
    return true;
  }).sort(function (a, b) { return b.data.localeCompare(a.data); });

  /* A renda fixa aparece fixada no topo da lista (não é um lançamento
     de verdade: não dá pra editar/excluir aqui, só no perfil). */
  var mostrarRenda = renda > 0 && filtroTipo !== "gasto" &&
    (!categoria || categoria === "Salário") &&
    (!busca || "renda fixa salário".indexOf(busca) !== -1);
  var linhaRenda = mostrarRenda
    ? '<li class="item renda-fixa">' +
      '<div class="icone-cat" style="--cat:' + corDaCategoria("Salário") + '" aria-hidden="true">S</div>' +
      '<div class="item-info"><div class="desc">Renda fixa do mês</div>' +
      '<div class="meta">' + etiquetaCategoria("Salário") + '<span>entra todo mês · edite no seu perfil</span></div></div>' +
      '<div class="item-valor entrada">+ ' + moeda(renda) + '</div></li>'
    : "";

  el("listaLancamentos").innerHTML = linhaRenda + visiveis.map(function (l) {
    var sinal = l.tipo === "entrada" ? "+" : "−";
    return '<li class="item">' +
      '<div class="icone-cat" style="--cat:' + corDaCategoria(l.categoria) + '" aria-hidden="true">' + escapar(l.categoria.charAt(0)) + '</div>' +
      '<div class="item-info"><div class="desc">' + escapar(l.descricao) + '</div>' +
      '<div class="meta">' + etiquetaCategoria(l.categoria) + '<span>' + dataCurta(l.data) + '</span></div></div>' +
      '<div class="item-valor ' + l.tipo + '">' + sinal + ' ' + moeda(l.valor) + '</div>' +
      '<div class="item-acoes">' +
        '<button type="button" class="btn-icone" data-editar="' + l.id + '" aria-label="Editar ' + escapar(l.descricao) + '">' + iconeLapis() + '</button>' +
        '<button type="button" class="btn-icone" data-excluir="' + l.id + '" aria-label="Excluir ' + escapar(l.descricao) + '">' + iconeLixeira() + '</button>' +
      '</div></li>';
  }).join("");

  var vazio = visiveis.length === 0 && !mostrarRenda;
  el("listaVazia").hidden = !vazio;
  if (vazio) {
    var filtrando = busca || categoria || filtroTipo !== "todos";
    el("listaVaziaTitulo").textContent = filtrando ? "Nada com esse filtro" : "Nada por aqui ainda";
    el("listaVaziaTexto").textContent = filtrando
      ? "Tente outra busca ou limpe os filtros para ver o mês inteiro."
      : "Adicione o primeiro lançamento do mês no formulário.";
  }
}

function desenharContas() {
  var visiveis = dados.contas.filter(function (c) {
    if (filtroConta === "pendentes") return !c.paga;
    if (filtroConta === "pagas") return c.paga;
    return true;
  }).sort(function (a, b) { return a.vencimento.localeCompare(b.vencimento); });

  el("listaContas").innerHTML = visiveis.map(function (c) {
    var status = statusDaConta(c);
    return '<li class="item item-conta' + (c.paga ? " paga" : "") + '">' +
      '<label class="marcar-paga"><input type="checkbox" data-pagar="' + c.id + '"' + (c.paga ? " checked" : "") +
        ' aria-label="Marcar ' + escapar(c.descricao) + ' como paga"></label>' +
      '<div class="item-info"><div class="desc">' + escapar(c.descricao) + '</div>' +
      '<div class="meta">' + etiquetaCategoria(c.categoria) + '<span>vence ' + dataCurta(c.vencimento) + '</span></div></div>' +
      '<span class="conta-status ' + status.classe + '">' + status.texto + '</span>' +
      '<div class="item-valor">' + moeda(c.valor) + '</div>' +
      '<div class="item-acoes">' +
        '<button type="button" class="btn-icone" data-editar-conta="' + c.id + '" aria-label="Editar conta ' + escapar(c.descricao) + '">' + iconeLapis() + '</button>' +
        '<button type="button" class="btn-icone" data-excluir-conta="' + c.id + '" aria-label="Excluir conta ' + escapar(c.descricao) + '">' + iconeLixeira() + '</button>' +
      '</div></li>';
  }).join("");
  el("contasVazias").hidden = visiveis.length !== 0;
}

function statusDaConta(conta) {
  if (conta.paga) return { classe: "paga", texto: "Paga" };
  var dias = diasAte(conta.vencimento);
  if (dias < 0) return { classe: "vencida", texto: dias === -1 ? "Venceu ontem" : "Vencida há " + (-dias) + " dias" };
  if (dias === 0) return { classe: "logo", texto: "Vence hoje" };
  if (dias === 1) return { classe: "logo", texto: "Vence amanhã" };
  if (dias <= 5) return { classe: "logo", texto: "Em " + dias + " dias" };
  return { classe: "ok", texto: "Em " + dias + " dias" };
}

function desenharGrafico() {
  var porCategoria = {};
  var totalGastos = 0;
  lancamentosDoMes().forEach(function (l) {
    if (l.tipo !== "gasto") return;
    porCategoria[l.categoria] = (porCategoria[l.categoria] || 0) + l.valor;
    totalGastos += l.valor;
  });
  var linhas = Object.keys(porCategoria).map(function (nome) {
    return { nome: nome, total: porCategoria[nome] };
  }).sort(function (a, b) { return b.total - a.total; });

  el("graficoVazio").hidden = linhas.length !== 0;
  el("legendaCategorias").style.display = linhas.length === 0 ? "none" : "";
  if (linhas.length === 0) {
    el("graficoCategorias").innerHTML = "";
    el("legendaCategorias").innerHTML = "";
    return;
  }
  var maior = linhas[0].total;
  el("graficoCategorias").innerHTML = linhas.map(function (linha) {
    var largura = Math.max(4, Math.round(linha.total / maior * 100));
    var pct = totalGastos > 0 ? Math.round(linha.total / totalGastos * 100) : 0;
    return '<div class="barra-linha" style="--cat:' + corDaCategoria(linha.nome) + '">' +
      '<span class="nome"><i></i>' + escapar(linha.nome) + '</span>' +
      '<div class="barra-trilha"><div class="barra-preenchida" style="width:' + largura + '%"></div></div>' +
      '<span class="total">' + moeda(linha.total) + ' <small>(' + pct + '%)</small></span></div>';
  }).join("");
  el("legendaCategorias").innerHTML = linhas.map(function (linha) {
    return etiquetaCategoria(linha.nome);
  }).join("");
}

function iconeLapis() {
  return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>';
}
function iconeLixeira() {
  return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';
}

/* ---------- Questionário de boas-vindas / editar perfil ---------- */
function definirRendaFixa(tem) {
  rendaFixaEscolha = tem;
  el("rendaSim").className = tem === true ? "ativo" : "";
  el("rendaNao").className = tem === false ? "ativo" : "";
  /* Só aparece (e só é obrigatório) quando a resposta é "Sim, todo mês";
     ao escolher "Não" — ou antes de responder — fica oculto e opcional.
     A validação no envio do formulário reforça a obrigatoriedade. */
  el("campoRendaValor").hidden = tem !== true;
  el("perfilRenda").required = tem === true;
  if (tem === true) el("perfilRenda").focus();
}
el("rendaSim").addEventListener("click", function () { definirRendaFixa(true); });
el("rendaNao").addEventListener("click", function () { definirRendaFixa(false); });

function abrirPerfil(editando) {
  var perfil = dados.perfil;
  el("boasVindasTitulo").innerHTML = editando
    ? 'Seu <span class="destaque">perfil</span>'
    : 'Bem-vindo ao <span class="destaque">DinDin</span>';
  el("btnSalvarPerfil").textContent = editando ? "Salvar" : "Começar a usar";
  el("btnCancelarPerfil").hidden = !editando;
  el("perfilNome").value = perfil ? perfil.nome : "";
  el("perfilRenda").value = perfil && perfil.rendaValor ? valorParaCampo(perfil.rendaValor) : "";
  definirRendaFixa(perfil ? !!perfil.rendaFixa : null);
  esconderErro("perfilErro");
  el("boasVindasFundo").classList.add("aberto");
  el("perfilNome").focus();
}
function fecharPerfil() { el("boasVindasFundo").classList.remove("aberto"); }
el("btnEditarPerfil").addEventListener("click", function () { abrirPerfil(true); });
el("btnCancelarPerfil").addEventListener("click", fecharPerfil);

el("formPerfil").addEventListener("submit", function (evento) {
  evento.preventDefault();
  var nome = el("perfilNome").value.trim();
  if (!nome) return mostrarErro("perfilErro", "Digite seu nome pra gente te chamar direitinho.");
  if (rendaFixaEscolha === null) return mostrarErro("perfilErro", "Conta pra gente: você tem renda fixa?");
  var valor = 0;
  if (rendaFixaEscolha) {
    valor = lerValor(el("perfilRenda").value);
    if (isNaN(valor) || valor <= 0) {
      return mostrarErro("perfilErro", "Como você tem renda fixa, informe quanto recebe por mês, ex.: 3.200,00.");
    }
    valor = Math.round(valor * 100) / 100;
  }
  esconderErro("perfilErro");
  dados.perfil = { nome: nome, rendaFixa: rendaFixaEscolha, rendaValor: valor };
  salvar();
  fecharPerfil();
  desenhar();
  mostrarAviso("Pronto, " + nome.split(" ")[0] + "! Seu mês já está organizado.");
});

/* ---------- Formulário de lançamento ---------- */
function preencherCategorias(select, tipo, selecionada) {
  select.innerHTML = CATEGORIAS[tipo].map(function (nome) {
    return '<option value="' + nome + '"' + (nome === selecionada ? " selected" : "") + '>' + nome + '</option>';
  }).join("");
}
function definirTipo(tipo) {
  tipoFormulario = tipo;
  el("tipoGasto").className = tipo === "gasto" ? "ativo-gasto" : "";
  el("tipoEntrada").className = tipo === "entrada" ? "ativo-entrada" : "";
  var atual = el("campoCategoria").value;
  preencherCategorias(el("campoCategoria"), tipo,
    CATEGORIAS[tipo].indexOf(atual) !== -1 ? atual : CATEGORIAS[tipo][0]);
  el("btnSalvar").textContent = editandoId
    ? "Salvar alterações"
    : (tipo === "gasto" ? "Adicionar gasto" : "Adicionar entrada");
}
function limparFormulario() {
  editandoId = null;
  el("formLancamento").reset();
  el("campoData").value = hojeISO();
  el("formTitulo").textContent = "Novo lançamento";
  el("btnCancelarEdicao").hidden = true;
  esconderErro("formErro");
  definirTipo(tipoFormulario);
}
function mostrarErro(id, mensagem) {
  var caixa = el(id);
  caixa.textContent = mensagem;
  caixa.className = "erro visivel";
}
function esconderErro(id) { el(id).className = "erro"; }

el("tipoGasto").addEventListener("click", function () { definirTipo("gasto"); });
el("tipoEntrada").addEventListener("click", function () { definirTipo("entrada"); });
el("btnCancelarEdicao").addEventListener("click", limparFormulario);

el("formLancamento").addEventListener("submit", function (evento) {
  evento.preventDefault();
  var descricao = el("campoDescricao").value.trim();
  var valor = lerValor(el("campoValor").value);
  var data = el("campoData").value;
  if (!descricao) return mostrarErro("formErro", "Escreva uma descrição, nem que seja curtinha.");
  if (isNaN(valor) || valor <= 0) return mostrarErro("formErro", "Informe um valor maior que zero, ex.: 49,90.");
  if (!data) return mostrarErro("formErro", "Escolha a data do lançamento.");
  esconderErro("formErro");

  var lancamento = {
    id: editandoId || novoId(),
    tipo: tipoFormulario,
    descricao: descricao,
    valor: Math.round(valor * 100) / 100,
    categoria: el("campoCategoria").value,
    data: data
  };
  if (editandoId) {
    dados.lancamentos = dados.lancamentos.map(function (l) {
      return l.id === editandoId ? lancamento : l;
    });
    mostrarAviso("Lançamento atualizado.");
  } else {
    dados.lancamentos.push(lancamento);
    mostrarAviso(tipoFormulario === "gasto" ? "Gasto registrado." : "Entrada registrada.");
  }
  mesVisivel = data.slice(0, 7);
  salvar();
  limparFormulario();
  desenhar();
});

/* ---------- Formulário de conta (sempre visível na tela) ---------- */
function limparFormularioConta() {
  editandoContaId = null;
  el("formConta").reset();
  el("contaVencimento").value = somarDias(7);
  preencherCategorias(el("contaCategoria"), "gasto", "Contas");
  el("contaFormTitulo").textContent = "Nova conta a pagar";
  el("btnSalvarConta").textContent = "Adicionar conta";
  el("btnCancelarConta").hidden = true;
  esconderErro("contaErro");
}
el("btnCancelarConta").addEventListener("click", limparFormularioConta);

el("formConta").addEventListener("submit", function (evento) {
  evento.preventDefault();
  var descricao = el("contaDescricao").value.trim();
  var valor = lerValor(el("contaValor").value);
  var vencimento = el("contaVencimento").value;
  if (!descricao) return mostrarErro("contaErro", "Escreva o nome da conta, ex.: Internet.");
  if (isNaN(valor) || valor <= 0) return mostrarErro("contaErro", "Informe um valor maior que zero, ex.: 119,90.");
  if (!vencimento) return mostrarErro("contaErro", "Escolha a data de vencimento.");
  esconderErro("contaErro");

  if (editandoContaId) {
    dados.contas = dados.contas.map(function (c) {
      if (c.id !== editandoContaId) return c;
      c.descricao = descricao;
      c.valor = Math.round(valor * 100) / 100;
      c.categoria = el("contaCategoria").value;
      c.vencimento = vencimento;
      return c;
    });
    mostrarAviso("Conta atualizada.");
  } else {
    dados.contas.push({
      id: novoId(), descricao: descricao,
      valor: Math.round(valor * 100) / 100,
      categoria: el("contaCategoria").value,
      vencimento: vencimento, paga: false, lancamentoId: null
    });
    mostrarAviso("Conta cadastrada. Te lembro pelo selo de vencimento.");
  }
  salvar();
  limparFormularioConta();
  desenhar();
});

/* Marcar conta como paga cria o gasto; desmarcar remove o gasto. */
function alternarContaPaga(id, paga) {
  var conta = dados.contas.filter(function (c) { return c.id === id; })[0];
  if (!conta) return;
  conta.paga = paga;
  if (paga) {
    var lancamento = {
      id: novoId(), tipo: "gasto", descricao: conta.descricao,
      valor: conta.valor, categoria: conta.categoria, data: hojeISO()
    };
    dados.lancamentos.push(lancamento);
    conta.lancamentoId = lancamento.id;
    mostrarAviso("Conta paga e lançada como gasto de hoje.");
  } else {
    dados.lancamentos = dados.lancamentos.filter(function (l) { return l.id !== conta.lancamentoId; });
    conta.lancamentoId = null;
    mostrarAviso("Conta voltou para pendente e o gasto foi removido.");
  }
  salvar();
  desenhar();
}

/* ---------- Cliques nas listas (editar / excluir / pagar) ---------- */
document.addEventListener("click", function (evento) {
  var alvo = evento.target.closest("[data-editar],[data-excluir],[data-editar-conta],[data-excluir-conta]");
  if (!alvo) return;

  if (alvo.hasAttribute("data-editar")) {
    var l = dados.lancamentos.filter(function (x) { return x.id === alvo.getAttribute("data-editar"); })[0];
    if (!l) return;
    editandoId = l.id;
    definirTipo(l.tipo);
    preencherCategorias(el("campoCategoria"), l.tipo, l.categoria);
    el("campoDescricao").value = l.descricao;
    el("campoValor").value = valorParaCampo(l.valor);
    el("campoData").value = l.data;
    el("formTitulo").textContent = "Editar lançamento";
    el("btnSalvar").textContent = "Salvar alterações";
    el("btnCancelarEdicao").hidden = false;
    el("blocoFormulario").scrollIntoView({ behavior: "smooth", block: "start" });
    el("campoDescricao").focus();
  }
  if (alvo.hasAttribute("data-excluir")) {
    var excluir = dados.lancamentos.filter(function (x) { return x.id === alvo.getAttribute("data-excluir"); })[0];
    if (!excluir) return;
    pedirConfirmacao("Excluir lançamento?",
      '"' + excluir.descricao + '" (' + moeda(excluir.valor) + ') sai da lista e do saldo do mês.',
      function () {
        dados.lancamentos = dados.lancamentos.filter(function (x) { return x.id !== excluir.id; });
        dados.contas.forEach(function (c) {
          if (c.lancamentoId === excluir.id) { c.paga = false; c.lancamentoId = null; }
        });
        if (editandoId === excluir.id) limparFormulario();
        salvar(); desenhar();
        mostrarAviso("Lançamento excluído.");
      });
  }
  if (alvo.hasAttribute("data-editar-conta")) {
    var c = dados.contas.filter(function (x) { return x.id === alvo.getAttribute("data-editar-conta"); })[0];
    if (!c) return;
    editandoContaId = c.id;
    el("contaDescricao").value = c.descricao;
    el("contaValor").value = valorParaCampo(c.valor);
    el("contaVencimento").value = c.vencimento;
    preencherCategorias(el("contaCategoria"), "gasto", c.categoria);
    el("contaFormTitulo").textContent = "Editar conta";
    el("btnSalvarConta").textContent = "Salvar alterações";
    el("btnCancelarConta").hidden = false;
    el("blocoContaForm").scrollIntoView({ behavior: "smooth", block: "start" });
    el("contaDescricao").focus();
  }
  if (alvo.hasAttribute("data-excluir-conta")) {
    var contaExcluir = dados.contas.filter(function (x) { return x.id === alvo.getAttribute("data-excluir-conta"); })[0];
    if (!contaExcluir) return;
    pedirConfirmacao("Excluir conta?",
      '"' + contaExcluir.descricao + '" (' + moeda(contaExcluir.valor) + ') sai da lista de contas.' +
      (contaExcluir.paga ? " O gasto já lançado continua no mês." : ""),
      function () {
        dados.contas = dados.contas.filter(function (x) { return x.id !== contaExcluir.id; });
        if (editandoContaId === contaExcluir.id) limparFormularioConta();
        salvar(); desenhar();
        mostrarAviso("Conta excluída.");
      });
  }
});
document.addEventListener("change", function (evento) {
  var caixa = evento.target.closest("[data-pagar]");
  if (caixa) alternarContaPaga(caixa.getAttribute("data-pagar"), caixa.checked);
});

/* ---------- Índice lateral: abrir, fechar e navegar ---------- */
function ehCelular() { return window.matchMedia("(max-width: 760px)").matches; }
function fecharMenuCelular() {
  el("menuLateral").classList.remove("aberto");
  el("menuFundo").classList.remove("visivel");
}
el("btnRecolher").addEventListener("click", function () {
  if (ehCelular()) { fecharMenuCelular(); return; }
  var recolhido = document.body.classList.toggle("menu-recolhido");
  el("btnRecolher").setAttribute("aria-label", recolhido ? "Abrir o índice" : "Fechar o índice");
});
el("btnAbrirMenu").addEventListener("click", function () {
  el("menuLateral").classList.add("aberto");
  el("menuFundo").classList.add("visivel");
});
el("menuFundo").addEventListener("click", fecharMenuCelular);
/* Com o índice recolhido, clicar na lupinha abre o índice e foca a busca */
el("menuBusca").addEventListener("click", function () {
  if (document.body.classList.contains("menu-recolhido") && !ehCelular()) {
    document.body.classList.remove("menu-recolhido");
    el("campoBusca").focus();
  }
});
document.querySelectorAll("[data-nav]").forEach(function (item) {
  item.addEventListener("click", fecharMenuCelular);
});
/* Destaca no índice a seção que está na tela */
if ("IntersectionObserver" in window) {
  var observador = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (entrada) {
      if (!entrada.isIntersecting) return;
      document.querySelectorAll("[data-nav]").forEach(function (item) {
        item.classList.toggle("ativo", item.getAttribute("data-nav") === entrada.target.id);
      });
    });
  }, { rootMargin: "-30% 0px -55% 0px" });
  ["inicio", "transacoes", "contas", "relatorios", "importacoes"].forEach(function (id) {
    observador.observe(el(id));
  });
}

/* ---------- Navegação de mês, busca e filtros ---------- */
function mudarMes(delta) {
  var partes = mesVisivel.split("-");
  var data = new Date(parseInt(partes[0], 10), parseInt(partes[1], 10) - 1 + delta, 1);
  mesVisivel = data.getFullYear() + "-" + pad(data.getMonth() + 1);
  desenhar();
}
el("mesAnterior").addEventListener("click", function () { mudarMes(-1); });
el("mesSeguinte").addEventListener("click", function () { mudarMes(1); });
/* Pesquisar no índice filtra a lista de Transações na hora */
el("campoBusca").addEventListener("input", desenharLista);
el("campoBusca").addEventListener("keydown", function (evento) {
  if (evento.key === "Enter") {
    evento.preventDefault();
    fecharMenuCelular();
    el("transacoes").scrollIntoView({ behavior: "smooth", block: "start" });
  }
});
el("filtroCategoria").addEventListener("change", desenharLista);

el("filtrosTipo").addEventListener("click", function (evento) {
  var chip = evento.target.closest("[data-filtro-tipo]");
  if (!chip) return;
  filtroTipo = chip.getAttribute("data-filtro-tipo");
  ativarChip("filtrosTipo", chip);
  desenharLista();
});
el("filtrosContas").addEventListener("click", function (evento) {
  var chip = evento.target.closest("[data-filtro-conta]");
  if (!chip) return;
  filtroConta = chip.getAttribute("data-filtro-conta");
  ativarChip("filtrosContas", chip);
  desenharContas();
});
function ativarChip(containerId, chipAtivo) {
  el(containerId).querySelectorAll(".chip").forEach(function (chip) {
    chip.classList.toggle("ativo", chip === chipAtivo);
  });
}

/* ---------- Exportar, backup e apagar ---------- */
function baixarArquivo(nome, conteudo, tipo) {
  var blob = new Blob([conteudo], { type: tipo });
  var url = URL.createObjectURL(blob);
  var link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}
el("btnExportarCsv").addEventListener("click", function () {
  /* A coluna cor_categoria leva a cor da categoria junto na exportação */
  var linhas = ["data;tipo;descricao;categoria;cor_categoria;valor"];
  dados.lancamentos.slice()
    .sort(function (a, b) { return a.data.localeCompare(b.data); })
    .forEach(function (l) {
      linhas.push([l.data, l.tipo, '"' + l.descricao.replace(/"/g, '""') + '"',
        l.categoria, corDaCategoria(l.categoria), valorParaCampo(l.valor)].join(";"));
    });
  baixarArquivo("dindin.csv", "﻿" + linhas.join("\n"), "text/csv;charset=utf-8");
  mostrarAviso("CSV baixado — abre no Excel ou Google Planilhas.");
});
el("btnBackup").addEventListener("click", function () {
  baixarArquivo("dindin-backup.json", JSON.stringify(dados, null, 2), "application/json");
  mostrarAviso("Backup baixado. Guarde esse arquivo com carinho.");
});
el("btnImportar").addEventListener("click", function () { el("arquivoBackup").click(); });
el("arquivoBackup").addEventListener("change", function (evento) {
  var arquivo = evento.target.files[0];
  if (!arquivo) return;
  arquivo.text().then(function (texto) {
    try {
      var restaurado = JSON.parse(texto);
      if (!Array.isArray(restaurado.lancamentos) || !Array.isArray(restaurado.contas)) throw new Error("formato");
      if (!restaurado.perfil) restaurado.perfil = dados.perfil;  /* backup antigo: mantém o perfil atual */
      pedirConfirmacao("Restaurar backup?",
        "Isso substitui os dados atuais pelos do arquivo (" +
        plural(restaurado.lancamentos.length, "lançamento", "lançamentos") + " e " +
        plural(restaurado.contas.length, "conta", "contas") + ").",
        function () {
          dados = restaurado;
          salvar(); limparFormulario(); limparFormularioConta(); desenhar();
          mostrarAviso("Backup restaurado.");
        }, "Restaurar");
    } catch (e) {
      mostrarAviso("Esse arquivo não parece um backup válido.");
    }
    evento.target.value = "";
  });
});
el("btnApagarTudo").addEventListener("click", function () {
  pedirConfirmacao("Apagar tudo?",
    "Todos os lançamentos e contas somem deste navegador (seu nome e renda ficam). Se quiser, baixe um backup antes.",
    function () {
      dados = { perfil: dados.perfil, lancamentos: [], contas: [] };
      salvar(); limparFormulario(); limparFormularioConta(); desenhar();
      mostrarAviso("Tudo apagado. Começando do zero.");
    }, "Apagar tudo");
});

/* ---------- Modal de confirmação e aviso flutuante ---------- */
var acaoConfirmada = null;
function pedirConfirmacao(titulo, texto, acao, rotuloBotao) {
  el("modalTitulo").textContent = titulo;
  el("modalTexto").textContent = texto;
  el("modalConfirmar").textContent = rotuloBotao || "Excluir";
  acaoConfirmada = acao;
  el("modalFundo").classList.add("aberto");
  el("modalCancelar").focus();
}
function fecharModal() {
  el("modalFundo").classList.remove("aberto");
  acaoConfirmada = null;
}
el("modalCancelar").addEventListener("click", fecharModal);
el("modalFundo").addEventListener("click", function (evento) {
  if (evento.target === el("modalFundo")) fecharModal();
});
el("modalConfirmar").addEventListener("click", function () {
  var acao = acaoConfirmada;
  fecharModal();
  if (acao) acao();
});
document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape") { fecharModal(); fecharMenuCelular(); }
});

var avisoTimer = null;
function mostrarAviso(mensagem) {
  var aviso = el("aviso");
  aviso.textContent = mensagem;
  aviso.classList.add("visivel");
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(function () { aviso.classList.remove("visivel"); }, 3200);
}

/* ---------- Primeira abertura ---------- */
(function iniciar() {
  var todas = CATEGORIAS.entrada.concat(CATEGORIAS.gasto)
    .filter(function (nome, i, lista) { return lista.indexOf(nome) === i; })
    .sort();
  el("filtroCategoria").innerHTML = '<option value="">Todas as categorias</option>' +
    todas.map(function (nome) { return '<option value="' + nome + '">' + nome + '</option>'; }).join("");

  limparFormulario();
  limparFormularioConta();
  desenhar();
  /* Primeira vez (sem perfil salvo): abre o questionariozinho.
     Nas próximas aberturas, vai direto pro "Olá, [nome]". */
  if (!dados.perfil) abrirPerfil(false);
})();
