import { arrumarFilhos } from './janela-da-grade.js';
import { estaNaPista, registrarLista } from './volta-ao-inicio.js';

const FILEIRAS_POR_BLOCO = 4;
const MARGEM_PARA_MONTAR = 1500;
const MARGEM_PARA_SOLTAR = 3000;
const TEMPO_EM_USO = 2500;

let casa = null;
let criarItem = null;
let aoSoltar = null;
let aproveitar = null;
let anos = [];
let medida = null;
let ancora = null;
let marcado = false;

const visivel = () => anos.length > 0 && casa.getClientRects().length > 0;

function medir() {
  const estilo = getComputedStyle(anos[0].grade);
  const colunas = estilo.gridTemplateColumns.split(' ').length;
  const vao = parseFloat(estilo.rowGap);
  const largura = anos[0].grade.getBoundingClientRect().width;
  const lado = Math.floor(((largura - (colunas - 1) * vao) / colunas) * 64) / 64;
  return { colunas, vao, largura, lado, passo: lado + vao };
}

const porBloco = () => medida.colunas * FILEIRAS_POR_BLOCO;
const alturaDoBloco = () => medida.passo * FILEIRAS_POR_BLOCO;
const quantosBlocos = (ano) => Math.ceil(ano.itens.length / porBloco());

function vazio(ano, qual, de, ate) {
  ano.vazios[qual] ??= Object.assign(document.createElement('li'), { className: 'rostinhos__vazio' });
  const no = ano.vazios[qual];
  no.setAttribute('aria-hidden', 'true');
  const fileiras = Math.ceil(Math.min(ano.itens.length, ate * porBloco()) / medida.colunas) - de * FILEIRAS_POR_BLOCO;
  no.style.height = `${fileiras * medida.passo - medida.vao}px`;
  return no;
}

function desenharAno(ano) {
  const filhos = [];
  const nos = new Map();
  const total = quantosBlocos(ano);
  let vazios = 0;
  for (let bloco = 0; bloco < total; bloco++) {
    if (!ano.montados.has(bloco)) {
      const de = bloco;
      while (bloco + 1 < total && !ano.montados.has(bloco + 1)) bloco++;
      filhos.push(vazio(ano, vazios++, de, bloco + 1));
      continue;
    }
    for (const item of ano.itens.slice(bloco * porBloco(), (bloco + 1) * porBloco())) {
      const no = ano.nos.get(item.chave) ?? criarItem(item);
      nos.set(item.chave, no);
      filhos.push(no);
    }
  }
  for (const [chave, no] of ano.nos) if (!nos.has(chave)) aoSoltar(no);
  ano.nos = nos;
  arrumarFilhos(ano.grade, filhos);
}

function blocoDoFoco(ano) {
  const item = ano.grade.contains(document.activeElement) ? document.activeElement.closest('li') : null;
  if (!item) return -1;
  const posicao = ano.itens.findIndex(({ chave }) => ano.nos.get(chave) === item);
  return posicao < 0 ? -1 : Math.floor(posicao / porBloco());
}

function escolherBlocos(ano, topo) {
  const agora = performance.now();
  const foco = blocoDoFoco(ano);
  const ficam = new Set();
  for (let bloco = 0; bloco < quantosBlocos(ano); bloco++) {
    const de = topo + bloco * alturaDoBloco();
    const margem = ano.montados.has(bloco) ? MARGEM_PARA_SOLTAR : MARGEM_PARA_MONTAR;
    const perto = de + alturaDoBloco() > -margem && de < innerHeight + margem;
    if (perto || bloco === foco || agora - (ano.usados.get(bloco) ?? -Infinity) < TEMPO_EM_USO) ficam.add(bloco);
  }
  return ficam;
}

const iguais = (a, b) => a.size === b.size && [...a].every((item) => b.has(item));

function guardarAncora(topos) {
  ancora = null;
  if (scrollY <= 0) return;
  for (const [qual, ano] of anos.entries()) {
    const fileira = Math.max(0, Math.floor(-topos[qual] / medida.passo));
    const posicao = fileira * medida.colunas;
    if (posicao >= ano.itens.length) continue;
    ancora = { ano, posicao, topo: topos[qual] + fileira * medida.passo };
    return;
  }
}

