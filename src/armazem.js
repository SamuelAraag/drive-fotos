import { BRANCH_DADOS, NOME_DO_CACHE_DA_LISTAGEM } from './github.js';

const NOME_DO_CACHE = 'drive-fotos-arquivos-v1';
const CHAVE_ORIGINAIS = 'drive-fotos.originais';

const CHAVE_FOTOS = `drive-fotos.fotos.${BRANCH_DADOS}`;

const CHAVE_INDICES = `drive-fotos.indices.${BRANCH_DADOS}`;

const TETO_DE_ORIGINAIS = 1024 * 1024 * 1024;
const TETO_DE_MINIATURAS = 2000;
const GUARDADAS_ENTRE_FAXINAS = 100;
const ESPERA_PARA_GRAVAR_USOS = 3000;

const endereco = (sha) => `${location.origin}/__arquivo__/${sha}`;
const ENDERECO_DA_LISTA = `${location.origin}/__lista__/${BRANCH_DADOS}`;
const ENDERECO_DOS_USOS = `${location.origin}/__usos__`;

let cache = null;

function abrir() {
  cache ??= 'caches' in window ? caches.open(NOME_DO_CACHE).catch(() => null) : Promise.resolve(null);
  return cache;
}

let indiceDasOriginais = null;

function lerIndice() {
  if (indiceDasOriginais) return indiceDasOriginais;
  try {
    indiceDasOriginais = JSON.parse(localStorage.getItem(CHAVE_ORIGINAIS)) ?? {};
  } catch {
    indiceDasOriginais = {};
  }
  return indiceDasOriginais;
}

function gravarIndice(indice) {
  try {
    localStorage.setItem(CHAVE_ORIGINAIS, JSON.stringify(indice));
  } catch {
  }
}

let usos = new Map();
let gravarUsosEm = null;

async function lerUsosGuardados(arquivos) {
  try {
    const resposta = await arquivos.match(ENDERECO_DOS_USOS);
    return new Map(resposta ? Object.entries(await resposta.json()) : []);
  } catch {
    return new Map();
  }
}

async function juntarUsos(arquivos) {
  const juntos = await lerUsosGuardados(arquivos);
  for (const [sha, quando] of usos) juntos.set(sha, Math.max(quando, juntos.get(sha) ?? 0));
  return juntos;
}

function guardarUsos(arquivos, quando) {
  return arquivos.put(ENDERECO_DOS_USOS, new Response(JSON.stringify(Object.fromEntries(quando)), { headers: { 'Content-Type': 'application/json' } }));
}

async function gravarUsos() {
  clearTimeout(gravarUsosEm);
  gravarUsosEm = null;
  const arquivos = await abrir();
  if (!arquivos || usos.size === 0) return;
  await guardarUsos(arquivos, await juntarUsos(arquivos));
}

function anotarUso(sha) {
  usos.set(sha, Date.now());
  gravarUsosEm ??= setTimeout(() => gravarUsos().catch(() => {}), ESPERA_PARA_GRAVAR_USOS);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && gravarUsosEm !== null) gravarUsos().catch(() => {});
});

async function enxugar(arquivos, teto) {
  const indice = lerIndice();
  const porUso = Object.entries(indice).sort((a, b) => a[1][1] - b[1][1]);
  let total = porUso.reduce((soma, [, [tamanho]]) => soma + tamanho, 0);
  for (const [sha, [tamanho]] of porUso) {
    if (total <= teto) break;
    await arquivos.delete(endereco(sha));
    delete indice[sha];
    total -= tamanho;
  }
  gravarIndice(indice);
}

export async function tem(sha) {
  const arquivos = await abrir();
  if (!arquivos) return false;
  try {
    return Boolean(await arquivos.match(endereco(sha)));
  } catch {
    return false;
  }
}

export async function ler(sha) {
  const arquivos = await abrir();
  if (!arquivos) return null;
  try {
    const resposta = await arquivos.match(endereco(sha));
    if (!resposta) return null;
    const indice = lerIndice();
    if (indice[sha]) {
      indice[sha][1] = Date.now();
      gravarIndice(indice);
    } else anotarUso(sha);
    return await resposta.blob();
  } catch {
    return null;
  }
}

let guardadasDesdeAFaxina = 0;

