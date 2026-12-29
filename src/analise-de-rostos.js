import * as leitor from './leitor-de-rostos.js';
import { mesmoLugar } from './pessoas.js';

const ADIANTADAS = 4;
const FOTOS_POR_GRUPO = 40;
const RESERVA_DE_PEDIDOS = 500;
const FALHAS_SEGUIDAS = 5;
const TRAVA = 'drive-fotos-analise-de-rostos';

export const situacao = { fase: 'parada', feitas: 0, total: 0, baixado: 0, ate: null, erro: null };

let cancelar = null;
let rodando = null;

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

async function lerTodas(lista, deps, sinal) {
  mudar(deps, { fase: 'preparando', feitas: 0, total: lista.length, baixado: 0, ate: null, erro: null });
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
        resultado = await leitor.ler(arquivo);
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
    if (resultado?.pequenos && !sinal.aborted) {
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

export function comecar(lista, deps) {
  if (rodando) return rodando;
  cancelar = new AbortController();
  const { signal: sinal } = cancelar;
  situacao.fase = 'preparando';
  situacao.erro = null;
  rodando = comTrava(() => comTelaAcordada(() => lerTodas(lista, deps, sinal)), deps)
    .catch((erro) => {
      console.error(erro);
      situacao.erro = 'A análise parou por um erro. Tente de novo.';
    })
    .then(async () => {
      leitor.desligar();
      Object.assign(situacao, { fase: 'parada', ate: null });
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
