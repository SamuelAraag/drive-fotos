const TEMPO_SEGUIDO = 8;

const respiro = () =>
  new Promise((pronto) => {
    const canal = new MessageChannel();
    canal.port1.onmessage = () => {
      canal.port1.close();
      pronto();
    };
    canal.port2.postMessage(null);
  });

export function criarFolego() {
  let inicio = performance.now();
  return async () => {
    if (performance.now() - inicio < TEMPO_SEGUIDO) return;
    await respiro();
    inicio = performance.now();
  };
}

export async function aosPoucos(passos, aindaVale) {
  const folego = criarFolego();
  for (const _ of passos) {
    await folego();
    if (!aindaVale()) return false;
  }
  return aindaVale();
}
