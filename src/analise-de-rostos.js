import * as leitor from './leitor-de-rostos.js';
import { mesmoLugar } from './pessoas.js';
import * as guardados from './rostos-guardados.js';

const ADIANTADAS = 4;
const FOTOS_POR_GRUPO = 40;
const RESERVA_DE_PEDIDOS = 500;
const FALHAS_SEGUIDAS = 5;
const TRAVA = 'drive-fotos-analise-de-rostos';
const VERSAO_DA_FILA = 1;
const CONFIGURACAO = 'yunet+sface|rapido-0-resgate-90-270|forca-4.8';
const CHAVE_DO_RESUMO = 'drive-fotos-analise-resumo';

export const situacao = { fase: 'parada', segmento: 0, feitas: 0, total: 0, feitas1: 0, total1: 0, feitas2: 0, total2: 0, fila2: 0, baixado: 0, ate: null, erro: null };

let cancelar = null;
let rodando = null;
let salvo = null;
let carregando = null;
const ouvintes = new Set();
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('drive-fotos-analise');

const resumo = () => ({ fase: situacao.fase, segmento: situacao.segmento, feitas: situacao.feitas, total: situacao.total, feitas1: situacao.feitas1, total1: situacao.total1, feitas2: situacao.feitas2, total2: situacao.total2, fila2: situacao.fila2, erro: situacao.erro });

function publicar() {
  const dados = resumo();
  try { localStorage.setItem(CHAVE_DO_RESUMO, JSON.stringify(dados)); } catch (erro) { console.error(erro); }
  for (const ouvinte of ouvintes) ouvinte(dados);
  canal?.postMessage(dados);
}

canal?.addEventListener('message', ({ data }) => {
  if (!data || typeof data !== 'object') return;
  Object.assign(situacao, data);
  for (const ouvinte of ouvintes) ouvinte(data);
});

export function observar(ouvinte) {
  ouvintes.add(ouvinte);
  ouvinte(resumo());
  return () => ouvintes.delete(ouvinte);
}

export async function carregar() {
  carregando ??= (async () => {
    salvo = await guardados.lerAnalise().catch(() => null);
    if (!salvo || salvo.versao !== VERSAO_DA_FILA || salvo.configuracao !== CONFIGURACAO) {
      salvo = null;
      publicar();
      return null;
    }
    Object.assign(situacao, salvo.resumo ?? {}, salvo.estado === 'pendente' ? { fase: 'parada' } : {});
    publicar();
    return salvo;
  })().finally(() => { carregando = null; });
  return carregando;
}

export const filaPendente = () => salvo?.estado === 'pendente' ? { ...salvo } : null;

async function guardarFila() {
  await guardados.guardarAnalise(salvo);
  publicar();
}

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
    resultado.rostos.push(...(await leitor.detalhar(original)).filter(({ caixa }) => !resultado.rostos.some((rosto) => mesmoLugar(rosto.caixa, caixa))));
  } catch (falha) {
    if (falha.parou) throw falha;
    console.error(falha);
  }
}

function precisaResgate(resultado) {
  return !resultado || resultado.rostos.length === 0 || resultado.pequenos > 0 || resultado.pistas > resultado.rostos.length || resultado.melhorCerteza < 0.7;
}

async function lerTodas(lista, deps, sinal, segmento) {
  mudar(deps, { fase: 'preparando', segmento, feitas: 0, total: lista.length, baixado: 0, ate: null, erro: null });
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
    if (arquivo) {
      try {
        resultado = await leitor.ler(arquivo, segmento === 1 ? 'rapido' : 'resgate');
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
    if (segmento === 1 && precisaResgate(resultado)) {
      if (!salvo.fila2.includes(atual.foto.sha)) salvo.fila2.push(atual.foto.sha);
      salvo.fila2 = [...new Set(salvo.fila2)];
      salvo.resumo.fila2 = salvo.fila2.length;
    }
    if (segmento === 2 && resultado?.pequenos && !sinal.aborted) {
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
    await deps.aoLer(atual.foto, resultado);
    const fila = segmento === 1 ? salvo.fila1 : salvo.fila2;
    const posicao = fila.indexOf(atual.foto.sha);
    if (posicao >= 0) fila.splice(posicao, 1);
    const feitas = situacao.feitas + 1;
    mudar(deps, {
      feitas,
      feitas1: segmento === 1 ? situacao.feitas1 + 1 : situacao.feitas1,
      feitas2: segmento === 2 ? situacao.feitas2 + 1 : situacao.feitas2,
      fila2: salvo.fila2.length,
    });
    salvo.resumo = { ...resumo(), total: lista.length, feitas, total1: segmento === 1 ? lista.length : situacao.total1, total2: segmento === 2 ? lista.length : situacao.total2, fila2: salvo.fila2.length };
    await guardarFila();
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

export function comecar(lista, deps, opcoes = {}) {
  if (rodando) return rodando;
  if (!opcoes.retomar) {
    salvo = {
      versao: VERSAO_DA_FILA,
      configuracao: CONFIGURACAO,
      estado: 'pendente',
      fila1: lista.map(({ sha }) => sha),
      fila2: [],
      resumo: { segmento: 1, feitas: 0, total: lista.length, feitas1: 0, total1: lista.length, feitas2: 0, total2: 0, fila2: 0, fase: 'parada', erro: null },
      substituir: Boolean(opcoes.substituir),
    };
    guardarFila().catch((erro) => console.error(erro));
  }
  cancelar = new AbortController();
  const { signal: sinal } = cancelar;
  situacao.fase = 'preparando';
  situacao.erro = null;
  const segmento = opcoes.retomar ? salvo.resumo.segmento : 1;
  rodando = comTrava(() => comTelaAcordada(async () => {
    await guardarFila();
    await lerTodas(lista, deps, sinal, segmento);
    if (!sinal.aborted && !situacao.erro && segmento === 1 && salvo.fila2.length > 0) {
      const mapa = new Map((deps.todasFotos?.() ?? lista).map((foto) => [foto.sha, foto]));
      const segunda = salvo.fila2.map((sha) => mapa.get(sha)).filter(Boolean);
      salvo.resumo = { ...resumo(), segmento: 2, feitas: 0, total: segunda.length, total2: segunda.length, feitas2: 0, fila2: segunda.length };
      await guardarFila();
      await lerTodas(segunda, deps, sinal, 2);
    }
  }), deps)
    .catch((erro) => {
      console.error(erro);
      situacao.erro = 'A análise parou por um erro. Tente de novo.';
    })
    .then(async () => {
      leitor.desligar();
      if (sinal.aborted) {
        salvo.resumo = { ...resumo(), fase: 'parada', ate: null };
        guardarFila().catch((erro) => console.error(erro));
      } else if (situacao.erro) {
        salvo.estado = 'pendente';
        salvo.resumo = { ...resumo(), fase: 'parada', ate: null };
        guardarFila().catch((erro) => console.error(erro));
      } else {
        salvo.estado = 'concluida';
        salvo.fila1 = [];
        salvo.fila2 = [];
        salvo.resumo = { ...resumo(), fase: 'parada', segmento: 0, fila2: 0 };
        guardarFila().catch((erro) => console.error(erro));
      }
      Object.assign(situacao, { fase: 'parada', ate: null });
      publicar();
      rodando = null;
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
