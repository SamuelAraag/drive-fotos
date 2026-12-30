import { criarArquivo } from './arquivo-do-repositorio.js';

export const MOTIVOS = { duvida: 'rosto-em-duvida', fraco: 'rosto-pouco-nitido', pequeno: 'rosto-pequeno', semRosto: 'sem-rosto', falha: 'falha-na-leitura' };
const DA_SEGUNDA = [MOTIVOS.duvida, MOTIVOS.fraco, MOTIVOS.pequeno, MOTIVOS.semRosto];

const arquivo = criarArquivo({
  caminho: 'pessoas/fotos-para-reler.json',
  campo: 'fotos',
  chaveLocal: 'drive-fotos.fotos-para-reler-pendentes',
  mensagem: 'pessoas: fotos para reler',
  espera: 60000,
  vale: ({ motivo }) => Boolean(motivo),
  aceita: (enviado, guardado) => !(guardado?.em > enviado.em),
});

export const { ligar, puxar, retomar, limpar, recarregar } = arquivo;
export const salvar = arquivo.gravar;

const motivoDe = (sha) => arquivo.valorDe(sha)?.motivo ?? null;

export const falhou = (sha) => motivoDe(sha) === MOTIVOS.falha;

export function anotar(sha, motivo) {
  if (motivoDe(sha) !== motivo) arquivo.anotar(sha, { motivo });
}

export function tirar(shas) {
  for (const sha of shas) anotar(sha, null);
}

export const todas = () => [...arquivo.todos().keys()];

export function daSegunda() {
  const lista = [...arquivo.todos()].map(([sha, { motivo }]) => ({ sha, ordem: DA_SEGUNDA.indexOf(motivo) }));
  return lista.filter(({ ordem }) => ordem >= 0).sort((a, b) => a.ordem - b.ordem).map(({ sha }) => sha);
}
