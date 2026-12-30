import { criarArquivo } from './arquivo-do-repositorio.js';

const arquivo = criarArquivo({
  caminho: 'pessoas/papeis-de-parede.json',
  campo: 'papeis',
  chaveLocal: 'drive-fotos.papeis-pendentes',
  mensagem: 'pessoas: papel de parede',
  espera: 3000,
  vale: ({ foto }) => Boolean(foto),
});

export const { ligar, puxar, retomar, limpar } = arquivo;
export const todos = arquivo.todos;

export function anotar(rosto, { foto, posicao, giro }) {
  arquivo.anotar(rosto, { foto, ...(giro ? { giro } : {}), posicao: Math.round(posicao * 10) / 10 });
}

export function tirar(rostos) {
  for (const rosto of rostos) arquivo.anotar(rosto, { foto: null });
}
