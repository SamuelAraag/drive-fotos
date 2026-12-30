import * as leitor from './leitor-de-rostos.js';
import { unirRostos } from './pessoas.js';
import * as guardados from './rostos-guardados.js';

const ADIANTADAS = 4;
const FOTOS_POR_GRUPO = 40;
const RESERVA_DE_PEDIDOS = 500;
const FALHAS_SEGUIDAS = 5;
const TRAVA = 'drive-fotos-analise-de-rostos';
const VERSAO_DA_FILA = 2;
const ORDEM = { duvida: 0, pequeno: 1, semRosto: 2 };

export const situacao = { fase: 'parada', etapa: 1, feitas: 0, total: 0, baixado: 0, ate: null, erro: null };

let cancelar = null;
let rodando = null;
let filas = filasVazias();
const ouvintes = new Set();
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('drive-fotos-analise');

function filasVazias() {
  return { versao: VERSAO_DA_FILA, primeira: [], segunda: [] };
}

const resumo = () => ({ fase: situacao.fase, etapa: situacao.etapa, feitas: situacao.feitas, total: situacao.total, erro: situacao.erro, faltam: filas.primeira.length });

const avisar = (dados) => {
  for (const ouvinte of ouvintes) ouvinte(dados);
};

function publicar() {
  const dados = resumo();
  avisar(dados);
  canal?.postMessage(dados);
}

async function lerFilas() {
  const guardadas = await guardados.lerAnalise();
  filas = guardadas?.versao === VERSAO_DA_FILA ? guardadas : filasVazias();
}

export async function carregar() {
  if (rodando) return;
  try {
    await lerFilas();
  } catch (erro) {
    console.error(erro);
  }
  avisar(resumo());
}

canal?.addEventListener('message', ({ data }) => {
  if (rodando || !data) return;
  avisar(data);
  if (data.fase === 'parada') carregar();
});

globalThis.addEventListener?.('pagehide', () => {
  if (rodando) canal?.postMessage({ ...resumo(), fase: 'parada' });
});

export function observar(ouvinte) {
  ouvintes.add(ouvinte);
  ouvinte(resumo());
  return () => ouvintes.delete(ouvinte);
}

export const naPrimeira = () => [...filas.primeira];

export const naSegunda = () => [...filas.segunda].sort((a, b) => ORDEM[a.motivo] - ORDEM[b.motivo]).map(({ sha }) => sha);

const guardarFilas = () => guardados.guardarAnalise(filas);

function dormirAte(quando, sinal) {
  return new Promise((resolver) => {
    const relogio = setTimeout(resolver, Math.max(0, quando - Date.now()));
    sinal.addEventListener('abort', () => {
      clearTimeout(relogio);
      resolver();
    }, { once: true });
  });
}

async function comTelaAcordada(tarefa) {
  let trava = null;
  const pedir = async () => {
    if (document.hidden) return;
    trava = (await navigator.wakeLock?.request('screen').catch(() => null)) ?? null;
  };
  await pedir();
  document.addEventListener('visibilitychange', pedir);
  try {
    return await tarefa();
  } finally {
    document.removeEventListener('visibilitychange', pedir);
    trava?.release().catch(() => {});
  }
}

const mudar = (deps, novo) => {
  Object.assign(situacao, novo);
  deps.aoAndar();
  publicar();
};

async function esperar(deps, quando, sinal) {
  mudar(deps, { fase: 'esperando', ate: new Date(quando) });
  await dormirAte(quando, sinal);
  if (!sinal.aborted) mudar(deps, { fase: 'lendo', ate: null });
}

async function baixarOriginal(foto, deps, sinal) {
  while (!sinal.aborted) {
    try {
      return await deps.baixarOriginal(foto);
    } catch (erro) {
      if (erro.tipo === 'ausente') return null;
      if (erro.tipo !== 'limite') throw erro;
      await esperar(deps, Date.now() + erro.esperaMs, sinal);
    }
  }
  return null;
}

async function procurarPequenos(foto, resultado, deps, sinal) {
  const original = await baixarOriginal(foto, deps, sinal);
  if (!original || sinal.aborted) return;
  try {
    resultado.rostos = unirRostos(resultado.rostos, await leitor.detalhar(original));
  } catch (falha) {
    if (falha.parou) throw falha;
    console.error(falha);
  }
}

function motivoDaSegunda({ rostos, pequenos, duvidas }) {
  if (duvidas > 0) return 'duvida';
  if (pequenos > 0) return 'pequeno';
  return rostos.length === 0 ? 'semRosto' : null;
}

