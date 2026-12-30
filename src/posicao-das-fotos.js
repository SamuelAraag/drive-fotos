import * as giros from './giros.js';
import * as leitor from './leitor-de-rostos.js';
import * as guardados from './rostos-guardados.js';

const CERTEZA_MINIMA = 0.6;
const FORCA_MINIMA = 9;
const VANTAGEM = 1.5;
const ESPERA_PARA_GUARDAR = 1000;
const ESPERA_PARA_DESLIGAR = 30000;

let conferidas = new Set();
let carregando = null;
let vez = 0;
let relogioDeGuardar = null;
let relogioDeDesligar = null;
let baixado = false;
let emFila = Promise.resolve();

const maiorForca = (rostos) => rostos.reduce((maior, { certeza, forca }) => (certeza >= CERTEZA_MINIMA ? Math.max(maior, forca) : maior), 0);

export function giroCerto(posicoes) {
  const [melhor, segunda] = posicoes.map(({ graus, rostos }) => ({ graus, forca: maiorForca(rostos) })).sort((a, b) => b.forca - a.forca);
  return melhor && melhor.forca >= FORCA_MINIMA && melhor.forca >= VANTAGEM * (segunda?.forca ?? 0) ? melhor.graus : 0;
}

export function carregar() {
  carregando ??= (async () => {
    const minha = vez;
    const guardadas = await guardados.lerConferidas();
    if (minha === vez) conferidas = new Set([...(guardadas ?? []), ...conferidas]);
  })().catch((erro) => {
    carregando = null;
    throw erro;
  });
  return carregando;
}

const guardar = () => guardados.guardarConferidas([...conferidas]);

function agendarGuardar() {
  relogioDeGuardar ??= setTimeout(() => {
    relogioDeGuardar = null;
    guardar().catch((erro) => console.error(erro));
  }, ESPERA_PARA_GUARDAR);
}

const precisaConferir = (foto) => !conferidas.has(foto.sha) && !giros.temDecisao(foto);

export const semConferir = (fotos) => fotos.filter(precisaConferir);

export function anotar(foto, posicoes) {
  if (!precisaConferir(foto)) return 0;
  conferidas.add(foto.sha);
  agendarGuardar();
  const giro = giroCerto(posicoes);
  if (giro) giros.girarSozinha(foto, giro);
  return giro;
}

async function temLeitor() {
  baixado ||= await leitor.baixado();
  return baixado;
}

function desligarDepois() {
  clearTimeout(relogioDeDesligar);
  relogioDeDesligar = setTimeout(() => {
    try {
      leitor.desligarSeParado();
    } catch (erro) {
      console.error(erro);
    }
  }, ESPERA_PARA_DESLIGAR);
}

async function conferirAgora(foto, buscar) {
  const minha = vez;
  await carregar();
  if (minha !== vez || !giros.prontos() || !precisaConferir(foto)) return 0;
  try {
    if (!(await temLeitor())) return 0;
    const posicoes = await leitor.verPosicoes(await buscar(foto));
    return minha === vez ? anotar(foto, posicoes) : 0;
  } finally {
    desligarDepois();
  }
}

export function conferir(foto, buscar) {
  const pedido = emFila.then(() => conferirAgora(foto, buscar));
  emFila = pedido.catch(() => {});
  return pedido;
}

export function limpar() {
  vez++;
  conferidas = new Set();
  carregando = null;
  clearTimeout(relogioDeGuardar);
  relogioDeGuardar = null;
}
