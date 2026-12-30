import * as giros from './giros.js';

export const FORCA_MINIMA = 9;
const VANTAGEM = 1.5;

const maiorForca = (rostos) => rostos.reduce((maior, { forca }) => Math.max(maior, forca), 0);

export function giroCerto(posicoes) {
  const [melhor, segunda] = posicoes.map(({ graus, rostos }) => ({ graus, forca: maiorForca(rostos) })).sort((a, b) => b.forca - a.forca);
  return melhor && melhor.forca >= FORCA_MINIMA && melhor.forca >= VANTAGEM * (segunda?.forca ?? 0) ? melhor.graus : 0;
}

export function girarSeDeitada(foto, posicoes) {
  const giro = giros.prontos() && !giros.temDecisao(foto) ? giroCerto(posicoes) : 0;
  if (giro) giros.girarSozinha(foto, giro);
  return giro;
}
