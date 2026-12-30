import { BRANCH_DADOS } from './github.js';

const BANCO = `drive-fotos-rostos-${BRANCH_DADOS}`;
const GAVETAS = ['leituras', 'recortes', 'estado'];
let banco = null;

function abrir() {
  banco ??= new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => {
      for (const nome of GAVETAS) pedido.result.createObjectStore(nome);
    };
    pedido.onerror = () => rejeitar(pedido.error);
    pedido.onsuccess = () => {
      pedido.result.onversionchange = () => {
        pedido.result.close();
        banco = null;
      };
      pedido.result.onclose = () => (banco = null);
      resolver(pedido.result);
    };
  }).catch((erro) => {
    banco = null;
    throw erro;
  });
  return banco;
}

async function transacao(gavetas, modo, tarefa) {
  const aberto = await abrir();
  return new Promise((resolver, rejeitar) => {
    const passo = aberto.transaction(gavetas, modo);
    const pedido = tarefa(...gavetas.map((nome) => passo.objectStore(nome)));
    passo.oncomplete = () => resolver(pedido?.result);
    passo.onerror = () => rejeitar(passo.error);
    passo.onabort = () => rejeitar(passo.error);
  });
}

export const lerLeituras = () => transacao(['leituras'], 'readonly', (gaveta) => gaveta.getAll());

export const lerEstado = (chave) => transacao(['estado'], 'readonly', (gaveta) => gaveta.get(chave));

export const guardarEstado = (chave, valor) => transacao(['estado'], 'readwrite', (gaveta) => gaveta.put(valor, chave));

const CHAVE_DA_ANALISE = 'analise-de-rostos';
export const lerAnalise = () => lerEstado(CHAVE_DA_ANALISE);
export const guardarAnalise = (valor) => guardarEstado(CHAVE_DA_ANALISE, valor);

const CHAVE_DAS_CONFERIDAS = 'posicoes-conferidas';
export const lerConferidas = () => lerEstado(CHAVE_DAS_CONFERIDAS);
export const guardarConferidas = (shas) => guardarEstado(CHAVE_DAS_CONFERIDAS, shas);

export const lerRecorte = (id) => transacao(['recortes'], 'readonly', (gaveta) => gaveta.get(id));

export const guardarRecorte = (id, recorte) => transacao(['recortes'], 'readwrite', (gaveta) => gaveta.put(recorte, id));

export const guardarLeituras = (leituras, recortes = []) =>
  transacao(['leituras', 'recortes'], 'readwrite', (daLeitura, doRecorte) => {
    for (const leitura of leituras) daLeitura.put(leitura, leitura.sha);
    for (const [id, recorte] of recortes) doRecorte.put(recorte, id);
  });

export const tirar = (leituras) =>
  transacao(['leituras', 'recortes'], 'readwrite', (daLeitura, doRecorte) => {
    for (const { sha, rostos } of leituras) {
      daLeitura.delete(sha);
      for (const { id } of rostos) doRecorte.delete(id);
    }
  });

export const limpar = () =>
  transacao(GAVETAS, 'readwrite', (...gavetas) => {
    for (const gaveta of gavetas) gaveta.clear();
  });
