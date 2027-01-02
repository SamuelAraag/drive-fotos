const TELAS_NA_VOLTA = 2;
const PAUSA_ENTRE_ROLAGENS = 600;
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
  while (performance.now() - noTopoDesde < TEMPO_NO_TOPO && performance.now() - comeco < MAIOR_ESPERA && tocouEm < comeco) {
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
const ritmo = (de, ate) => (de.y - ate.y) / Math.max(ate.em - de.em, 1);

const SEM_IMPULSO_DEPOIS_DE = 400;
const INTERVALOS_DO_IMPULSO = 3;
const RETOMADA = 2;
const ARRANQUE = 1;
let pontos = [];
let subiuDe = null;
let yAnterior = 0;
let ignorarAte = 0;

export function avisarSalto(espera = 0) {
  yAnterior = scrollY;
  subiuDe = null;
  pontos = [{ em: performance.now(), y: scrollY }];
  ignorarAte = Math.max(ignorarAte, performance.now() + espera);
}

export function rolarSemContar(quanto, antes) {
  if (Math.abs(quanto) > 0.5) scrollBy({ top: quanto, behavior: 'instant' });
  const andou = scrollY - antes;
  yAnterior += andou;
  if (subiuDe !== null) subiuDe += andou;
  pontos = pontos.map(({ em, y }) => ({ em, y: y + andou }));
}

function comecouSemDedo(agora) {
  const antes = pontos.at(-1);
  if (!antes) return agora.em - tocouEm > SEM_IMPULSO_DEPOIS_DE;
  if (agora.em - antes.em > PAUSA_ENTRE_ROLAGENS) return true;
  const ultimos = pontos.slice(-INTERVALOS_DO_IMPULSO - 1);
  const ritmos = ultimos.slice(1).map((ponto, qual) => ritmo(ultimos[qual], ponto));
  if (ritmos.length < 2) return agora.em - Math.max(antes.em, tocouEm) > SEM_IMPULSO_DEPOIS_DE;
  const subida = ritmo(antes, agora);
  const maior = Math.max(...ritmos.map(Math.abs));
  return subida > ARRANQUE && (ritmos.at(-1) < 0 || subida > maior * RETOMADA + ARRANQUE);
}

function vigiarToqueNoTopo() {
  addEventListener(
    'scroll',
    () => {
      const agora = { em: performance.now(), y: scrollY };
      const de = yAnterior;
      yAnterior = agora.y;
      const lista = listaNaTela();
      if (!lista || voltando || !soToque.matches || agora.em < ignorarAte || document.querySelector('dialog[open]')) {
        pontos = [agora];
        subiuDe = null;
        return;
      }
      if (tocando) {
        pontos = [];
        subiuDe = null;
        return;
      }
      if (agora.y > de) subiuDe = null;
      else if (subiuDe === null && agora.y < de && comecouSemDedo(agora)) subiuDe = de;
      pontos = [...pontos.slice(-6), agora];
      if (subiuDe === null) return;
      const andou = subiuDe - agora.y;
      if (andou < innerHeight && !(agora.y <= 1 && !lista.noInicio())) return;
      subiuDe = null;
      voltarAoInicio({ chegou: true }).catch((erro) => console.error(erro));
    },
    { passive: true },
  );
}

function vigiarDedo() {
  const aoTocar = ({ type, target, touches }) => {
    if (type === 'touchstart') for (const evento of ['touchend', 'touchcancel']) target.addEventListener(evento, aoTocar, { once: true, passive: true });
    tocando = touches.length > 0;
    tocouEm = performance.now();
    pontos = [];
    subiuDe = null;
  };
  addEventListener('touchstart', aoTocar, { passive: true });
}

export function registrarLista(lista) {
  if (listas.length === 0) {
    vigiarDedo();
    vigiarToqueNoTopo();
  }
  listas.push(lista);
}
