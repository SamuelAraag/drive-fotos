let trabalhador = null;
let proximo = 1;
const pedidos = new Map();

function criar() {
  const novo = new Worker(new URL('./trabalhador-de-rostos.js', import.meta.url), { type: 'module' });
  novo.addEventListener('message', ({ data }) => {
    const pedido = pedidos.get(data.n);
    if (!pedido) return;
    if (data.fracao !== undefined) {
      pedido.aoAndar?.(data.fracao);
      return;
    }
    pedidos.delete(data.n);
    if (data.erro) pedido.rejeitar(new Error(data.erro));
    else pedido.resolver(data.resultado);
  });
  novo.addEventListener('error', (evento) => {
    console.error(evento.message);
    desligar();
  });
  return novo;
}

export function desligar() {
  trabalhador?.terminate();
  trabalhador = null;
  for (const pedido of pedidos.values()) pedido.rejeitar(Object.assign(new Error('O leitor de rostos parou.'), { parou: true }));
  pedidos.clear();
}

export function desligarSeParado() {
  if (pedidos.size === 0) desligar();
}

function pedir(dados, aoAndar) {
  trabalhador ??= criar();
  return new Promise((resolver, rejeitar) => {
    const n = proximo++;
    pedidos.set(n, { resolver, rejeitar, aoAndar });
    trabalhador.postMessage({ ...dados, n });
  });
}

export const preparar = (aoAndar) => pedir({ tipo: 'preparar' }, aoAndar);
export const ler = (arquivo, { comGiros = false } = {}) => pedir({ tipo: 'ler', arquivo, comGiros });
export const detalhar = (arquivo) => pedir({ tipo: 'detalhar', arquivo });
export const baixado = () => pedir({ tipo: 'baixado' });
export const verPosicoes = (arquivo) => pedir({ tipo: 'posicoes', arquivo });
export const descrever = (arquivo, caixa) => pedir({ tipo: 'descrever', arquivo, caixa });
export const recortar = (arquivo, caixa, tamanho) => pedir({ tipo: 'recortar', arquivo, caixa, tamanho });
