import { shaDoGit } from './foto.js';

const ARQUIVO = 'pessoas/respostas.json';
const CHAVE = 'drive-fotos.respostas-pendentes';
const ESPERA_PARA_GRAVAR = 10000;
const ESPERA_DEPOIS_DO_ERRO = 60000;
const VERSAO = 1;

let deps = null;
let lidas = new Map();
let lidasDe = null;
let pendentes = lerPendentes();
let relogio = null;
let gravando = false;

export const chaveDosRostos = (a, b) => [a, b].sort().join(' ');

export function ligar(dependencias) {
  deps = dependencias;
}

function lerPendentes() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return new Map(Array.isArray(guardadas) ? guardadas : []);
  } catch {
    return new Map();
  }
}

function guardarPendentes() {
  try {
    if (pendentes.size) localStorage.setItem(CHAVE, JSON.stringify([...pendentes]));
    else localStorage.removeItem(CHAVE);
  } catch (erro) {
    console.error(erro);
  }
}

export function todas() {
  const juntas = new Map([...lidas, ...pendentes]);
  for (const [chave, { resposta }] of juntas) if (!resposta) juntas.delete(chave);
  return juntas;
}

export function anotar(a, b, resposta) {
  const chave = chaveDosRostos(a, b);
  const em = new Date().toISOString();
  pendentes.set(chave, { resposta, em });
  guardarPendentes();
  agendar();
  return { chave, em };
}

export function tirar(chaves) {
  for (const chave of chaves) pendentes.set(chave, { resposta: null, em: new Date().toISOString() });
  guardarPendentes();
  agendar();
}

async function lerArquivo(arvore) {
  const arquivo = arvore.find(({ caminho }) => caminho === ARQUIVO);
  if (!arquivo) return { sha: null, respostas: new Map() };
  if (arquivo.sha === lidasDe) return { sha: lidasDe, respostas: new Map(lidas) };
  const dados = JSON.parse(await deps.lerTexto(arquivo.sha));
  return { sha: arquivo.sha, respostas: new Map(Object.entries(dados.respostas ?? {})) };
}

export async function puxar(arvore) {
  const lido = await lerArquivo(arvore);
  lidas = lido.respostas;
  lidasDe = lido.sha;
}

export function retomar() {
  if (pendentes.size > 0 && relogio === null && !gravando) agendar();
}

function agendar(espera = ESPERA_PARA_GRAVAR) {
  clearTimeout(relogio);
  relogio = setTimeout(() => {
    relogio = null;
    gravar().catch((erro) => console.error(erro));
  }, espera);
}

async function gravar() {
  if (gravando || pendentes.size === 0 || !deps.temToken()) return;
  gravando = true;
  const enviadas = new Map(pendentes);
  try {
    const { sha, respostas } = await lerArquivo(await deps.lerArvore());
    for (const [chave, { resposta, em }] of enviadas) {
      if (resposta) respostas.set(chave, { resposta, em });
      else respostas.delete(chave);
    }
    const emOrdem = [...respostas].sort(([a], [b]) => (a < b ? -1 : 1));
    const texto = `${JSON.stringify({ versao: VERSAO, respostas: Object.fromEntries(emOrdem) }, null, 1)}\n`;
    const novo = await shaDoGit(texto);
    if (novo !== sha && (sha || respostas.size > 0)) await deps.gravar([{ caminho: ARQUIVO, texto }], 'pessoas: respostas');
    lidas = respostas;
    lidasDe = sha || respostas.size > 0 ? novo : null;
    for (const [chave, enviada] of enviadas) if (pendentes.get(chave) === enviada) pendentes.delete(chave);
    guardarPendentes();
  } catch (erro) {
    console.error(erro);
    if (!deps.tokenVenceu(erro)) agendar(ESPERA_DEPOIS_DO_ERRO);
    return;
  } finally {
    gravando = false;
  }
  if (pendentes.size > 0) agendar();
}

export function limpar() {
  clearTimeout(relogio);
  relogio = null;
  lidas = new Map();
  lidasDe = null;
}
