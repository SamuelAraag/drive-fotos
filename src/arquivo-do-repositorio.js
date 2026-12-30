import { shaDoGit } from './foto.js';

const ESPERA_DEPOIS_DO_ERRO = 60000;
const TEMPO_DO_RECENTE = 60000;
const VERSAO = 1;

export function criarArquivo({ caminho, campo, chaveLocal, mensagem, espera, vale, aceita = () => true }) {
  let deps = null;
  const chaveDosLidos = `${chaveLocal}.lidos`;
  let { lidos, lidosDe } = lerLidos();
  const recentes = new Map();
  let pendentes = lerPendentes();
  let relogio = null;
  let gravando = false;
  let aoMudar = () => {};

  function lerLidos() {
    try {
      const { sha, valores } = JSON.parse(localStorage.getItem(chaveDosLidos)) ?? {};
      if (sha && Array.isArray(valores)) return { lidos: new Map(valores), lidosDe: sha };
    } catch (erro) {
      console.error(erro);
    }
    return { lidos: new Map(), lidosDe: null };
  }

  function guardarLidos(valores, sha) {
    lidos = valores;
    lidosDe = sha;
    try {
      if (sha) localStorage.setItem(chaveDosLidos, JSON.stringify({ sha, valores: [...valores] }));
      else localStorage.removeItem(chaveDosLidos);
    } catch (erro) {
      console.error(erro);
    }
  }

  function comRecentes(valores) {
    for (const [chave, { valor, ate }] of recentes) {
      if (Date.now() > ate) recentes.delete(chave);
      else if (!((valores.get(chave)?.em ?? '') >= valor.em)) {
        if (vale(valor)) valores.set(chave, valor);
        else valores.delete(chave);
      }
    }
    return valores;
  }

  function lerPendentes() {
    try {
      const guardados = JSON.parse(localStorage.getItem(chaveLocal) ?? '[]');
      return new Map(Array.isArray(guardados) ? guardados : []);
    } catch {
      return new Map();
    }
  }

  function guardarPendentes() {
    try {
      if (pendentes.size) localStorage.setItem(chaveLocal, JSON.stringify([...pendentes]));
      else localStorage.removeItem(chaveLocal);
    } catch (erro) {
      console.error(erro);
    }
  }

  function todos() {
    const juntos = new Map([...lidos, ...pendentes]);
    for (const [chave, valor] of juntos) if (!vale(valor)) juntos.delete(chave);
    return juntos;
  }

  function anotar(chave, valor, quando) {
    const em = new Date().toISOString();
    pendentes.set(chave, { ...valor, em });
    guardarPendentes();
    agendar(quando);
    return em;
  }

  function valorDe(chave) {
    const valor = pendentes.get(chave) ?? lidos.get(chave);
    return valor && vale(valor) ? valor : null;
  }

  function voltarAoGuardado(chave, ehIgual) {
    if (gravando || !ehIgual(lidos.get(chave))) return false;
    pendentes.delete(chave);
    guardarPendentes();
    if (pendentes.size === 0) {
      clearTimeout(relogio);
      relogio = null;
    }
    return true;
  }

  async function lerArquivo(arvore) {
    const arquivo = arvore.find((item) => item.caminho === caminho);
    if (!arquivo) return { sha: null, valores: comRecentes(new Map()) };
    if (arquivo.sha === lidosDe) return { sha: lidosDe, valores: comRecentes(new Map(lidos)) };
    const dados = JSON.parse(await deps.lerTexto(arquivo.sha));
    return { sha: arquivo.sha, valores: comRecentes(new Map(Object.entries(dados[campo] ?? {}))) };
  }

  async function puxar(arvore) {
    const { sha, valores } = await lerArquivo(arvore);
    const mudou = sha !== lidosDe;
    guardarLidos(valores, sha);
    return mudou;
  }

  function agendar(quando = espera) {
    clearTimeout(relogio);
    relogio = setTimeout(() => {
      relogio = null;
      gravar().catch((erro) => console.error(erro));
    }, quando);
  }

  function retomar() {
    if (pendentes.size > 0 && relogio === null && !gravando) agendar();
  }

  function salvarAgora() {
    if (pendentes.size > 0 && !gravando) agendar();
  }

  async function gravar() {
    if (gravando || pendentes.size === 0 || !deps.temToken()) return;
    gravando = true;
    const enviados = new Map(pendentes);
    try {
      const { sha, valores } = await lerArquivo(await deps.lerArvore());
      const recusados = new Set();
      for (const [chave, valor] of enviados) {
        if (!aceita(valor, valores.get(chave), chave)) recusados.add(chave);
        else if (vale(valor)) valores.set(chave, valor);
        else valores.delete(chave);
      }
      const emOrdem = [...valores].sort(([a], [b]) => (a < b ? -1 : 1));
      const texto = `${JSON.stringify({ versao: VERSAO, [campo]: Object.fromEntries(emOrdem) }, null, 1)}\n`;
      const novo = await shaDoGit(texto);
      if (novo !== sha && (sha || valores.size > 0)) await deps.gravar([{ caminho, texto }], mensagem);
      guardarLidos(valores, sha || valores.size > 0 ? novo : null);
      for (const [chave, valor] of enviados) if (!recusados.has(chave)) recentes.set(chave, { valor, ate: Date.now() + TEMPO_DO_RECENTE });
      for (const [chave, enviado] of enviados) if (pendentes.get(chave) === enviado) pendentes.delete(chave);
      guardarPendentes();
    } catch (erro) {
      console.error(erro);
      if (!deps.tokenVenceu(erro)) {
        agendar(ESPERA_DEPOIS_DO_ERRO);
        aoMudar('falhou', [...enviados.keys()]);
      }
      return;
    } finally {
      gravando = false;
    }
    aoMudar('salvo', [...enviados.keys()].filter((chave) => !pendentes.has(chave)));
    if (pendentes.size > 0) agendar();
  }

  function recarregar() {
    if (gravando) return;
    ({ lidos, lidosDe } = lerLidos());
    pendentes = lerPendentes();
  }

  function limpar() {
    clearTimeout(relogio);
    relogio = null;
    recentes.clear();
    guardarLidos(new Map(), null);
  }

  function ligar({ aoMudar: avisar, ...dependencias }) {
    deps = dependencias;
    if (avisar) aoMudar = avisar;
  }

  return { ligar, todos, temPendente: (chave) => pendentes.has(chave), valorDe, voltarAoGuardado, anotar, puxar, retomar, salvarAgora, gravar, recarregar, limpar };
}
