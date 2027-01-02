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

const ALCANCE_DO_EMBALO = 1500;
const MENOR_VELOCIDADE = 4;
const TRECHO_DO_DEDO = 50;
const DEDOS_SEGUIDOS = 1000;
const EMBALO_FRACO = 1000;
const PAUSA_DA_LISTA = 400;
const TELAS_SEM_DEDO = 3;
const ESPERA_DA_TROCA = 200;
let yAnterior = 0;
let ultimoEm = -Infinity;
let ignorarAte = 0;
let velocidade = 0;
let passosDoDedo = [];
let partidas = { solto: 0, fraco: null, parado: null, virou: null };

function recomecar(y) {
  partidas = { solto: y, fraco: null, parado: null, virou: null };
}

export function avisarSalto(espera = 0) {
  yAnterior = scrollY;
  recomecar(scrollY);
  ignorarAte = Math.max(ignorarAte, performance.now() + espera);
}

export function rolarSemContar(quanto, antes, { trocou = false } = {}) {
  if (Math.abs(quanto) > 0.5) scrollBy({ top: quanto, behavior: 'instant' });
  const andou = scrollY - antes;
  yAnterior += andou;
  partidas = Object.fromEntries(Object.entries(partidas).map(([nome, y]) => [nome, y === null ? null : y + andou]));
  passosDoDedo = passosDoDedo.map(({ em, y }) => ({ em, y: y + andou }));
  if (trocou) ignorarAte = Math.max(ignorarAte, performance.now() + ESPERA_DA_TROCA);
}

function medirDedo(agora) {
  const antes = passosDoDedo.findLast(({ em }) => agora.em - em >= TRECHO_DO_DEDO);
  if (antes) velocidade = Math.max(velocidade, Math.abs(antes.y - agora.y) / (agora.em - antes.em));
  passosDoDedo = [...passosDoDedo.slice(-20), agora];
}

function anotarPartidas(agora, de, pausa) {
  const embaloFraco = agora.em - tocouEm >= EMBALO_FRACO;
  if (agora.y > de) {
    const longeDoFim = document.documentElement.scrollHeight - innerHeight - agora.y > innerHeight;
    recomecar(agora.y);
    partidas.virou = longeDoFim ? agora.y : null;
    return;
  }
  if (embaloFraco) partidas.fraco ??= de;
  if (embaloFraco && pausa >= PAUSA_DA_LISTA) partidas.parado = de;
}

function subiuSemDedo({ y }, lista) {
  const { solto, fraco, parado, virou } = partidas;
  if (solto - y > Math.max(MENOR_VELOCIDADE, velocidade) * ALCANCE_DO_EMBALO) return true;
  if (fraco !== null && fraco - y > innerHeight * TELAS_SEM_DEDO) return true;
  if (virou !== null && virou - y > innerHeight * TELAS_SEM_DEDO) return true;
  return parado !== null && (parado - y >= innerHeight || (y <= 1 && parado > y && !lista.noInicio()));
}

function vigiarToqueNoTopo() {
  addEventListener(
    'scroll',
    () => {
      const agora = { em: performance.now(), y: scrollY };
      const de = yAnterior;
      const pausa = agora.em - ultimoEm;
      yAnterior = agora.y;
      ultimoEm = agora.em;
      const lista = listaNaTela();
      if (!lista || voltando || !soToque.matches || agora.em < ignorarAte || document.querySelector('dialog[open]')) {
        recomecar(agora.y);
        return;
      }
      if (tocando) {
        medirDedo(agora);
        recomecar(agora.y);
        return;
      }
      anotarPartidas(agora, de, pausa);
      if (!subiuSemDedo(agora, lista)) return;
      recomecar(agora.y);
      voltarAoInicio({ chegou: true }).catch((erro) => console.error(erro));
    },
    { passive: true },
  );
}

function vigiarDedo() {
  const aoTocar = ({ type, target, touches }) => {
    const agora = performance.now();
    if (type === 'touchstart') {
      for (const evento of ['touchend', 'touchcancel']) target.addEventListener(evento, aoTocar, { once: true, passive: true });
      if (agora - tocouEm > DEDOS_SEGUIDOS) velocidade = 0;
      passosDoDedo = [{ em: agora, y: scrollY }];
    }
    tocando = touches.length > 0;
    tocouEm = agora;
    yAnterior = scrollY;
    recomecar(scrollY);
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
