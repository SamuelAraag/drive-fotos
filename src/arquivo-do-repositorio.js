import { shaDoGit } from './foto.js';

const ESPERA_DEPOIS_DO_ERRO = 60000;
const VERSAO = 1;

export function criarArquivo({ caminho, campo, chaveLocal, mensagem, espera, vale }) {
  let deps = null;
  let lidos = new Map();
  let lidosDe = null;
  let pendentes = lerPendentes();
  let relogio = null;
  let gravando = false;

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

  function anotar(chave, valor) {
    const em = new Date().toISOString();
    pendentes.set(chave, { ...valor, em });
    guardarPendentes();
    agendar();
    return em;
  }

  async function lerArquivo(arvore) {
    const arquivo = arvore.find((item) => item.caminho === caminho);
    if (!arquivo) return { sha: null, valores: new Map() };
    if (arquivo.sha === lidosDe) return { sha: lidosDe, valores: new Map(lidos) };
    const dados = JSON.parse(await deps.lerTexto(arquivo.sha));
    return { sha: arquivo.sha, valores: new Map(Object.entries(dados[campo] ?? {})) };
  }

  async function puxar(arvore) {
    const { sha, valores } = await lerArquivo(arvore);
    const mudou = sha !== lidosDe;
    lidos = valores;
    lidosDe = sha;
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

  async function gravar() {
    if (gravando || pendentes.size === 0 || !deps.temToken()) return;
    gravando = true;
    const enviados = new Map(pendentes);
    try {
      const { sha, valores } = await lerArquivo(await deps.lerArvore());
      for (const [chave, valor] of enviados) {
        if (vale(valor)) valores.set(chave, valor);
        else valores.delete(chave);
      }
      const emOrdem = [...valores].sort(([a], [b]) => (a < b ? -1 : 1));
      const texto = `${JSON.stringify({ versao: VERSAO, [campo]: Object.fromEntries(emOrdem) }, null, 1)}\n`;
      const novo = await shaDoGit(texto);
      if (novo !== sha && (sha || valores.size > 0)) await deps.gravar([{ caminho, texto }], mensagem);
      lidos = valores;
      lidosDe = sha || valores.size > 0 ? novo : null;
      for (const [chave, enviado] of enviados) if (pendentes.get(chave) === enviado) pendentes.delete(chave);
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

  function limpar() {
    clearTimeout(relogio);
    relogio = null;
    lidos = new Map();
    lidosDe = null;
  }

  return { ligar: (dependencias) => (deps = dependencias), todos, anotar, puxar, retomar, limpar };
}