async function enxugarMiniaturas(arquivos) {
  const originais = lerIndice();
  const pequenos = (await arquivos.keys())
    .filter((pedido) => pedido.url.includes('/__arquivo__/'))
    .map((pedido) => ({ pedido, sha: pedido.url.split('/').pop() }))
    .filter(({ sha }) => !originais[sha]);
  const quando = await juntarUsos(arquivos);
  pequenos.sort((a, b) => (quando.get(a.sha) ?? 0) - (quando.get(b.sha) ?? 0));
  const saem = pequenos.slice(0, Math.max(0, pequenos.length - TETO_DE_MINIATURAS));
  const lidasAntes = new Map(usos);
  for (const { pedido, sha } of saem) {
    if (usos.get(sha) !== lidasAntes.get(sha)) continue;
    await arquivos.delete(pedido);
    usos.delete(sha);
    quando.delete(sha);
  }
  await guardarUsos(arquivos, quando);
}

export async function guardar(sha, blob, { original }) {
  const arquivos = await abrir();
  if (!arquivos) return;
  try {
    if (!original) anotarUso(sha);
    await arquivos.put(endereco(sha), new Response(blob));
    if (!original) {
      if (++guardadasDesdeAFaxina >= GUARDADAS_ENTRE_FAXINAS) {
        guardadasDesdeAFaxina = 0;
        enxugarMiniaturas(arquivos).catch(() => {});
      }
      return;
    }
    const indice = lerIndice();
    indice[sha] = [blob.size, Date.now()];
    gravarIndice(indice);
    await enxugar(arquivos, TETO_DE_ORIGINAIS);
  } catch {
    await enxugar(arquivos, TETO_DE_ORIGINAIS / 2).catch(() => {});
  }
}

export async function apagar(shas) {
  const arquivos = await abrir();
  if (!arquivos) return;
  const indice = lerIndice();
  for (const sha of shas) {
    await arquivos.delete(endereco(sha)).catch(() => {});
    delete indice[sha];
  }
  gravarIndice(indice);
}

function lerListaAntiga() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_FOTOS));
    return Array.isArray(lista) ? lista : null;
  } catch {
    return null;
  }
}

function esquecerListaAntiga() {
  try {
    localStorage.removeItem(CHAVE_FOTOS);
  } catch {
    return;
  }
}

export async function lerFotos() {
  const arquivos = await abrir();
  try {
    const resposta = await arquivos?.match(ENDERECO_DA_LISTA);
    const lista = resposta ? await resposta.json() : null;
    if (Array.isArray(lista)) return lista;
  } catch {
    return lerListaAntiga();
  }
  return lerListaAntiga();
}

let gravacaoDaLista = Promise.resolve();

export function guardarFotos(lista) {
  const texto = JSON.stringify(lista);
  gravacaoDaLista = gravacaoDaLista.then(async () => {
    esquecerListaAntiga();
    const arquivos = await abrir();
    if (!arquivos) return false;
    try {
      await arquivos.put(ENDERECO_DA_LISTA, new Response(texto, { headers: { 'Content-Type': 'application/json' } }));
      return true;
    } catch {
      await arquivos.delete(ENDERECO_DA_LISTA).catch(() => {});
      return false;
    }
  });
  return gravacaoDaLista;
}

export function manterIndices(atuais) {
  try {
    const antes = JSON.parse(localStorage.getItem(CHAVE_INDICES)) ?? [];
    localStorage.setItem(CHAVE_INDICES, JSON.stringify(atuais));
    const velhos = antes.filter((sha) => !atuais.includes(sha));
    if (velhos.length) apagar(velhos);
  } catch {
  }
}

export async function limpar() {
  await gravacaoDaLista.catch(() => {});
  cache = null;
  indiceDasOriginais = null;
  clearTimeout(gravarUsosEm);
  gravarUsosEm = null;
  usos = new Map();
  try {
    for (const chave of Object.keys(localStorage)) {
      if (chave === CHAVE_ORIGINAIS || chave.startsWith('drive-fotos.fotos.') || chave.startsWith('drive-fotos.indices.')) localStorage.removeItem(chave);
    }
    if ('caches' in window) {
      await caches.delete(NOME_DO_CACHE);
      await caches.delete(NOME_DO_CACHE_DA_LISTAGEM);
    }
  } catch {
  }
}

export function pedirPermanencia() {
  navigator.storage?.persist?.().catch(() => {});
}
