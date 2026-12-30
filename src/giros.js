import { criarArquivo } from './arquivo-do-repositorio.js';

const ESPERA_DO_SOZINHO = 60000;

const esquecidas = new Set();

const arquivo = criarArquivo({
  caminho: 'giros.json',
  campo: 'giros',
  chaveLocal: 'drive-fotos.giros-pendentes',
  mensagem: 'fotos: girar',
  espera: 800,
  vale: ({ giro }) => Number.isFinite(giro),
  aceita: (enviado, guardado, chave) => !(enviado.sozinha && guardado && !esquecidas.has(chave)),
});

const jaForamSozinhas = new Set();
let lidos = false;

export const { ligar, retomar, salvarAgora } = arquivo;

export async function puxar(arvore) {
  const mudou = await arquivo.puxar(arvore);
  lidos = true;
  return mudou;
}

export function limpar() {
  lidos = false;
  jaForamSozinhas.clear();
  esquecidas.clear();
  arquivo.limpar();
}

export const prontos = () => lidos;

export const giroDe = (foto) => arquivo.valorDe(foto?.sha)?.giro ?? 0;

export const temMudanca = (foto) => arquivo.temPendente(foto.sha);

export const temDecisao = (foto) => arquivo.valorDe(foto.sha) !== null;

export const porConferir = (foto) => Boolean(arquivo.valorDe(foto.sha)?.sozinha);

export function esquecer(shas) {
  for (const sha of new Set(shas)) {
    jaForamSozinhas.delete(sha);
    if (lidos && !arquivo.valorDe(sha)) continue;
    esquecidas.add(sha);
    arquivo.anotar(sha, { giro: null });
  }
}

export function girarSozinha(foto, giro) {
  arquivo.anotar(foto.sha, { giro, sozinha: true }, ESPERA_DO_SOZINHO);
}

function decidir(foto, giro) {
  jaForamSozinhas.add(foto.sha);
  arquivo.anotar(foto.sha, { giro });
}

export const desfazerSozinha = (foto) => decidir(foto, 0);

export const manterSozinha = (foto) => decidir(foto, giroDe(foto));

export function girar(foto) {
  if (porConferir(foto)) jaForamSozinhas.add(foto.sha);
  const giro = (giroDe(foto) + 90) % 360;
  const podeVoltar = !jaForamSozinhas.has(foto.sha);
  if (!podeVoltar || !arquivo.voltarAoGuardado(foto.sha, (guardado) => (guardado?.giro ?? 0) === giro)) arquivo.anotar(foto.sha, { giro });
  return giro;
}

export function marcarGiro(imagem, giro) {
  if (giro) imagem.dataset.giro = giro;
  else delete imagem.dataset.giro;
}
