import { criarArquivo } from './arquivo-do-repositorio.js';

const arquivo = criarArquivo({
  caminho: 'giros.json',
  campo: 'giros',
  chaveLocal: 'drive-fotos.giros-pendentes',
  mensagem: 'fotos: girar',
  espera: 800,
  vale: ({ giro }) => giro > 0,
});

export const { ligar, puxar, retomar, limpar } = arquivo;

export const giroDe = (foto) => arquivo.valorDe(foto?.sha)?.giro ?? 0;

export const temMudanca = (foto) => arquivo.temPendente(foto.sha);

export function girar(foto) {
  const giro = (giroDe(foto) + 90) % 360;
  if (!arquivo.voltarAoGuardado(foto.sha, (guardado) => (guardado?.giro ?? 0) === giro)) arquivo.anotar(foto.sha, { giro });
  return giro;
}

export function marcarGiro(imagem, giro) {
  if (giro) imagem.dataset.giro = giro;
  else delete imagem.dataset.giro;
}
