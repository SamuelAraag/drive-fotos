import * as giros from './giros.js';
import * as leitor from './leitor-de-rostos.js';

const CERTEZA_MINIMA = 0.6;
const FORCA_MINIMA = 9;
const VANTAGEM = 1.5;
const ESPERA_PARA_DESLIGAR = 30000;

let vez = 0;
let relogioDeDesligar = null;
let baixado = false;
let emFila = Promise.resolve();

const maiorForca = (rostos) => rostos.reduce((maior, { certeza, forca }) => (certeza >= CERTEZA_MINIMA ? Math.max(maior, forca) : maior), 0);

export function giroCerto(posicoes) {
  const [melhor, segunda] = posicoes.map(({ graus, rostos }) => ({ graus, forca: maiorForca(rostos) })).sort((a, b) => b.forca - a.forca);
  return melhor && melhor.forca >= FORCA_MINIMA && melhor.forca >= VANTAGEM * (segunda?.forca ?? 0) ? melhor.graus : 0;
}

export const podeGirar = (foto) => giros.prontos() && !giros.temDecisao(foto);

export function girarSeDeitada(foto, posicoes) {
  const giro = podeGirar(foto) ? giroCerto(posicoes) : 0;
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
  if (!podeGirar(foto)) return 0;
  try {
    if (!(await temLeitor())) return 0;
    const posicoes = await leitor.verPosicoes(await buscar(foto));
    return minha === vez ? girarSeDeitada(foto, posicoes) : 0;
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
}
