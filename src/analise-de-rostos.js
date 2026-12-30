import * as leitor from './leitor-de-rostos.js';
import { unirRostos } from './pessoas.js';
import * as guardados from './rostos-guardados.js';
import * as reler from './fotos-para-reler.js';
import { FORCA_MINIMA } from './posicao-das-fotos.js';
import { fimDoBackup } from './vez-do-envio.js';

const ADIANTADAS = 4;
const FOTOS_POR_GRUPO = 40;
const RESERVA_DE_PEDIDOS = 500;
const FALHAS_SEGUIDAS = 5;
const TRAVA = 'drive-fotos-analise-de-rostos';
const VERSAO_DA_FILA = 2;

export const situacao = { fase: 'parada', etapa: 1, feitas: 0, total: 0, baixado: 0, ate: null, erro: null, semRede: false };

let cancelar = null;
let rodando = null;
let pausada = false;
let filas = filasVazias();
const ouvintes = new Set();
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('drive-fotos-analise');

function filasVazias() {
  return { versao: VERSAO_DA_FILA, andando: false, pausada: false, daVez: null, primeira: [] };
}

const resumo = () => ({ fase: situacao.fase, etapa: situacao.etapa, feitas: situacao.feitas, total: situacao.total, erro: situacao.erro, faltam: filas.primeira.length + (filas.andando || filas.pausada ? reler.daSegunda().length : 0) });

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
  reler.recarregar();
  if (!filas.segunda) return;
  for (const { sha, motivo } of filas.segunda) reler.anotar(sha, reler.MOTIVOS[motivo]);
  delete filas.segunda;
  await guardarFilas();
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

export const naSegunda = reler.daSegunda;

export const interrompida = () => Boolean(filas.andando);

export const pausadaPelaPessoa = () => Boolean(filas.pausada);

export const daVez = () => filas.daVez ?? null;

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

async function darVezAoEnvio(deps, sinal) {
  const fim = deps.fimDoEnvio() ?? (await fimDoBackup(sinal))?.fim;
  if (!fim) return;
  mudar(deps, { fase: 'enviando' });
  await Promise.race([fim, new Promise((resolver) => sinal.addEventListener('abort', resolver, { once: true }))]);
  if (!sinal.aborted) mudar(deps, { fase: 'lendo' });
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

function falhaDaBusca(erro) {
  if (erro.tipo === 'rede') return { erro: 'A conexão caiu. A análise continua sozinha quando a internet voltar.', semRede: true };
  return { erro: erro.tipo ? erro.message : 'A análise parou por um erro. Tente de novo.' };
}

function motivoDaSegunda({ rostos, pequenos, duvidas }) {
  if (duvidas > 0) return reler.MOTIVOS.duvida;
  if (pequenos > 0) return reler.MOTIVOS.pequeno;
  if (rostos.length === 0) return reler.MOTIVOS.semRosto;
  return rostos.every(({ forca }) => forca < FORCA_MINIMA) ? reler.MOTIVOS.fraco : null;
}

async function lerTodas(lista, deps, sinal, etapa, ceder = () => false) {
  mudar(deps, { fase: etapa === situacao.etapa ? 'preparando' : 'lendo', etapa, feitas: 0, total: lista.length, baixado: 0, ate: null, erro: null });
  try {
    await leitor.preparar((baixado) => mudar(deps, { baixado }));
  } catch (erro) {
    console.error(erro);
    if (!sinal.aborted) mudar(deps, { erro: 'O leitor de rostos não baixou. A análise continua sozinha quando a internet voltar.', semRede: true });
    return false;
  }
  if (sinal.aborted) return false;
  mudar(deps, { fase: 'lendo' });
  const adiantadas = [];
  let proxima = 0;
  let semGrupo = 0;
  let falhas = 0;
  const pedir = (foto) => ({ foto, busca: deps.baixar(foto).then((arquivo) => ({ arquivo }), (erro) => ({ erro })) });
  const encher = () => {
    while (adiantadas.length < ADIANTADAS && proxima < lista.length) adiantadas.push(pedir(lista[proxima++]));
  };
  let completa = false;
  while (!sinal.aborted) {
    await darVezAoEnvio(deps, sinal);
    if (sinal.aborted) break;
    if (ceder()) {
      completa = true;
      break;
    }
    const { restante, volta } = deps.cota();
    if (restante !== null && restante < RESERVA_DE_PEDIDOS && volta > Date.now()) {
      await esperar(deps, volta, sinal);
      continue;
    }
    encher();
    const atual = adiantadas.shift();
    if (!atual) {
      completa = true;
      break;
    }
    const { arquivo, erro } = await atual.busca;
    if (sinal.aborted) break;
    if (erro && erro.tipo !== 'ausente') {
      if (erro.tipo === 'limite') {
        adiantadas.unshift(atual);
        await esperar(deps, Date.now() + erro.esperaMs, sinal);
        for (let i = 0; i < adiantadas.length && !sinal.aborted; i++) adiantadas[i] = pedir(adiantadas[i].foto);
        continue;
      }
      if (!deps.tokenVenceu(erro)) mudar(deps, falhaDaBusca(erro));
      break;
    }
    let resultado = null;
    if (arquivo) {
      try {
        resultado = await leitor.ler(arquivo, { comGiros: etapa === 2 });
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
          mudar(deps, falha.parou ? { erro: 'O leitor de rostos parou. Tente de novo.' } : falhaDaBusca(falha));
        }
        break;
      }
    }
    if (sinal.aborted) break;
    if (resultado?.posicoes) deps.aoVerPosicoes(atual.foto, resultado.posicoes);
    const { sha } = atual.foto;
    const motivo = etapa === 1 && resultado ? motivoDaSegunda(resultado) : null;
    if (motivo) reler.anotar(sha, motivo);
    const naoLeu = await deps.aoLer(atual.foto, resultado, !motivo);
    if (!motivo) reler.anotar(sha, naoLeu ? reler.MOTIVOS.falha : null);
    if (etapa === 1) filas.primeira = filas.primeira.filter((outra) => outra !== sha);
    await guardarFilas();
    mudar(deps, { feitas: situacao.feitas + 1 });
    if (++semGrupo >= FOTOS_POR_GRUPO) {
      semGrupo = 0;
      await deps.aoJuntar();
    }
  }
  return completa;
}

