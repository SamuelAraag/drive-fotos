const CHAVE = 'drive-fotos.enviadas-pelo-backup';

export function ler() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(guardadas) ? guardadas : [];
  } catch {
    return [];
  }
}

function guardar(shas) {
  try {
    if (shas.length > 0) localStorage.setItem(CHAVE, JSON.stringify(shas));
    else localStorage.removeItem(CHAVE);
  } catch (erro) {
    console.error(erro);
  }
}

export const incluir = (shas) => guardar([...new Set([...ler(), ...shas])]);

export function tirar(shas) {
  const prontas = new Set(shas);
  guardar(ler().filter((sha) => !prontas.has(sha)));
}
