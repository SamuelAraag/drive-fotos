import { avisarSalto, rolarSemContar, estaNaPista, estaTocando, estaVoltando, registrarLista } from './volta-ao-inicio.js';

const ALVO = 60;
const PRIMEIRAS = 150;
const LIMITE_AO_REDESENHAR = 400;
const MARGEM_PARA_MONTAR = 1500;
const MARGEM_PARA_SOLTAR = 3000;
const TEMPO_EM_USO = 2500;
const FOLGA = 4;
const soToque = matchMedia('(pointer: coarse)');
const fotosNaFaixa = () => (soToque.matches ? 600 : Infinity);
const maiorFaixa = () => (soToque.matches ? 900 : Infinity);
const FOTOS_DE_SOBRA = 150;
const ROLAGEM_PARADA = 250;

export function arrumarFilhos(pai, filhos) {
  const ficam = new Set(filhos);
  for (const no of [...pai.children]) if (!ficam.has(no)) no.remove();
  let atual = pai.firstElementChild;
  for (const no of filhos) {
    if (no === atual) atual = atual.nextElementSibling;
    else pai.insertBefore(no, atual);
  }
}

export function separarEmBlocos(grupos, { largura, colunas, vao, vaoDoDia, larguraDoTitulo, umPorLinha }, { cortes = new Set(), limite = ALVO } = {}) {
  const lado = (largura - (colunas - 1) * vao) / colunas;
  const blocos = [];
  let bloco = null;
  let x = 0;
  for (const grupo of grupos) {
    const cheia = umPorLinha || grupo.fotos.length >= colunas;
    const ocupa = cheia ? largura : Math.min(largura, Math.max(grupo.fotos.length * (lado + vao) - vao, larguraDoTitulo(grupo.dia)));
    const sobra = largura - (x + vaoDoDia + ocupa);
    const novaLinha = x === 0 || sobra < 0;
    const certa = x === 0 || cheia || sobra < -FOLGA;
    const jaCortava = cortes.has(grupo.dia);
    if (!bloco || (certa && novaLinha && (jaCortava || bloco.fotos >= limite))) {
      bloco = { grupos: [], linhas: [], fotos: 0 };
      blocos.push(bloco);
      x = 0;
    }
    const fileiras = Math.ceil(grupo.fotos.length / colunas);
    if (x === 0 || novaLinha) {
      bloco.linhas.push(fileiras);
      x = ocupa;
    } else {
      bloco.linhas[bloco.linhas.length - 1] = Math.max(bloco.linhas.at(-1), fileiras);
      x += vaoDoDia + ocupa;
    }
    bloco.grupos.push(grupo);
    bloco.fotos += grupo.fotos.length;
  }
  return blocos;
}

export function alturaDoBloco(linhas, { largura, colunas, vao, vaoDaLinha, alturaDoTitulo }) {
  const lado = Math.floor(((largura - (colunas - 1) * vao) / colunas - 0.1) * 64) / 64;
  return linhas.reduce((soma, fileiras) => soma + alturaDoTitulo + vao + fileiras * (lado + vao) - vao, (linhas.length - 1) * vaoDaLinha);
}

