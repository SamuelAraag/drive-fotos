import { avisarSalto, rolarSemContar, estaTocando, estaVoltando, registrarLista } from './volta-ao-inicio.js';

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
const CONFERE_A_CADA = 60;
const CONFERENCIAS_PARADA = 4;
const MAIOR_ATRASO = 120;

export function arrumarFilhos(pai, filhos) {
  const ficam = new Set(filhos);
  for (const no of [...pai.children]) if (!ficam.has(no)) no.remove();
  let atual = pai.firstElementChild;
  for (const no of filhos) {
    if (no === atual) atual = atual.nextElementSibling;
    else pai.insertBefore(no, atual);
  }
}

export function partirGrupos(grupos, colunas) {
  const porParte = Math.ceil(ALVO / colunas) * colunas;
  return grupos.flatMap((grupo) => {
    const partes = Math.max(1, Math.round(grupo.fotos.length / porParte));
    return Array.from({ length: partes }, (_, parte) => ({
      ...grupo,
      parte,
      chave: parte === 0 ? grupo.dia : `${grupo.dia} ${parte}`,
      fotos: partes === 1 ? grupo.fotos : grupo.fotos.slice(parte * porParte, parte === partes - 1 ? undefined : (parte + 1) * porParte),
    }));
  });
}

export function separarEmBlocos(grupos, { largura, colunas, vao, vaoDoDia, larguraDoTitulo, umPorLinha }, { cortes = new Set(), limite = ALVO } = {}) {
  const lado = (largura - (colunas - 1) * vao) / colunas;
  const blocos = [];
  let bloco = null;
  let x = 0;
  for (const grupo of grupos) {
    const cheia = umPorLinha || grupo.parte > 0 || grupo.fotos.length >= colunas;
    const ocupa = cheia ? largura : Math.min(largura, Math.max(grupo.fotos.length * (lado + vao) - vao, larguraDoTitulo(grupo.dia)));
    const sobra = largura - (x + vaoDoDia + ocupa);
    const novaLinha = x === 0 || sobra < 0;
    const certa = x === 0 || cheia || sobra < -FOLGA;
    const jaCortava = cortes.has(grupo.chave);
    if (!bloco || grupo.parte > 0 || (certa && novaLinha && (jaCortava || bloco.fotos >= limite))) {
      bloco = { grupos: [], linhas: [], fotos: 0, continua: grupo.parte > 0 };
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

export function alturaDoBloco(linhas, { largura, colunas, vao, vaoDaLinha, alturaDoTitulo, ajuste = 0.1 }) {
  const lado = Math.floor(((largura - (colunas - 1) * vao) / colunas - ajuste) * 64) / 64;
  return linhas.reduce((soma, fileiras) => soma + alturaDoTitulo + vao + fileiras * (lado + vao) - vao, (linhas.length - 1) * vaoDaLinha);
}

export function criarJanela({ grade, regua, quadros, chaveDoQuadro, medir, desenharGrupo, soltarQuadros, marcosDo, emUso, aoMudar, aoTrocarDeFaixa }) {
  let blocos = [];
  let porChave = new Map();
  let porDia = new Map();
  let grupos = [];
  let medidas = null;
  let espera = null;
  let marcado = false;
  let inicio = 0;
  let fim = 0;
  let parada = null;
  let ancora = null;
  let larguraVista = 0;
  let visivel = false;

  const presentes = () => blocos.slice(inicio, fim);
  const somar = (lista) => lista.reduce((soma, { fotos }) => soma + fotos, 0);

  const altura = (bloco) => (medidas ? alturaDoBloco(bloco.linhas, medidas) - (bloco.continua ? medidas.alturaDoTitulo + medidas.vao : 0) : bloco.fotos * 40);
  const quadrosEm = (no) => [...no.querySelectorAll(quadros)];
  const secoesMontadas = () => [...grade.querySelectorAll('[data-grupo]')];
  const blocoDaFoto = ({ id, dia }) => {
    const doDia = porDia.get(dia) ?? [];
    return doDia.length < 2 ? doDia[0] : doDia.find(({ grupos: partes }) => partes.some((grupo) => grupo.dia === dia && grupo.fotos.some((foto) => foto.id === id)));
  };
  const reservar = (bloco) => (bloco.no.style.height = bloco.montado ? '' : `${bloco.altura}px`);

  function montar(bloco, aproveitar) {
    arrumarFilhos(bloco.no, bloco.grupos.map((grupo) => {
      const secao = desenharGrupo(grupo, aproveitar);
      secao.dataset.grupo = grupo.chave;
      return secao;
    }));
    bloco.montado = true;
    reservar(bloco);
  }

  function soltar(bloco) {
    bloco.altura = bloco.no.getBoundingClientRect().height || bloco.altura;
    soltarQuadros(quadrosEm(bloco.no));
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
    if (blocos.length === 0 || grade.getClientRects().length === 0) return;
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
    if (grade.getBoundingClientRect().width === larguraVista) guardarAncora();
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
    rolarSemContar(andou, rolagem, { trocou: true });
  }

  function recentrar() {
    if (blocos.length === 0 || estaVoltando() || grade.getClientRects().length === 0 || document.querySelector('dialog[open]')) return;
    const meio = blocos.findIndex(({ no }, qual) => qual >= inicio && qual < fim && no.getBoundingClientRect().bottom > innerHeight / 2);
    if (meio < 0) return;
    const falta = (inicio > 0 && somar(blocos.slice(inicio, meio)) < FOTOS_DE_SOBRA) || (fim < blocos.length && somar(blocos.slice(meio, fim)) < FOTOS_DE_SOBRA);
    if (!falta && somar(presentes()) < maiorFaixa()) return;
    trocarSemPular(...faixaEmVolta(meio));
    ajustar();
  }

  function esperarParada() {
    clearTimeout(parada);
    let y = scrollY;
    let em = performance.now();
    let paradas = 0;
    const conferir = () => {
      try {
        const agora = performance.now();
        const quieta = scrollY === y && agora - em < MAIOR_ATRASO && !estaTocando();
        paradas = quieta ? paradas + 1 : 0;
        y = scrollY;
        em = agora;
        if (paradas < CONFERENCIAS_PARADA) parada = setTimeout(conferir, CONFERE_A_CADA);
        else recentrar();
      } catch (erro) {
        console.error(erro);
      }
    };
    parada = setTimeout(conferir, CONFERE_A_CADA);
  }

  function irAoInicio() {
    if (blocos.length > 0) trocarFaixa(...faixaEmVolta(0));
  }

  function medirPercurso() {
    const vao = medidas?.vaoDaLinha ?? 0;
    let y = 0;
    const comecos = blocos.map(({ altura: alto, continua }) => {
      if (continua) y += (medidas?.vao ?? 0) - vao;
      const comeco = y;
      y += alto + vao;
      return comeco;
    });
    return { comecos, total: Math.max(1, y - vao - innerHeight) };
  }

  function percurso() {
    const { comecos, total } = medirPercurso();
    const marcos = blocos.flatMap(({ altura: alto, grupos: dias }, bloco) => dias.flatMap((grupo, qual) => marcosDo(grupo).map(({ parte, texto }) => ({ y: comecos[bloco] + (alto * (qual + parte)) / dias.length, texto }))));
    return { marcos, total };
  }

  function ondeEsta() {
    if (blocos.length === 0 || grade.getClientRects().length === 0) return null;
    const { comecos, total } = medirPercurso();
    const qual = Math.max(inicio, blocos.findIndex(({ no }, posicao) => posicao >= inicio && posicao < fim && no.getBoundingClientRect().bottom > 0));
    const { top, height } = blocos[qual].no.getBoundingClientRect();
    const dentro = Math.min(1, Math.max(0, -top / Math.max(1, height)));
    const { grupos: dias, altura: alto } = blocos[qual];
    const daVez = Math.min(dias.length - 1, Math.floor(dentro * dias.length));
    const marcos = marcosDo(dias[daVez]);
    return {
      total,
      fracao: Math.min(1, (comecos[qual] + dentro * alto) / total),
      texto: (marcos.findLast(({ parte }) => parte <= dentro * dias.length - daVez) ?? marcos[0]).texto,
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

  function trazerFoto(foto) {
    const qual = blocos.indexOf(blocoDaFoto(foto));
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

  function gruposPorPerto() {
    const acima = [];
    const daqui = [];
    for (const secao of secoesMontadas()) {
      const { grupo } = secao.dataset;
      if (secao.contains(document.activeElement)) daqui.unshift(grupo);
      else if (secao.getBoundingClientRect().bottom < 0) acima.unshift(grupo);
      else daqui.push(grupo);
    }
    return [...daqui, ...acima];
  }

  function redesenhar(novos, aproveitar = {}, { recortar = false } = {}) {
    grupos = novos;
    medidas = medir() ?? medidas;
    const quadrosDeAntes = quadrosEm(grade);
    const montados = gruposPorPerto();
    const noComeco = inicio === 0;
    const visivelAntes = secoesMontadas().find((secao) => secao.getBoundingClientRect().bottom > 0)?.dataset.grupo;
    const cortes = new Set(recortar ? [] : blocos.map((bloco) => bloco.grupos[0].chave));
    const usados = new Set();
    const antigos = porChave;
    const provisorias = { largura: 1000, colunas: 6, vao: 8, vaoDoDia: 16, umPorLinha: true, larguraDoTitulo: () => 0 };
    blocos = separarEmBlocos(partirGrupos(grupos, (medidas ?? provisorias).colunas), medidas ?? provisorias, { cortes, limite: cortes.size > 0 ? ALVO * 2 : ALVO });
    porChave = new Map();
    porDia = new Map();
    let primeiras = 0;
    for (const bloco of blocos) {
      const antigo = bloco.grupos.map(({ chave }) => antigos.get(chave)).find((candidato) => candidato && !usados.has(candidato.no));
      bloco.no = antigo?.no ?? document.createElement('div');
      bloco.no.className = bloco.continua ? 'bloco bloco--continua' : 'bloco';
      bloco.usadoEm = antigo?.usadoEm;
      bloco.altura = altura(bloco);
      usados.add(bloco.no);
      for (const { chave, dia } of bloco.grupos) {
        porChave.set(chave, bloco);
        porDia.set(dia, [...(porDia.get(dia) ?? []), bloco]);
      }
      bloco.montado = montados.length === 0 && Boolean(medidas) && primeiras < PRIMEIRAS;
      primeiras += bloco.fotos;
    }
    let mantidas = 0;
    for (const chave of montados) {
      const bloco = porChave.get(chave);
      if (!bloco || bloco.montado) continue;
      if (mantidas >= LIMITE_AO_REDESENHAR) break;
      bloco.montado = true;
      mantidas += bloco.fotos;
    }
    const mesmo = blocos.indexOf(porChave.get(visivelAntes));
    const visto = visivelAntes === undefined ? 0 : Math.max(0, mesmo >= 0 ? mesmo : blocos.findIndex((bloco) => bloco.grupos.at(-1).dia <= visivelAntes.split(' ')[0]));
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
    soltarQuadros(quadrosDeAntes.filter((quadro) => !quadro.isConnected));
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

  function conferirLargura({ sempre = true } = {}) {
    const largura = grade.getBoundingClientRect().width;
    const reapareceu = largura > 0 && !visivel;
    visivel = largura > 0;
    if ((reapareceu || sempre) && largura === larguraVista) ajustar();
    if (!visivel || largura === larguraVista) return;
    larguraVista = largura;
    if (blocos.length === 0) return;
    const lugar = reapareceu ? null : ancora;
    redesenhar(grupos, aproveitarMontados(), { recortar: true });
    if (lugar) voltarAAncora(lugar);
    ajustar();
    aoMudar();
  }

  function guardarAncora() {
    ancora = null;
    if (scrollY <= 0) return;
    const bloco = presentes().find(({ montado, no }) => montado && no.getBoundingClientRect().bottom > 0);
    const quadro = bloco && quadrosEm(bloco.no).find((cada) => cada.getBoundingClientRect().bottom > 0);
    if (quadro) ancora = { id: chaveDoQuadro(quadro), topo: quadro.getBoundingClientRect().top };
  }

  function voltarAAncora({ id, topo }) {
    const grupo = grupos.find(({ fotos }) => fotos.some((foto) => foto.id === id));
    if (!grupo) return;
    trazerFoto({ id, dia: grupo.dia });
    for (let vez = 0; vez < 2; vez++) {
      const quadro = quadrosEm(grade).find((cada) => chaveDoQuadro(cada) === id);
      if (quadro) scrollBy({ top: quadro.getBoundingClientRect().top - topo, behavior: 'instant' });
      ajustar();
    }
  }

  new ResizeObserver(() => {
    try {
      conferirLargura({ sempre: false });
    } catch (erro) {
      console.error(erro);
    }
  }).observe(regua);
  registrarLista({ casa: grade, ajustar, noInicio: () => inicio === 0, irAoInicio });
  addEventListener('scroll', pedirAjuste, { passive: true });
  addEventListener('scroll', esperarParada, { passive: true });

  function aproveitarMontados() {
    return {
      quadros: new Map(quadrosEm(grade).map((quadro) => [chaveDoQuadro(quadro), quadro])),
      secoes: new Map(secoesMontadas().map((secao) => [secao.dataset.grupo, secao])),
    };
  }

  return {
    redesenhar: (novos) => redesenhar(novos, aproveitarMontados()),
    ajustar,
    conferirLargura,
    remedir,
    noInicio: () => inicio === 0,
    irAoInicio,
    trazerFoto,
    percurso,
    ondeEsta,
    irParaFracao,
    anoVizinho,
    usarFoto(foto) {
      const bloco = blocoDaFoto(foto);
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
      ancora = null;
      blocos = [];
      grupos = [];
      porChave = new Map();
      porDia = new Map();
      grade.replaceChildren();
      aoTrocarDeFaixa(true);
    },
  };
}
