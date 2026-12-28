const CHAVE = 'drive-fotos.folha-de-pessoas';
const INTERVALO = 4 * 60 * 60 * 1000;
const TEMPO_DE_USO = 10000;
const PARADO = 1200;
const GESTOS = ['scroll', 'pointerdown', 'keydown'];

let deps = null;
let ultimoGesto = 0;
let relogio = null;
let ouvindo = false;

function ultimaVez() {
  try {
    return Number(localStorage.getItem(CHAVE)) || 0;
  } catch {
    return 0;
  }
}

function anotarVez() {
  try {
    localStorage.setItem(CHAVE, String(Date.now()));
  } catch (erro) {
    console.error(erro);
  }
}

const faltaParaPoder = () => Math.max(0, ultimaVez() + INTERVALO - Date.now());

function aoMexer() {
  ultimoGesto = performance.now();
  if (relogio === null) relogio = setTimeout(tentar, TEMPO_DE_USO);
}

function ouvir() {
  if (ouvindo) return;
  ouvindo = true;
  for (const gesto of GESTOS) addEventListener(gesto, aoMexer, { passive: true });
}

export function parar() {
  clearTimeout(relogio);
  relogio = null;
  ouvindo = false;
  for (const gesto of GESTOS) removeEventListener(gesto, aoMexer);
}

async function tentar() {
  relogio = null;
  try {
    if (!deps.podeMostrar()) return;
    if (performance.now() - ultimoGesto < PARADO) {
      relogio = setTimeout(tentar, PARADO);
      return;
    }
    parar();
    if (await deps.mostrar()) {
      anotarVez();
      armar();
    } else if (!deps.podeMostrar()) armar();
  } catch (erro) {
    console.error(erro);
  }
}

export function armar() {
  if (!deps || ouvindo || relogio !== null) return;
  const falta = faltaParaPoder();
  if (falta === 0) ouvir();
  else relogio = setTimeout(() => {
    relogio = null;
    ouvir();
  }, falta);
}

export function ligar(dependencias) {
  deps = dependencias;
}