export function criarJanela({ grade, regua, desenharGrupo, soltarQuadros, tituloDoDia, mesDoDia, emUso, aoMudar, aoTrocarDeFaixa }) {
  const pincel = document.createElement('canvas').getContext('2d');
  let blocos = [];
  let porDia = new Map();
  let grupos = [];
  let medidas = null;
  let espera = null;
  let marcado = false;
  let inicio = 0;
  let fim = 0;
  let parada = null;

  const presentes = () => blocos.slice(inicio, fim);
  const somar = (lista) => lista.reduce((soma, { fotos }) => soma + fotos, 0);

  function amostraDeDia() {
    const amostra = document.createElement('div');
    amostra.className = 'dia';
    amostra.innerHTML = '<div class="dia__cabeca"><h3 class="dia__titulo">Hoje</h3><label class="dia__selecao"><input type="checkbox"></label></div><ul class="grade"></ul>';
    return amostra;
  }

  function medir() {
    const largura = grade.getBoundingClientRect().width;
    if (largura === 0) return null;
    const montado = grade.querySelector('.dia');
    const dia = montado ?? amostraDeDia();
    if (!montado) grade.append(dia);
    const estilo = getComputedStyle(grade);
    const cabeca = dia.querySelector('.dia__cabeca');
    const letra = getComputedStyle(dia.querySelector('.dia__titulo'));
    const selecionando = grade.classList.contains('grade--selecao');
    const extra = selecionando ? dia.querySelector('.dia__selecao').getBoundingClientRect().width + parseFloat(getComputedStyle(cabeca).columnGap) : 0;
    pincel.font = `${letra.fontWeight} ${letra.fontSize} ${letra.fontFamily}`;
    const medida = {
      largura,
      colunas: Number(estilo.getPropertyValue('--colunas')),
      vao: parseFloat(getComputedStyle(dia.querySelector('.grade')).columnGap),
      vaoDaLinha: parseFloat(estilo.rowGap),
      vaoDoDia: parseFloat(estilo.columnGap),
      umPorLinha: !matchMedia('(min-width: 900px)').matches,
      alturaDoTitulo: cabeca.getBoundingClientRect().height,
      larguraDoTitulo: (qual) => pincel.measureText(tituloDoDia(qual)).width + extra,
    };
    if (!montado) dia.remove();
    return medida;
  }

  const altura = (bloco) => (medidas ? alturaDoBloco(bloco.linhas, medidas) : bloco.fotos * 40);
  const reservar = (bloco) => (bloco.no.style.height = bloco.montado ? '' : `${bloco.altura}px`);

  function montar(bloco, aproveitar) {
    arrumarFilhos(bloco.no, bloco.grupos.map((grupo) => desenharGrupo(grupo, aproveitar)));
    bloco.montado = true;
    reservar(bloco);
  }

  function soltar(bloco) {
    bloco.altura = bloco.no.getBoundingClientRect().height || bloco.altura;
    soltarQuadros([...bloco.no.querySelectorAll('.grade__quadro')]);
    bloco.montado = false;
    bloco.no.replaceChildren();
    reservar(bloco);
  }

  function montarSemPular(lista) {
    const rolagem = scrollY;
    const acima = lista.map((bloco) => [bloco, bloco.no.getBoundingClientRect()]).filter(([, caixa]) => caixa.height > 0 && caixa.bottom <= 0);
    for (const bloco of lista) montar(bloco);
    const andou = acima.reduce((soma, [bloco, antes]) => soma + bloco.no.getBoundingClientRect().height - antes.height, 0);
    rolarSemContar(andou, rolagem);
  }

  function ajustar() {
    marcado = false;
    if (estaNaPista() || blocos.length === 0 || grade.getClientRects().length === 0) return;
    const agora = performance.now();
    const entram = [];
    const saem = [];
    crescerParaBaixo();
    for (const bloco of presentes()) {
      const { top, bottom } = bloco.no.getBoundingClientRect();
      if (!bloco.montado && bottom > -MARGEM_PARA_MONTAR && top < innerHeight + MARGEM_PARA_MONTAR) entram.push(bloco);
      else if (bloco.montado && (bottom < -MARGEM_PARA_SOLTAR || top > innerHeight + MARGEM_PARA_SOLTAR)) saem.push(bloco);
    }
    const podemSair = saem.filter((bloco) => !(bloco.usadoEm && agora - bloco.usadoEm < TEMPO_EM_USO) && !emUso(bloco.no));
    for (const bloco of podemSair) soltar(bloco);
    if (entram.length > 0) montarSemPular(entram);
    if (saem.length > podemSair.length) agendarVolta();
    if (entram.length + podemSair.length > 0) aoMudar();
  }

  function crescerParaBaixo() {
    if (estaVoltando()) return;
    while (fim < blocos.length && somar(presentes()) < maiorFaixa() && grade.getBoundingClientRect().bottom < innerHeight + MARGEM_PARA_SOLTAR) {
      const bloco = blocos[fim];
      reservar(bloco);
      grade.append(bloco.no);
      fim++;
    }
  }

  function faixaEmVolta(meio) {
    let de = meio;
    let ate = meio + 1;
    let acima = 0;
    let abaixo = 0;
    const cabe = () => blocos[meio].fotos + acima + abaixo < fotosNaFaixa();
    while ((de > 0 || ate < blocos.length) && (cabe() || (de === meio && de > 0) || (ate === meio + 1 && ate < blocos.length))) {
      if (ate >= blocos.length || (de > 0 && acima <= abaixo)) acima += blocos[--de].fotos;
      else abaixo += blocos[ate++].fotos;
    }
    return [de, ate];
  }

  function trocarFaixa(de, ate) {
    if (de === inicio && ate === fim) return;
    const ficam = new Set(blocos.slice(de, ate));
    for (const bloco of presentes()) if (bloco.montado && !ficam.has(bloco)) soltar(bloco);
    inicio = de;
    fim = ate;
    arrumarFilhos(grade, presentes().map(({ no }) => no));
    aoTrocarDeFaixa(inicio === 0);
  }

  function trocarSemPular(de, ate) {
    const rolagem = scrollY;
    const ancora = presentes().find(({ no }) => no.getBoundingClientRect().bottom > 0)?.no;
    const antes = ancora?.getBoundingClientRect().top;
    trocarFaixa(de, ate);
    const andou = ancora?.isConnected ? ancora.getBoundingClientRect().top - antes : 0;
    rolarSemContar(andou, rolagem);
  }

  function recentrar() {
    if (blocos.length === 0 || estaNaPista() || estaVoltando() || grade.getClientRects().length === 0 || document.querySelector('dialog[open]')) return;
    if (estaTocando()) {
      esperarParada();
      return;
    }
    const meio = blocos.findIndex(({ no }, qual) => qual >= inicio && qual < fim && no.getBoundingClientRect().bottom > innerHeight / 2);
    if (meio < 0) return;
    const falta = (inicio > 0 && somar(blocos.slice(inicio, meio)) < FOTOS_DE_SOBRA) || (fim < blocos.length && somar(blocos.slice(meio, fim)) < FOTOS_DE_SOBRA);
    if (!falta && somar(presentes()) < maiorFaixa()) return;
    trocarSemPular(...faixaEmVolta(meio));
    ajustar();
  }

  function esperarParada() {
    clearTimeout(parada);
    parada = setTimeout(() => {
      try {
        recentrar();
      } catch (erro) {
        console.error(erro);
      }
    }, ROLAGEM_PARADA);
  }

  function irAoInicio() {
    if (blocos.length > 0) trocarFaixa(...faixaEmVolta(0));
  }

  function medirPercurso() {
    const vao = medidas?.vaoDaLinha ?? 0;
    let y = 0;
    const comecos = blocos.map(({ altura: alto }) => {
      const comeco = y;
      y += alto + vao;
      return comeco;
    });
    return { comecos, total: Math.max(1, y - vao - innerHeight) };
  }

  function percurso() {
    const { comecos, total } = medirPercurso();
    const marcos = blocos.flatMap(({ altura: alto, grupos: dias }, bloco) => dias.map(({ dia }, qual) => ({ y: comecos[bloco] + (alto * qual) / dias.length, texto: mesDoDia(dia) })));
    return { marcos, total };
  }

  function ondeEsta() {
    if (blocos.length === 0 || grade.getClientRects().length === 0) return null;
    const { comecos, total } = medirPercurso();
    const qual = Math.max(inicio, blocos.findIndex(({ no }, posicao) => posicao >= inicio && posicao < fim && no.getBoundingClientRect().bottom > 0));
    const { top, height } = blocos[qual].no.getBoundingClientRect();
    const dentro = Math.min(1, Math.max(0, -top / Math.max(1, height)));
    const { grupos: dias, altura: alto } = blocos[qual];
    return {
      total,
      fracao: Math.min(1, (comecos[qual] + dentro * alto) / total),
      texto: mesDoDia(dias[Math.min(dias.length - 1, Math.floor(dentro * dias.length))].dia),
    };
  }

  function irParaFracao(fracao) {
    if (blocos.length === 0) return;
    const { comecos, total } = medirPercurso();
    if (fracao <= 0) {
      irAoInicio();
      scrollTo({ top: 0, behavior: 'instant' });
    } else {
      const alvo = Math.min(1, fracao) * total;
      const qual = Math.max(0, comecos.findLastIndex((comeco) => comeco <= alvo));
      trocarFaixa(...faixaEmVolta(qual));
      usar(blocos[qual]);
      for (let vez = 0; vez < 2; vez++) {
        const { top, height } = blocos[qual].no.getBoundingClientRect();
        const dentro = Math.min(1, (alvo - comecos[qual]) / Math.max(1, blocos[qual].altura));
        scrollBy({ top: top + dentro * height, behavior: 'instant' });
        ajustar();
      }
    }
    ajustar();
    avisarSalto();
    aoMudar();
  }

  function anoVizinho(passo) {
    const { comecos, total } = medirPercurso();
    const anos = [];
    blocos.forEach(({ altura: alto, grupos: dias }, bloco) => dias.forEach(({ dia }, qual) => {
      if (anos.at(-1)?.ano !== dia.slice(0, 4)) anos.push({ ano: dia.slice(0, 4), fracao: Math.min(1, (comecos[bloco] + (alto * qual) / dias.length + 1) / total) });
    }));
    const { fracao } = ondeEsta();
    const atual = Math.max(0, anos.findLastIndex((cada) => cada.fracao <= fracao + 0.0005));
    return atual + passo <= 0 ? 0 : anos[Math.min(anos.length - 1, atual + passo)].fracao;
  }

  function trazerDia(dia) {
    const qual = blocos.indexOf(porDia.get(dia));
    if (qual < 0) return false;
    const estavaFora = qual < inicio || qual >= fim;
    if (estavaFora) trocarFaixa(...faixaEmVolta(qual));
    usar(blocos[qual]);
    return estavaFora;
  }

  function agendarVolta() {
    clearTimeout(espera);
    espera = setTimeout(ajustar, TEMPO_EM_USO + 100);
  }

  function pedirAjuste() {
    if (marcado) return;
    marcado = true;
    requestAnimationFrame(ajustar);
  }

  function diasPorPerto() {
    const acima = [];
    const daqui = [];
    for (const secao of grade.querySelectorAll('.dia')) {
      const { dia } = secao.querySelector('.dia__cabeca').dataset;
      if (secao.contains(document.activeElement)) daqui.unshift(dia);
      else if (secao.getBoundingClientRect().bottom < 0) acima.unshift(dia);
      else daqui.push(dia);
    }
    return [...daqui, ...acima];
  }

  function redesenhar(novos, aproveitar = {}, { recortar = false } = {}) {
    grupos = novos;
    medidas = medir() ?? medidas;
    const diasMontados = diasPorPerto();
    const noComeco = inicio === 0;
    const diaVisto = [...grade.querySelectorAll('.dia')].find((secao) => secao.getBoundingClientRect().bottom > 0)?.querySelector('.dia__cabeca').dataset.dia;
    const cortes = new Set(recortar ? [] : blocos.map((bloco) => bloco.grupos[0].dia));
    const usados = new Set();
    const antigos = porDia;
    const provisorias = { largura: 1000, colunas: 6, vao: 8, vaoDoDia: 16, umPorLinha: true, larguraDoTitulo: () => 0 };
    blocos = separarEmBlocos(grupos, medidas ?? provisorias, { cortes, limite: cortes.size > 0 ? ALVO * 2 : ALVO });
    porDia = new Map();
    let primeiras = 0;
    for (const bloco of blocos) {
      const antigo = bloco.grupos.map(({ dia }) => antigos.get(dia)).find((candidato) => candidato && !usados.has(candidato.no));
      bloco.no = antigo?.no ?? document.createElement('div');
      bloco.no.className = 'bloco';
      bloco.usadoEm = antigo?.usadoEm;
      bloco.altura = altura(bloco);
      usados.add(bloco.no);
      for (const { dia } of bloco.grupos) porDia.set(dia, bloco);
      bloco.montado = diasMontados.length === 0 && Boolean(medidas) && primeiras < PRIMEIRAS;
      primeiras += bloco.fotos;
    }
    let mantidas = 0;
    for (const dia of diasMontados) {
      const bloco = porDia.get(dia);
      if (!bloco || bloco.montado) continue;
      if (mantidas >= LIMITE_AO_REDESENHAR) break;
      bloco.montado = true;
      mantidas += bloco.fotos;
    }
    const visto = diaVisto === undefined ? 0 : Math.max(0, blocos.indexOf(porDia.get(diaVisto)) >= 0 ? blocos.indexOf(porDia.get(diaVisto)) : blocos.findIndex((bloco) => bloco.grupos.at(-1).dia <= diaVisto));
    const doComeco = blocos.length > 0 ? faixaEmVolta(0) : [0, 0];
    const sobraEmbaixo = doComeco[1] === blocos.length || somar(blocos.slice(visto, doComeco[1])) > FOTOS_DE_SOBRA;
    [inicio, fim] = blocos.length === 0 || (noComeco && visto < doComeco[1] && sobraEmbaixo) ? doComeco : faixaEmVolta(visto);
    aoTrocarDeFaixa(inicio === 0);
    for (const [qual, bloco] of blocos.entries()) {
      if (qual < inicio || qual >= fim) bloco.montado = false;
      if (bloco.montado) montar(bloco, aproveitar);
      else {
        bloco.no.replaceChildren();
        reservar(bloco);
      }
    }
    arrumarFilhos(grade, presentes().map(({ no }) => no));
    avisarSalto();
  }

  function remedir() {
    medidas = medir() ?? medidas;
    if (!medidas) return;
    for (const bloco of blocos) {
      bloco.linhas = separarEmBlocos(bloco.grupos, medidas, { limite: Infinity })[0].linhas;
      bloco.altura = altura(bloco);
      reservar(bloco);
    }
  }

  function usar(bloco) {
    if (!bloco) return;
    bloco.usadoEm = performance.now();
    if (!bloco.montado) {
      montarSemPular([bloco]);
      aoMudar();
    }
    agendarVolta();
  }

  function usarEmVolta(no) {
    const posicao = blocos.findIndex((bloco) => bloco.no.contains(no));
    if (posicao < 0) return;
    trocarSemPular(Math.max(0, Math.min(inicio, posicao - 1)), Math.min(blocos.length, Math.max(fim, posicao + 2)));
    const { top, bottom } = no.getBoundingClientRect();
    const perto = presentes().filter((bloco, qual) => {
      if (Math.abs(qual + inicio - posicao) <= 1) return true;
      const caixa = bloco.no.getBoundingClientRect();
      return caixa.bottom > top - innerHeight * 1.5 && caixa.top < bottom + innerHeight * 1.5;
    });
    for (const bloco of perto) usar(bloco);
  }

  let larguraVista = 0;
  let visivel = false;
  new ResizeObserver(() => {
    try {
      const largura = grade.getBoundingClientRect().width;
      const reapareceu = largura > 0 && !visivel;
      visivel = largura > 0;
      if (reapareceu && largura === larguraVista) ajustar();
      if (!visivel || largura === larguraVista) return;
      larguraVista = largura;
      if (blocos.length === 0) return;
      const ancora = blocos.find((bloco) => bloco.montado && bloco.no.getBoundingClientRect().bottom > 0);
      const quadro = ancora && [...ancora.no.querySelectorAll('.grade__quadro')].find((cada) => cada.getBoundingClientRect().bottom > 0);
      const topo = scrollY > 0 ? quadro?.getBoundingClientRect().top : undefined;
      redesenhar(grupos, aproveitarMontados(), { recortar: true });
      if (topo !== undefined && quadro.isConnected) scrollBy({ top: quadro.getBoundingClientRect().top - topo, behavior: 'instant' });
      ajustar();
      aoMudar();
    } catch (erro) {
      console.error(erro);
    }
  }).observe(regua);
  registrarLista(grade, ajustar, () => presentes().map(({ no, grupos: dias }) => ({ no, textos: dias.map(({ dia }) => mesDoDia(dia)) })), { noInicio: () => inicio === 0, irAoInicio });
  addEventListener('scroll', pedirAjuste, { passive: true });
  addEventListener('scroll', esperarParada, { passive: true });

  function aproveitarMontados() {
    return {
      quadros: new Map([...grade.querySelectorAll('.grade__quadro')].map((quadro) => [quadro.dataset.id, quadro])),
      secoes: new Map([...grade.querySelectorAll('.dia')].map((secao) => [secao.querySelector('.dia__cabeca').dataset.dia, secao])),
    };
  }

  return {
    redesenhar: (novos) => redesenhar(novos, aproveitarMontados()),
    ajustar,
    remedir,
    noInicio: () => inicio === 0,
    irAoInicio,
    trazerDia,
    percurso,
    ondeEsta,
    irParaFracao,
    anoVizinho,
    usarDia(dia) {
      const bloco = porDia.get(dia);
      if (bloco?.no.isConnected) usar(bloco);
    },
    usarEmVolta,
    usarPonta(sentido) {
      if (blocos.length === 0) return;
      const qual = sentido < 0 ? 0 : blocos.length - 1;
      if (qual < inicio || qual >= fim) trocarFaixa(...faixaEmVolta(qual));
      usar(blocos[qual]);
    },
    limpar() {
      clearTimeout(espera);
      clearTimeout(parada);
      inicio = 0;
      fim = 0;
      blocos = [];
      grupos = [];
      porDia = new Map();
      grade.replaceChildren();
    },
  };
}
