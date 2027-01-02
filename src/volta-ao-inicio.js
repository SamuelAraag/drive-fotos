const TELAS_NA_VOLTA = 2;
const TEMPO_NO_TOPO = 350;
const MAIOR_ESPERA = 2500;
const CHEGADA = [{ opacity: 0, transform: 'translateY(-24px)' }, { opacity: 1, transform: 'none' }];
const TEMPO_DA_CHEGADA = { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

const listas = [];
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const soToque = matchMedia('(pointer: coarse)');
let voltando = false;
let tocando = false;
let tocouEm = -Infinity;
let rolouSemDedoEm = -Infinity;

const listaNaTela = () => listas.find(({ casa }) => casa.getClientRects().length > 0);
const quadro = () => new Promise((pronto) => requestAnimationFrame(pronto));

function pedacosNaTela(no) {
  const { top, bottom, height } = no.getBoundingClientRect();
  if (height === 0 || bottom <= 0 || top >= innerHeight) return [];
  const temLista = listas.some(({ casa }) => no.contains(casa));
  if (!temLista && height <= innerHeight) return [no];
  return [...no.children].flatMap(pedacosNaTela);
}

export function animarOQueAparece(no, quadros, opcoes) {
  if (semMovimento.matches) return;
  for (const pedaco of pedacosNaTela(no)) pedaco.animate(quadros, opcoes);
}

async function chegar() {
  const comeco = performance.now();
  let noTopoDesde = comeco;
  while (performance.now() - noTopoDesde < TEMPO_NO_TOPO && performance.now() - comeco < MAIOR_ESPERA && Math.max(tocouEm, rolouSemDedoEm) < comeco) {
    await quadro();
    if (scrollY > 1) noTopoDesde = performance.now();
  }
}

export async function voltarAoInicio({ chegou = false } = {}) {
  const lista = listaNaTela();
  if (!lista || voltando || (scrollY <= 1 && lista.noInicio() && !chegou)) return false;
  const { casa, ajustar, irAoInicio } = lista;
  voltando = true;
  try {
    casa.style.height = `${innerHeight * TELAS_NA_VOLTA}px`;
    casa.style.overflow = 'clip';
    scrollTo({ top: 0, behavior: 'instant' });
    irAoInicio();
    ajustar();
    animarOQueAparece(casa, CHEGADA, TEMPO_DA_CHEGADA);
    await chegar();
  } finally {
    casa.style.height = '';
    casa.style.overflow = '';
    voltando = false;
    ajustar();
    avisarSalto();
  }
  return true;
}

export const estaTocando = () => tocando;
export const estaVoltando = () => voltando;

const CONFERE_A_CADA = 60;
const CONFERENCIAS_PARADA = 7;
const MAIOR_ATRASO = 120;
const ESPERA_DA_TROCA = 200;
const EFEITO_DA_RODA = 400;
let yAnterior = 0;
let ignorarAte = 0;
let descansou = false;
let subiuDe = null;
let conferencia = null;

function esperarParar() {
  clearTimeout(conferencia);
  descansou = false;
  let y = scrollY;
  let em = performance.now();
  let paradas = 0;
  const conferir = () => {
    try {
      const agora = performance.now();
      const naPonta = scrollY <= 0 || scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
      const quieta = scrollY === y && !tocando && (naPonta || agora - em < MAIOR_ATRASO);
      paradas = quieta ? paradas + 1 : 0;
      y = scrollY;
      em = agora;
      if (paradas < CONFERENCIAS_PARADA) {
        conferencia = setTimeout(conferir, CONFERE_A_CADA);
        return;
      }
      descansou = true;
      subiuDe = null;
      listaNaTela()?.aoParar();
    } catch (erro) {
      console.error(erro);
    }
  };
  conferencia = setTimeout(conferir, CONFERE_A_CADA);
}

export function avisarSalto(espera = 0) {
  yAnterior = scrollY;
  subiuDe = null;
  ignorarAte = Math.max(ignorarAte, performance.now() + espera);
  esperarParar();
}

export function rolarSemContar(quanto, antes, { trocou = false } = {}) {
  if (Math.abs(quanto) > 0.5) scrollBy({ top: quanto, behavior: 'instant' });
  const andou = scrollY - antes;
  yAnterior += andou;
  if (subiuDe !== null) subiuDe += andou;
  if (trocou) ignorarAte = Math.max(ignorarAte, performance.now() + ESPERA_DA_TROCA);
}

function vigiarToqueNoTopo() {
  addEventListener(
    'scroll',
    () => {
      const y = scrollY;
      const de = yAnterior;
      const estavaParada = descansou;
      yAnterior = y;
      esperarParar();
      const lista = listaNaTela();
      if (!lista || voltando || tocando || !soToque.matches || performance.now() < ignorarAte || document.querySelector('dialog[open]')) {
        subiuDe = null;
        return;
      }
      if (y > de) subiuDe = null;
      else if (estavaParada && y < de && performance.now() - rolouSemDedoEm > EFEITO_DA_RODA) subiuDe = de;
      if (subiuDe === null || (subiuDe - y < innerHeight && (y > 1 || lista.noInicio()))) return;
      subiuDe = null;
      voltarAoInicio({ chegou: true }).catch((erro) => console.error(erro));
    },
    { passive: true },
  );
}

function vigiarDedo() {
  const aoTocar = ({ type, target, touches }) => {
    if (type === 'touchstart' || touches.length > 0) for (const evento of ['touchend', 'touchcancel']) target.addEventListener(evento, aoTocar, { once: true, passive: true });
    tocando = touches.length > 0;
    tocouEm = performance.now();
    yAnterior = scrollY;
    subiuDe = null;
    esperarParar();
  };
  addEventListener('touchstart', aoTocar, { passive: true });
  addEventListener('pointerdown', () => (tocouEm = performance.now()), { passive: true });
  for (const evento of ['wheel', 'keydown']) addEventListener(evento, () => (rolouSemDedoEm = performance.now()), { passive: true, capture: true });
}

export function registrarLista(lista) {
  if (listas.length === 0) {
    vigiarDedo();
    vigiarToqueNoTopo();
  }
  listas.push(lista);
}