function voltarAAncora() {
  if (!ancora) return;
  const topo = ancora.ano.grade.getBoundingClientRect().top + Math.floor(ancora.posicao / medida.colunas) * medida.passo;
  if (Math.abs(topo - ancora.topo) > 1) scrollBy({ top: topo - ancora.topo, behavior: 'instant' });
}

const lerTopos = () => anos.map(({ grade }) => grade.getBoundingClientRect().top);

export function ajustar() {
  if (estaNaPista() || !visivel()) return;
  const nova = medir();
  const mudouLargura = Boolean(medida) && medida.largura !== nova.largura;
  const primeira = !medida;
  medida = nova;
  if (primeira || mudouLargura || anos.some(({ desenhado }) => !desenhado)) {
    for (const ano of anos) {
      if (mudouLargura) {
        ano.montados = new Set();
        ano.usados = new Map();
      }
      ano.desenhado = true;
      desenharAno(ano);
    }
    if (mudouLargura) voltarAAncora();
  }
  const topos = lerTopos();
  const escolhas = anos.map((ano, qual) => escolherBlocos(ano, topos[qual]));
  for (const [qual, ano] of anos.entries()) {
    if (iguais(escolhas[qual], ano.montados)) continue;
    ano.montados = escolhas[qual];
    desenharAno(ano);
  }
  guardarAncora(topos);
}

export function mostrar(novos) {
  const antigos = new Map(anos.map((ano) => [ano.chave, ano]));
  const seguem = new Set(novos.map(({ chave }) => chave));
  for (const ano of anos) if (!seguem.has(ano.chave)) for (const no of ano.nos.values()) aoSoltar(no);
  anos = novos.map(({ chave, titulo, itens }) => {
    const antigo = antigos.get(chave);
    const ano = antigo ?? { chave, secao: document.createElement('section'), grade: Object.assign(document.createElement('ul'), { className: 'rostinhos' }), nos: new Map(), vazios: [], montados: new Set(), usados: new Map() };
    const versoes = new Map((ano.itens ?? []).map((item) => [item.chave, item.versao]));
    for (const item of itens) {
      const no = ano.nos.get(item.chave);
      if (!no || (versoes.get(item.chave) === item.versao && aproveitar(no, item))) continue;
      aoSoltar(no);
      ano.nos.delete(item.chave);
    }
    ano.itens = itens;
    ano.desenhado = false;
    arrumarFilhos(ano.secao, [titulo, ano.grade]);
    return ano;
  });
  arrumarFilhos(casa, anos.map(({ secao }) => secao));
  ajustar();
}

export function limpar() {
  for (const ano of anos) for (const no of ano.nos.values()) aoSoltar(no);
  anos = [];
  ancora = null;
  casa.replaceChildren();
}

export function rostinhoDaFoto(id) {
  if (!visivel() || !medida) return null;
  for (const ano of anos) {
    const posicao = ano.itens.findIndex((item) => item.foto === id);
    if (posicao < 0) continue;
    const bloco = Math.floor(posicao / porBloco());
    ano.usados.set(bloco, performance.now());
    if (!ano.montados.has(bloco)) {
      ano.montados.add(bloco);
      desenharAno(ano);
    }
    return ano.nos.get(ano.itens[posicao].chave);
  }
  return null;
}

function pedirAjuste() {
  if (marcado) return;
  marcado = true;
  requestAnimationFrame(() => {
    marcado = false;
    try {
      ajustar();
    } catch (erro) {
      console.error(erro);
    }
  });
}

export function ligar(opcoes) {
  ({ casa, criarItem, aoSoltar, aproveitar } = opcoes);
  registrarLista(casa, ajustar, () => anos.map(({ secao, chave }) => ({ no: secao, textos: [chave.split(' ').at(-1)] })));
  addEventListener('scroll', pedirAjuste, { passive: true });
  addEventListener('resize', pedirAjuste);
}
