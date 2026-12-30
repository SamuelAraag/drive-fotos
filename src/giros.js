import { criarArquivo } from './arquivo-do-repositorio.js';

const CHAVE_DAS_VISTAS = 'drive-fotos.giros-vistos';
const ESPERA_DO_SOZINHO = 60000;

const arquivo = criarArquivo({
  caminho: 'giros.json',
  campo: 'giros',
  chaveLocal: 'drive-fotos.giros-pendentes',
  mensagem: 'fotos: girar',
  espera: 800,
  vale: ({ giro }) => Number.isFinite(giro),
  aceita: (enviado, guardado) => !(enviado.sozinha && guardado),
});

const jaForamSozinhas = new Set();
let lidos = false;
let vistas = lerVistas();

function lerVistas() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CHAVE_DAS_VISTAS) ?? '[]');
    return new Set(Array.isArray(guardadas) ? guardadas : []);
  } catch {
    return new Set();
  }
}

export const { ligar, retomar, salvarAgora } = arquivo;

export async function puxar(arvore) {
  const mudou = await arquivo.puxar(arvore);
  lidos = true;
  return mudou;
}

export function limpar() {
  lidos = false;
  vistas = new Set();
  jaForamSozinhas.clear();
  localStorage.removeItem(CHAVE_DAS_VISTAS);
  arquivo.limpar();
}

export const prontos = () => lidos;

export const giroDe = (foto) => arquivo.valorDe(foto?.sha)?.giro ?? 0;

export const temMudanca = (foto) => arquivo.temPendente(foto.sha);

export const temDecisao = (foto) => arquivo.valorDe(foto.sha) !== null;

const sozinha = (foto) => Boolean(arquivo.valorDe(foto.sha)?.sozinha);

export const porConferir = (foto) => sozinha(foto) && !vistas.has(foto.sha);

export function marcarVista(foto) {
  vistas.add(foto.sha);
  try {
    localStorage.setItem(CHAVE_DAS_VISTAS, JSON.stringify([...vistas]));
  } catch (erro) {
    console.error(erro);
  }
}

export function girarSozinha(foto, giro) {
  arquivo.anotar(foto.sha, { giro, sozinha: true }, ESPERA_DO_SOZINHO);
}

export function desfazerSozinha(foto) {
  jaForamSozinhas.add(foto.sha);
  arquivo.anotar(foto.sha, { giro: 0 });
}

export function girar(foto) {
  if (sozinha(foto)) jaForamSozinhas.add(foto.sha);
  const giro = (giroDe(foto) + 90) % 360;
  const podeVoltar = !jaForamSozinhas.has(foto.sha);
  if (!podeVoltar || !arquivo.voltarAoGuardado(foto.sha, (guardado) => (guardado?.giro ?? 0) === giro)) arquivo.anotar(foto.sha, { giro });
  return giro;
}

export function marcarGiro(imagem, giro) {
  if (giro) imagem.dataset.giro = giro;
  else delete imagem.dataset.giro;
}
