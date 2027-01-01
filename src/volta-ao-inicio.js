import { comecarViagem } from './viagem-no-tempo.js';

const TELAS_NA_VOLTA = 2;
const TELAS_PARA_ENCURTAR = 5;
const TELAS_POR_SEGUNDO = 6;
const TELAS_POR_SEGUNDO_COM_O_DEDO = 25;
const TELAS_PELA_BARRA = 40;
const TELAS_NA_PISTA = 12;
const TELAS_PARA_TER_PISTA = 60;
const MENOS_PASSOS = 3;
const PISTA_PARADA = 300;
const PISTA_PARADA_COM_O_DEDO = 1500;
const MAIOR_PASSEIO = 60000;
const ACELERACAO_SEM_DEDO = 3;
const ARRANQUE_SEM_DEDO = 3;
const TRECHO_DE_RITMO = 100;
const RITMO_IMPOSSIVEL_COM_O_DEDO = 45;
const TRECHO_CURTO = 50;
const JANELA_DO_LIMITE = 1000;
const JANELA_DEPOIS_DO_DEDO = 350;
const PAUSA_ENTRE_ROLAGENS = 600;
const PAUSA_DEPOIS_DO_TOQUE = 150;
const TEMPO_NO_TOPO = 350;
const MAIOR_ESPERA = 2500;
const CHEGADA = [{ opacity: 0, transform: 'translateY(-24px)' }, { opacity: 1, transform: 'none' }];
const TEMPO_DA_CHEGADA = { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

const listas = [];
const semIrAoInicio = () => {};
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const soToque = matchMedia('(pointer: coarse)');
let voltando = false;
let naPista = false;
let tocando = false;
let tocouEm = -Infinity;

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
  const lista = listas.find(({ casa }) => casa.getClientRects().length > 0);
  if (!lista || voltando || (lista.irAoInicio === semIrAoInicio ? scrollY < innerHeight * TELAS_PARA_ENCURTAR : scrollY <= 1 && lista.noInicio() && !chegou)) return false;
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

export const estaNaPista = () => naPista;
export const estaTocando = () => tocando;
export const estaVoltando = () => voltando;
const listaCurta = () => listas.find(({ casa, irAoInicio }) => irAoInicio !== semIrAoInicio && casa.getClientRects().length > 0);

const alturaDaRolagem = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);

async function soltarABarra(viagem) {
  const comeco = performance.now();
  let paradaDesde = comeco;
  let ultima = scrollY;
  while (performance.now() - paradaDesde < (tocando && scrollY > 1 ? PISTA_PARADA_COM_O_DEDO : PISTA_PARADA) && performance.now() - comeco < MAIOR_PASSEIO) {
    await quadro();
    if (scrollY === ultima) continue;
    ultima = scrollY;
    paradaDesde = performance.now();
    viagem.irPara(scrollY / alturaDaRolagem());
  }
}

const marcosDa = (marcar) =>
  marcar().flatMap(({ no, textos }) => {
    const { top, height } = no.getBoundingClientRect();
    return textos.map((texto, qual) => ({ y: top + scrollY + (height * qual) / textos.length, texto }));
  });

async function percorrerEmPista() {
  const lista = listas.find(({ casa }) => casa.getClientRects().length > 0);
  const total = alturaDaRolagem();
  if (!lista || voltando || total < innerHeight * TELAS_PARA_TER_PISTA || lista.irAoInicio !== semIrAoInicio) return;
  const { casa, ajustar, marcar } = lista;
  const fracao = scrollY / total;
  const marcos = marcosDa(marcar);
  const viagem = comecarViagem(marcos, total, fracao);
  voltando = true;
  naPista = true;
  try {
    casa.classList.add('na-pista');
    casa.style.height = `${innerHeight * TELAS_NA_PISTA}px`;
    scrollTo({ top: fracao * alturaDaRolagem(), behavior: 'instant' });
    await soltarABarra(viagem);
  } finally {
    const onde = scrollY / alturaDaRolagem();
    casa.classList.remove('na-pista');
    casa.style.height = '';
    naPista = false;
    scrollTo({ top: onde * alturaDaRolagem(), behavior: 'instant' });
    ajustar();
    animarOQueAparece(casa, [{ opacity: 0 }, { opacity: 1 }], TEMPO_DA_CHEGADA);
    viagem.terminar().catch((erro) => console.error(erro));
    await quadro();
    voltando = false;
  }
}