async function lerTodas(lista, deps, sinal, etapa, soPosicao) {
  mudar(deps, { fase: 'preparando', etapa, feitas: 0, total: lista.length, baixado: 0, ate: null, erro: null });
  try {
    await leitor.preparar((baixado) => mudar(deps, { baixado }));
  } catch (erro) {
    console.error(erro);
    if (!sinal.aborted) mudar(deps, { erro: 'O leitor de rostos não baixou. Confira a internet e tente de novo.' });
    return;
  }
  if (sinal.aborted) return;
  mudar(deps, { fase: 'lendo' });
  const adiantadas = [];
  let proxima = 0;
  let semGrupo = 0;
  let falhas = 0;
  const pedir = (foto) => ({ foto, busca: deps.baixar(foto).then((arquivo) => ({ arquivo }), (erro) => ({ erro })) });
  const encher = () => {
    while (adiantadas.length < ADIANTADAS && proxima < lista.length) adiantadas.push(pedir(lista[proxima++]));
  };
  while (!sinal.aborted) {
    const { restante, volta } = deps.cota();
    if (restante !== null && restante < RESERVA_DE_PEDIDOS && volta > Date.now()) {
      await esperar(deps, volta, sinal);
      continue;
    }
    encher();
    const atual = adiantadas.shift();
    if (!atual) break;
    const { arquivo, erro } = await atual.busca;
    if (sinal.aborted) break;
    if (erro && erro.tipo !== 'ausente') {
      if (erro.tipo === 'limite') {
        adiantadas.unshift(atual);
        await esperar(deps, Date.now() + erro.esperaMs, sinal);
        for (let i = 0; i < adiantadas.length && !sinal.aborted; i++) adiantadas[i] = pedir(adiantadas[i].foto);
        continue;
      }
      if (!deps.tokenVenceu(erro)) mudar(deps, { erro: erro.tipo ? erro.message : 'A análise parou por um erro. Tente de novo.' });
      break;
    }
    let resultado = null;
    const jaLida = soPosicao.has(atual.foto.sha);
    let posicoes = jaLida ? [] : null;
    if (arquivo) {
      try {
        if (!jaLida) resultado = await leitor.ler(arquivo, { comGiros: etapa === 2 });
        if (deps.faltaPosicao(atual.foto)) posicoes = await leitor.verPosicoes(arquivo);
        falhas = 0;
      } catch (falha) {
        console.error(falha);
        falhas++;
        if (!sinal.aborted && (falha.parou || falhas >= FALHAS_SEGUIDAS)) {
          mudar(deps, { erro: 'O leitor de rostos parou. Tente de novo.' });
          break;
        }
      }
    }
    if (etapa === 2 && resultado?.pequenos && !sinal.aborted) {
      try {
        await procurarPequenos(atual.foto, resultado, deps, sinal);
      } catch (falha) {
        console.error(falha);
        if (!sinal.aborted && !deps.tokenVenceu(falha)) {
          mudar(deps, { erro: falha.parou ? 'O leitor de rostos parou. Tente de novo.' : falha.tipo ? falha.message : 'A análise parou por um erro. Tente de novo.' });
        }
        break;
      }
    }
    if (sinal.aborted) break;
    const viuPosicao = posicoes ? deps.aoVerPosicao(atual.foto, posicoes) : false;
    if (jaLida) {
      if (viuPosicao) await deps.anotarPosicao(atual.foto);
      mudar(deps, { feitas: situacao.feitas + 1 });
      continue;
    }
    const { sha } = atual.foto;
    const motivo = etapa === 1 && resultado ? motivoDaSegunda(resultado) : null;
    await deps.aoLer(atual.foto, resultado, !motivo, viuPosicao);
    if (etapa === 1) filas.primeira = filas.primeira.filter((outra) => outra !== sha);
    filas.segunda = filas.segunda.filter((outra) => outra.sha !== sha);
    if (motivo) filas.segunda.push({ sha, motivo });
    await guardarFilas();
    mudar(deps, { feitas: situacao.feitas + 1 });
    if (++semGrupo >= FOTOS_POR_GRUPO) {
      semGrupo = 0;
      await deps.aoJuntar();
    }
  }
}

async function comTrava(tarefa, deps) {
  if (!navigator.locks) return tarefa();
  return navigator.locks.request(TRAVA, { ifAvailable: true }, (trava) => {
    if (trava) return tarefa();
    mudar(deps, { erro: 'A análise já está rodando em outra aba.' });
    return null;
  });
}

export function comecar(lista, deps, { etapa = 1, soPosicao = new Set() } = {}) {
  if (rodando) return rodando;
  cancelar = new AbortController();
  const { signal: sinal } = cancelar;
  Object.assign(situacao, { fase: 'preparando', etapa, erro: null });
  const ler = async () => {
    await lerFilas();
    if (etapa === 1) filas.primeira = lista.map(({ sha }) => sha).filter((sha) => !soPosicao.has(sha));
    await guardarFilas();
    await lerTodas(lista, deps, sinal, etapa, soPosicao);
  };
  rodando = comTrava(() => comTelaAcordada(ler), deps)
    .catch((erro) => {
      console.error(erro);
      situacao.erro = 'A análise parou por um erro. Tente de novo.';
    })
    .then(async () => {
      leitor.desligar();
      Object.assign(situacao, { fase: 'parada', ate: null });
      rodando = null;
      publicar();
      await deps.aoTerminar();
    });
  return rodando;
}

export async function pausar() {
  if (!rodando) return;
  situacao.fase = 'pausando';
  cancelar.abort();
  await rodando;
}