function comAsQueSobraram(lista) {
  return [...new Set([...lista.map(({ sha }) => sha), ...filas.primeira])];
}

async function lerEmOrdem(lista, deps, sinal, etapa) {
  const vistas = new Set(lista.map(({ sha }) => sha));
  const soEstas = filas.daVez ? new Set(filas.daVez) : null;
  if (soEstas) for (const { sha } of deps.semLeitura()) if (!soEstas.has(sha)) vistas.add(sha);
  const novas = () => deps.semLeitura().filter(({ sha }) => !vistas.has(sha));
  let completa = await lerTodas(lista, deps, sinal, etapa, () => etapa === 2 && novas().length > 0);
  while (completa) {
    const chegaram = novas();
    if (chegaram.length > 0) {
      for (const { sha } of chegaram) {
        vistas.add(sha);
        soEstas?.add(sha);
      }
      if (soEstas) filas.daVez = [...soEstas];
      filas.primeira = comAsQueSobraram(chegaram);
      await guardarFilas();
      completa = await lerTodas(chegaram, deps, sinal, 1);
      continue;
    }
    const segunda = naSegunda().filter((sha) => !soEstas || soEstas.has(sha)).map(deps.fotoPorSha).filter(Boolean);
    if (segunda.length === 0) return true;
    await deps.aoJuntar();
    deps.aoAcabarPrimeira();
    completa = await lerTodas(segunda, deps, sinal, 2, () => novas().length > 0);
  }
  return false;
}

async function comTrava(tarefa, deps, sozinha) {
  if (!navigator.locks) return tarefa();
  return navigator.locks.request(TRAVA, { ifAvailable: true }, (trava) => {
    if (trava) return tarefa();
    if (!sozinha) mudar(deps, { erro: 'A análise já está rodando em outra aba.' });
    return null;
  });
}

export function comecar(lista, deps, { etapa = 1, sozinha = false, daVez: soEstas = null } = {}) {
  if (rodando) return rodando;
  cancelar = new AbortController();
  pausada = false;
  const { signal: sinal } = cancelar;
  Object.assign(situacao, { fase: 'preparando', etapa, erro: null, semRede: false });
  const ler = async () => {
    await lerFilas();
    if (etapa === 1) filas.primeira = soEstas ? comAsQueSobraram(lista) : lista.map(({ sha }) => sha);
    Object.assign(filas, { andando: true, pausada: false, daVez: soEstas });
    await guardarFilas();
    const completa = await lerEmOrdem(lista, deps, sinal, etapa);
    if (completa || pausada) Object.assign(filas, { andando: false, pausada: !completa, daVez: null });
    await guardarFilas();
  };
  rodando = comTrava(() => comTelaAcordada(ler), deps, sozinha)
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
  pausada = true;
  cancelar.abort();
  await rodando;
}
