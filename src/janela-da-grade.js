const ALVO = 60;
const PRIMEIRAS = 150;
const LIMITE_AO_REDESENHAR = 400;
const MARGEM_PARA_MONTAR = 1500;
const MARGEM_PARA_SOLTAR = 3000;
const TEMPO_EM_USO = 2500;
const FOLGA = 4;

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

export function criarJanela({ grade, regua, desenharGrupo, soltarQuadros, tituloDoDia, emUso, aoMudar }) {
  const pincel = document.createElement('canvas').getContext('2d');
  let blocos = [];
  let porDia = new Map();
  let grupos = [];
  let medidas = null;
  let espera = null;
  let marcado = false;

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
    const acima = lista.map((bloco) => [bloco, bloco.no.getBoundingClientRect()]).filter(([, caixa]) => caixa.height > 0 && caixa.bottom <= 0);
    for (const bloco of lista) montar(bloco);
    const andou = acima.reduce((soma, [bloco, antes]) => soma + bloco.no.getBoundingClientRect().height - antes.height, 0);
    if (Math.abs(andou) > 0.5) scrollBy({ top: andou, behavior: 'instant' });
  }

  function ajustar() {
    marcado = false;
    if (blocos.length === 0 || grade.getClientRects().length === 0) return;
    const agora = performance.now();
    const entram = [];
    const saem = [];
    for (const bloco of blocos) {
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
    for (const bloco of blocos) {
      if (bloco.montado) montar(bloco, aproveitar);
      else {
        bloco.no.replaceChildren();
        reservar(bloco);
      }
    }
    arrumarFilhos(grade, blocos.map(({ no }) => no));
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
    const { top, bottom } = no.getBoundingClientRect();
    const perto = blocos.filter((bloco, qual) => {
      if (Math.abs(qual - posicao) <= 1) return true;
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
  addEventListener('scroll', pedirAjuste, { passive: true });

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
    usarDia: (dia) => usar(porDia.get(dia)),
    usarEmVolta,
    usarPonta: (sentido) => usar(sentido < 0 ? blocos[0] : blocos.at(-1)),
    limpar() {
      clearTimeout(espera);
      blocos = [];
      grupos = [];
      porDia = new Map();
      grade.replaceChildren();
    },
  };
}
