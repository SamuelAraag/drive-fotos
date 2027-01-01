import { criarArquivo } from './arquivo-do-repositorio.js';

const arquivo = criarArquivo({
  caminho: 'pessoas/respostas.json',
  campo: 'respostas',
  chaveLocal: 'drive-fotos.respostas-pendentes',
  mensagem: 'pessoas: respostas',
  espera: 10000,
  vale: ({ resposta }) => Boolean(resposta),
});

export const { ligar, puxar, retomar, limpar, temPendente } = arquivo;
export const todas = arquivo.todos;

export const chaveDosRostos = (a, b) => [a, b].sort().join(' ');

export function anotar(a, b, resposta) {
  const chave = chaveDosRostos(a, b);
  return { chave, em: arquivo.anotar(chave, { resposta }) };
}

export function tirar(chaves) {
  for (const chave of chaves) arquivo.anotar(chave, { resposta: null });
}