const ritmo = (de, ate) => (de.y - ate.y) / Math.max(ate.em - de.em, 1);

function aceleraSozinha(passos) {
  const agora = passos.at(-1);
  const meio = passos.findLast(({ em }) => agora.em - em >= TRECHO_DE_RITMO);
  const antes = meio && passos.findLast(({ em }) => meio.em - em >= TRECHO_DE_RITMO);
  if (!antes) return false;
  const anterior = ritmo(antes, meio);
  const atual = ritmo(meio, agora);
  const forca = Math.abs(atual);
  return forca > ARRANQUE_SEM_DEDO && (anterior * atual < 0 || forca > Math.abs(anterior) * ACELERACAO_SEM_DEDO + ARRANQUE_SEM_DEDO);
}

function passaDoDedo(passos) {
  const agora = passos.at(-1);
  const antes = passos.findLast(({ em }) => agora.em - em >= TRECHO_CURTO);
  return Boolean(antes) && Math.abs(ritmo(antes, agora)) > RITMO_IMPOSSIVEL_COM_O_DEDO;
}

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
      const curta = listaCurta();
      if (!curta || voltando || !soToque.matches || agora.em < ignorarAte || document.querySelector('dialog[open]')) {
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
      if (andou < innerHeight && !(agora.y <= 1 && !curta.noInicio())) return;
      subiuDe = null;
      voltarAoInicio({ chegou: true }).catch((erro) => console.error(erro));
    },
    { passive: true },
  );
}

function vigiarPercurso() {
  let doDedo = false;
  let janela = JANELA_DO_LIMITE;
  let passos = [{ em: performance.now(), y: scrollY }];

  const aoTocar = ({ type, target, touches }) => {
    if (type === 'touchstart') for (const evento of ['touchend', 'touchcancel']) target.addEventListener(evento, aoTocar, { once: true, passive: true });
    tocando = touches.length > 0;
    tocouEm = performance.now();
    pontos = [];
    subiuDe = null;
    doDedo = true;
    janela = JANELA_DO_LIMITE;
    passos = [{ em: tocouEm, y: scrollY }];
  };

  const aoRolar = () => {
    if (listaCurta()) return;
    const agora = { em: performance.now(), y: scrollY };
    if (agora.em - passos.at(-1).em > PAUSA_ENTRE_ROLAGENS) {
      doDedo = tocando || agora.em - tocouEm < PAUSA_DEPOIS_DO_TOQUE;
      janela = JANELA_DO_LIMITE;
      passos = [agora];
      return;
    }
    passos = [...passos.filter(({ em }) => agora.em - em < janela), agora];
    if (voltando || !soToque.matches) return;
    if (doDedo && !tocando && !passaDoDedo(passos) && aceleraSozinha(passos)) {
      doDedo = false;
      janela = JANELA_DEPOIS_DO_DEDO;
      passos = [agora];
      return;
    }
    const desce = agora.y > (passos.at(-2)?.y ?? agora.y);
    const virada = passos.findLastIndex(({ y }, qual) => qual > 0 && (desce ? y < passos[qual - 1].y : y > passos[qual - 1].y));
    const trechos = passos.slice(Math.max(virada, 0)).map(({ y }, qual, todos) => (qual > 0 ? Math.abs(todos[qual - 1].y - y) : 0));
    const percurso = trechos.reduce((soma, cada) => soma + cada, 0);
    const solta = desce ? TELAS_PELA_BARRA : TELAS_POR_SEGUNDO_COM_O_DEDO;
    const limite = innerHeight * (doDedo && !tocando && !passaDoDedo(passos) ? solta : TELAS_POR_SEGUNDO);
    if (desce && trechos.filter((cada) => cada > 0).length < MENOS_PASSOS) return;
    if (percurso < limite || percurso - Math.max(...trechos) < limite / 3) return;
    passos = [agora];
    (desce || tocando ? percorrerEmPista() : voltarAoInicio()).catch((erro) => console.error(erro));
  };

  addEventListener('touchstart', aoTocar, { passive: true });
  addEventListener('scroll', aoRolar, { passive: true });
}

export function registrarLista(casa, ajustar, marcar, { noInicio = () => true, irAoInicio = semIrAoInicio } = {}) {
  if (listas.length === 0) {
    vigiarPercurso();
    vigiarToqueNoTopo();
  }
  listas.push({ casa, ajustar, marcar, noInicio, irAoInicio });
}
