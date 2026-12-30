import * as acervo from './acervo-de-pessoas.js';
import * as analise from './analise-de-rostos.js';
import * as armazem from './armazem.js';
import * as enviadas from './enviadas-pelo-backup.js';
import * as github from './github.js';
import * as giros from './giros.js';
import * as leitor from './leitor-de-rostos.js';
import { montarFotos } from './lista-de-fotos.js';
import { girarSeDeitada } from './posicao-das-fotos.js';

const TEMPO_ENTRE_SUBIDAS = 600000;
const NINGUEM = new Set();

let aoMudar = () => {};
let tokenVenceu = null;
let comecando = false;
let faltaLeitor = false;
let subidaEm = 0;

const lerArquivo = async (sha) => (await armazem.ler(sha)) ?? github.lerBlob(sha);

export function ligar(dependencias) {
  ({ aoMudar, tokenVenceu } = dependencias);
  const repositorio = {
    lerArvore: github.lerArvore,
    lerTexto: async (sha) => (await github.lerBlob(sha)).text(),
    gravar: github.gravar,
    temToken: () => Boolean(github.lerToken()),
    tokenVenceu,
  };
  giros.ligar(repositorio);
  acervo.ligar({ ...repositorio, fotosDa: montarFotos });
  addEventListener('online', () => {
    if (analise.situacao.semRede) analisar().catch((erro) => console.error(erro));
  });
}

async function juntarNovos() {
  await acervo.agruparNovos(NINGUEM);
  await acervo.aplicarRespostas();
}

function subir() {
  subidaEm = Date.now();
  acervo.subirAnalise().catch((erro) => console.error(erro));
}

async function conferir() {
  await analise.carregar();
  const arvore = await github.lerArvore();
  acervo.atualizarFotos(montarFotos(arvore));
  await acervo.preparar();
  await giros.puxar(arvore);
  await acervo.sincronizar();
}

function proxima(daVez) {
  const semLer = new Set([...acervo.semNenhumaLeitura().map(({ sha }) => sha), ...analise.naPrimeira()]);
  const naFila = (shas) => shas.map(acervo.fotoPorSha).filter(Boolean);
  const primeira = naFila(daVez.filter((sha) => semLer.has(sha)));
  if (primeira.length > 0) return { lista: primeira, etapa: 1 };
  const estas = new Set(daVez);
  return { lista: naFila(analise.naSegunda().filter((sha) => estas.has(sha))), etapa: 2 };
}

function mostrarAndamento() {
  const { fase, etapa, feitas, total, baixado } = analise.situacao;
  aoMudar({ situacao: 'andando', fase: fase === 'preparando' && faltaLeitor ? 'baixando' : fase, etapa, feitas, total, baixado });
}

async function rodar() {
  await conferir();
  if (analise.pausadaPelaPessoa() || (analise.interrompida() && !analise.daVez())) return { situacao: 'pausada' };
  const daVez = [...new Set([...(analise.daVez() ?? []), ...enviadas.ler()])];
  const { lista, etapa } = proxima(daVez);
  if (lista.length > 0) {
    subidaEm = Date.now();
    await analise.comecar(lista, {
      cota: () => github.cota,
      fimDoEnvio: () => null,
      tokenVenceu,
      baixar: (foto) => lerArquivo(foto.miniatura ?? foto.sha),
      baixarOriginal: ({ sha }) => lerArquivo(sha),
      fotoPorSha: acervo.fotoPorSha,
      semLeitura: acervo.semLeitura,
      aoAndar: mostrarAndamento,
      aoLer: acervo.incluirLeitura,
      aoVerPosicoes: girarSeDeitada,
      aoJuntar: async () => {
        await juntarNovos();
        if (Date.now() - subidaEm > TEMPO_ENTRE_SUBIDAS) subir();
      },
      aoAcabarPrimeira: subir,
      aoTerminar: async () => {
        giros.salvarAgora();
        await juntarNovos();
        subir();
      },
    }, { etapa, sozinha: true, daVez });
    if (analise.situacao.erro) return { situacao: 'parou', erro: analise.situacao.erro };
    if (proxima(daVez).lista.length > 0) return { situacao: 'outra' };
  }
  enviadas.tirar(daVez);
  return { situacao: 'pronta' };
}

export async function analisar() {
  if (comecando || enviadas.ler().length === 0) return;
  comecando = true;
  try {
    aoMudar({ situacao: 'andando', fase: 'preparando' });
    faltaLeitor = !(await leitor.baixado());
    let fim;
    do fim = await rodar();
    while (fim.situacao === 'pronta' && enviadas.ler().length > 0);
    aoMudar(fim);
  } catch (erro) {
    console.error(erro);
    if (!tokenVenceu(erro)) aoMudar({ situacao: 'parou', erro: 'A análise parou por um erro. Tente de novo.' });
  } finally {
    comecando = false;
  }
}
