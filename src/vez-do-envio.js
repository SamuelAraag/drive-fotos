const TRAVA = 'drive-fotos-envio-do-backup';
const ENTRE_CONFERENCIAS = 2000;

let proximaConferencia = 0;

export const comAVez = (tarefa) => (navigator.locks ? navigator.locks.request(TRAVA, tarefa) : tarefa());

export async function fimDoBackup(sinal) {
  if (!navigator.locks || Date.now() < proximaConferencia) return null;
  proximaConferencia = Date.now() + ENTRE_CONFERENCIAS;
  const { held } = await navigator.locks.query();
  if (!held.some(({ name }) => name === TRAVA)) return null;
  proximaConferencia = 0;
  return {
    fim: navigator.locks.request(TRAVA, { mode: 'shared', signal: sinal }, () => {}).catch((erro) => {
      if (!sinal.aborted) console.error(erro);
    }),
  };
}
