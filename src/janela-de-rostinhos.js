import { arrumarFilhos, criarJanela } from './janela-da-grade.js';
import { avisarSalto } from './volta-ao-inicio.js';

let casa = null;
let criarItem = null;
let aoSoltar = null;
let aproveitar = null;
let janela = null;
let dono = null;
let porFoto = new Map();
const versoes = new WeakMap();

const criar = (tag, classe) => Object.assign(document.createElement(tag), { className: classe });
const visivel = () => porFoto.size > 0 && casa.getClientRects().length > 0;
const soltar = (nos) => nos.forEach(aoSoltar);

function desenharAno(grupo, { secoes = new Map(), quadros = new Map() } = {}) {
  const secao = secoes.get(grupo.chave) ?? criar('section', 'pessoa__secao');
  const grade = secao.querySelector('.rostinhos') ?? criar('ul', 'rostinhos');
  const nos = grupo.fotos.map((item) => {
    const antigo = quadros.get(item.id);
    if (antigo && versoes.get(antigo) === item.versao && aproveitar(antigo, item)) return antigo;
    const novo = criarItem(item);
    versoes.set(novo, item.versao);
    return novo;
  });
  arrumarFilhos(grade, nos);
  arrumarFilhos(secao, [grupo.titulo(), grade]);
  return secao;
}

function medir() {
  const largura = casa.getBoundingClientRect().width;
  if (largura === 0) return null;
  const montada = casa.querySelector('.pessoa__secao');
  const secao = montada ?? criar('section', 'pessoa__secao');
  if (!montada) {
    secao.append(Object.assign(criar('h3', 'pessoa__ano'), { textContent: '2000' }), criar('ul', 'rostinhos'));
    casa.append(secao);
  }
  const titulos = [...casa.querySelectorAll('.pessoa__ano')].map((titulo) => titulo.getBoundingClientRect().height);
  const grade = getComputedStyle(secao.querySelector('.rostinhos'));
  const medida = {
    largura,
    colunas: grade.gridTemplateColumns.split(' ').length,
    vao: parseFloat(grade.rowGap),
    vaoDaLinha: parseFloat(getComputedStyle(casa).rowGap),
    vaoDoDia: 0,
    umPorLinha: true,
    alturaDoTitulo: titulos.find((altura) => altura > 0),
    larguraDoTitulo: () => 0,
    ajuste: 0,
  };
  if (!montada) secao.remove();
  return medida;
}

export const ajustar = () => janela.conferirLargura();
export const irAoInicio = () => janela.irAoInicio();
export const noInicio = () => janela === null || janela.noInicio();

export function mostrar(deQuem, grupos) {
  if (dono !== deQuem) limpar();
  dono = deQuem;
  porFoto = new Map(grupos.flatMap(({ dia, fotos }) => fotos.map((item) => [item.foto, { id: item.id, dia }])));
  janela.redesenhar(grupos);
}

export function limpar() {
  soltar([...casa.querySelectorAll('[data-chave]')]);
  janela.limpar();
  porFoto = new Map();
  dono = null;
}

const rostinho = (id) => casa.querySelector(`[data-foto="${id}"]`);

export function guardarLugar() {
  if (scrollY <= 0 || !visivel()) return () => {};
  const naTela = [...casa.querySelectorAll('[data-foto]')]
    .map((no) => ({ id: no.dataset.foto, caixa: no.getBoundingClientRect() }))
    .filter(({ caixa }) => caixa.bottom > 0 && caixa.top < innerHeight);
  return () => {
    const ficou = naTela.find(({ id }) => porFoto.has(id));
    if (!ficou) return;
    janela.trazerFoto(porFoto.get(ficou.id));
    for (let vez = 0; vez < 2; vez++) {
      const no = rostinho(ficou.id);
      if (no) scrollBy({ top: no.getBoundingClientRect().top - ficou.caixa.top, behavior: 'instant' });
      janela.ajustar();
    }
    avisarSalto();
  };
}

export function trazerRostinho(id) {
  return visivel() && porFoto.has(id) && janela.trazerFoto(porFoto.get(id));
}

export function rostinhoDaFoto(id) {
  if (!visivel() || !porFoto.has(id)) return null;
  janela.usarFoto(porFoto.get(id));
  return rostinho(id);
}

export function ligar({ marcosDo, regua, aoTrocarDeFaixa, ...opcoes }) {
  ({ casa, criarItem, aoSoltar, aproveitar } = opcoes);
  janela = criarJanela({
    grade: casa,
    regua,
    quadros: '[data-chave]',
    chaveDoQuadro: (no) => no.dataset.chave,
    medir,
    desenharGrupo: desenharAno,
    soltarQuadros: soltar,
    marcosDo,
    emUso: (no) => no.contains(document.activeElement),
    aoMudar: () => {},
    aoTrocarDeFaixa,
  });
  return janela;
}
