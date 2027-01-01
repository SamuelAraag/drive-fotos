import { ARQUIVO_DAS_APLICADAS, ARQUIVO_DAS_PESSOAS, ARQUIVO_DO_ANO, ASSINATURAS_DO_ANO, PASSE, arredondarMedidas, juntarAplicadas, lerArquivos, mesmoNaFoto, montarAnalise, montarAplicadas, montarArquivos, montarLeitura, passeDe, fotoDoRosto, textoParaVetor, trocarIds } from './pessoas-arquivos.js';
import { MENOR_ROSTO } from './rosto.js';
import { shaDoGit } from './foto.js';
import { giroDe } from './giros.js';
import * as guardados from './rostos-guardados.js';
import * as logica from './pessoas.js';
import * as papeis from './papeis-de-parede.js';
import * as reler from './fotos-para-reler.js';
import * as respostas from './respostas.js';

const ESPERA_PARA_GRAVAR = 5000;
const ESPERA_DEPOIS_DO_ERRO = 60000;
const TEMPO_DA_SUPERADA = 60000;
const CHAVE = 'pessoas';
const CHAVE_DA_FILA = 'fila-da-folha';
const TAMANHO_DA_FILA = 30;
const VOLTAS_GUARDADAS = 10;
const TIPO_DA_RESPOSTA = { mesma: 'juntar', diferentes: 'diferentes', pular: 'pular' };

let deps = null;
let fotos = null;
let fotoDe = new Map();
let leituras = new Map();
let porId = new Map();
let registro = registroVazio();
let anteriores = [];
let preparo = null;
let leituraDoRegistro = null;
let porFoto = null;
let relogio = null;
let gravando = null;
let superada = null;
let baixados = new Map();
let emFila = Promise.resolve();
let aoTrocarRostos = () => {};
let vez = 0;

function registroVazio() {
  return { estado: logica.estadoVazio(), pendentes: [], pessoasLidas: null, anosLidos: {}, assinaturasLidas: {}, sujo: false, respostasAplicadas: {}, aplicadasLidas: null, aplicadasConferidas: false };
}

export function ligar(dependencias) {
  deps = dependencias;
  aoTrocarRostos = dependencias.aoTrocarRostos ?? aoTrocarRostos;
  respostas.ligar(dependencias);
  papeis.ligar(dependencias);
  reler.ligar(dependencias);
}

export const estado = () => registro.estado;
export const rostos = () => porId;
export const todasAsFotos = () => [...fotoDe.values()];

export const fotoPorSha = (sha) => fotoDe.get(sha) ?? null;
export const temLeituras = () => leituras.size > 0;
export const acharPessoa = (id) => registro.estado.pessoas.find((pessoa) => pessoa.id === id) ?? null;

function lerVetorNaHora(rosto, texto) {
  Object.defineProperty(rosto, 'vetor', {
    configurable: true,
    enumerable: true,
    get() {
      const vetor = texto ? textoParaVetor(texto) : null;
      Object.defineProperty(rosto, 'vetor', { value: vetor, writable: true, configurable: true, enumerable: true });
      return vetor;
    },
  });
  return rosto;
}

function incluirRostos({ sha, tamanho, rostos: lidos }) {
  const foto = fotoDe.get(sha);
  if (!foto || !lidos.length) return;
  const [largura, altura] = tamanho;
  const daFoto = { sha, id: foto.id, dia: foto.dia, miniatura: foto.miniatura, largura, altura };
  for (const { id, caixa, certeza, forca, graus, vetor } of lidos) {
    const [x, y, l, a] = caixa;
    const pequeno = Math.min(l * largura, a * altura) < MENOR_ROSTO;
    porId.set(id, lerVetorNaHora({ id, caixa, certeza, forca, graus, pequeno, vetorEmTexto: vetor, x: x * largura, y: y * altura, largura: l * largura, altura: a * altura, foto: daFoto }, vetor));
  }
}

const CERTEZA_DO_MARCADO = 0.6;

function incluirMarcado(id, { foto: sha, tamanho, caixa, vetor }) {
  const foto = fotoDe.get(sha);
  if (!foto) return;
  const [largura, altura] = tamanho;
  const [x, y, l, a] = caixa;
  porId.set(id, {
    id,
    caixa,
    certeza: CERTEZA_DO_MARCADO,
    marcado: true,
    vetor: vetor ? textoParaVetor(vetor) : null,
    receberVetor(texto) {
      this.vetor = textoParaVetor(texto);
    },
    x: x * largura,
    y: y * altura,
    largura: l * largura,
    altura: a * altura,
    foto: { sha, id: foto.id, dia: foto.dia, miniatura: foto.miniatura, largura, altura },
  });
}

function acertarMarcados() {
  const marcados = registro.estado.marcados ?? {};
  for (const [id, rosto] of porId) if (rosto.marcado && !marcados[id]) porId.delete(id);
  for (const [id, marca] of Object.entries(marcados)) if (!porId.has(id)) incluirMarcado(id, marca);
}

function refazerRostos() {
  porId = new Map();
  for (const leitura of leituras.values()) incluirRostos(leitura);
  acertarMarcados();
}

function aplicar(mudanca) {
  if (mudanca.tipo === 'marcar') incluirMarcado(mudanca.rosto, { ...mudanca, vetor: null });
  logica.aplicar(registro.estado, mudanca, porId);
}

function mapaDas(lista) {
  const mapa = new Map();
  for (const foto of lista) mapa.set(foto.sha, foto);
  return mapa;
}

export function atualizarFotos(lista) {
  if (lista === fotos) return false;
  fotos = lista;
  respostas.retomar();
  papeis.retomar();
  reler.retomar();
  fotoDe = mapaDas(lista ?? []);
  refazerRostos();
  if (lista) retomar().catch((erro) => console.error(erro));
  return true;
}

async function retomar() {
  await lerRegistro();
  if (registro.sujo && relogio === null && !gravando) agendar();
}

function guardar() {
  porFoto = null;
  return guardados.guardarEstado(CHAVE, registro);
}

function lerRegistro() {
  leituraDoRegistro ??= (async () => {
    const minha = vez;
    const guardado = await guardados.lerEstado(CHAVE);
    if (minha !== vez || !guardado) return;
    registro = { ...registroVazio(), ...guardado };
    porFoto = null;
  })().catch((erro) => {
    leituraDoRegistro = null;
    throw erro;
  });
  return leituraDoRegistro;
}

function indexarPorFoto() {
  const indice = new Map();
  for (const pessoa of registro.estado.pessoas) {
    for (const id of Object.keys(pessoa.rostos)) {
      const foto = fotoDoRosto(id);
      if (!indice.has(foto)) indice.set(foto, new Set());
      indice.get(foto).add(pessoa);
    }
  }
  return indice;
}

export async function pessoasDaFoto(sha) {
  await lerRegistro();
  porFoto ??= indexarPorFoto();
  const peso = (pessoa) => (pessoa.nome ? 0 : (pessoa.numero ?? Infinity));
  return [...(porFoto.get(sha.slice(0, 12)) ?? [])].sort((a, b) => (peso(a) === peso(b) ? logica.nomeDe(a).localeCompare(logica.nomeDe(b), 'pt-BR') : peso(a) - peso(b)));
}

export function preparar() {
  preparo ??= (async () => {
    const minha = vez;
    const [lidas] = await Promise.all([guardados.lerLeituras(), lerRegistro()]);
    if (minha !== vez) return;
    for (const leitura of lidas) if (!leituras.has(leitura.sha)) leituras.set(leitura.sha, leitura);
    refazerRostos();
    logica.numerar(registro.estado);
  })().catch((erro) => {
    preparo = null;
    throw erro;
  });
  return preparo;
}

function juntarRostosNovos(intocaveis) {
  if ([...leituras.values()].some(({ sha, faltaVetor }) => faltaVetor && fotoDe.has(sha))) {
    logica.numerar(registro.estado);
    return false;
  }
  return logica.incluirNovos(registro.estado, porId, intocaveis);
}

function umaPorVez(tarefa) {
  const pronta = emFila.then(tarefa);
  emFila = pronta.catch(() => {});
  return pronta;
}

const estaAtrasada = (arvore) => superada && Date.now() < superada.ate && (arvore.find(({ caminho }) => caminho === superada.caminho)?.sha ?? null) === superada.sha;

function assinarMarcados(assinaturas) {
  const marcados = registro.estado.marcados ?? {};
  const novas = Object.entries(assinaturas).filter(([id]) => marcados[id] && !marcados[id].vetor);
  for (const [id, vetor] of novas) aplicar({ tipo: 'vetor', rosto: id, vetor });
  return novas.length > 0;
}

async function temAnaliseParaSubir(arvore) {
  if (!deps.temToken() || registro.sujo || estaAtrasada(arvore)) return false;
  const noRepositorio = new Map(arvore.map(({ caminho, sha }) => [caminho, sha]));
  const prontas = montarAnalise({ leituras, estado: registro.estado, fotos: [...mapaDas(deps.fotosDa(arvore)).values()] });
  for (const { caminho, texto } of prontas) if (noRepositorio.get(caminho) !== (await shaDoGit(texto))) return true;
  return false;
}

export const subirAnalise = () =>
  umaPorVez(async () => {
    const minha = vez;
    const falta = await temAnaliseParaSubir(await deps.lerArvore());
    if (!falta || minha !== vez) return;
    registro.sujo = true;
    await guardar();
    agendar();
  });

async function puxar(arvore, minha = vez, aoAndar) {
  if (estaAtrasada(arvore)) return false;
  const lido = await lerArquivos(arvore, deps.lerTexto, { conhecidas: leituras, anosLidos: registro.anosLidos, assinaturasLidas: registro.assinaturasLidas, pessoasLidas: registro.pessoasLidas, aplicadasLidas: registro.aplicadasLidas, baixados, aoAndar });
  if (minha !== vez) return false;
  baixados = new Map();
  if (lido.leituras.length > 0) {
    if (lido.novosIds.size > 0) {
      const trocados = [...lido.novosIds.keys(), ...lido.novosIds.values()];
      registro = { ...trocarIds(registro, lido.novosIds), respostasAplicadas: registro.respostasAplicadas };
      anteriores = [];
      await guardados.tirar(lido.leituras.map(({ sha }) => ({ sha, rostos: trocados.filter((id) => fotoDoRosto(id) === sha.slice(0, 12)).map((id) => ({ id })) })));
      aoTrocarRostos(trocados);
    }
    await guardados.guardarLeituras(lido.leituras);
    for (const leitura of lido.leituras) leituras.set(leitura.sha, leitura);
    refazerRostos();
  }
  registro.anosLidos = lido.anos;
  registro.assinaturasLidas = lido.assinaturas.lidas;
  if (lido.aplicadas) {
    registro.respostasAplicadas = juntarAplicadas(registro.respostasAplicadas, lido.aplicadas);
    registro.aplicadasLidas = lido.marcaDasAplicadas;
    registro.aplicadasConferidas = true;
  }
  if (lido.estado) {
    const marcados = registro.estado.marcados ?? {};
    for (const [id, marca] of Object.entries(lido.estado.marcados)) marca.vetor ??= marcados[id]?.vetor ?? null;
    registro.estado = lido.estado;
    registro.pessoasLidas = lido.pessoas;
    anteriores = [];
    acertarMarcados();
    for (const mudanca of registro.pendentes) aplicar(mudanca);
  }
  const assinouMarcados = assinarMarcados(lido.assinaturas.marcados);
  if (!lido.estado && lido.leituras.length === 0 && !assinouMarcados) {
    if (lido.aplicadas) await guardar();
    return false;
  }
  juntarRostosNovos();
  await guardar();
  return true;
}

export const sincronizar = (aoAndar) => umaPorVez(() => sincronizarAgora(aoAndar));

function tirarPapeisOrfaos(arvore) {
  const existem = new Set(arvore.filter(({ caminho }) => caminho.startsWith('fotos/')).map(({ sha }) => sha.slice(0, 12)));
  if (existem.size === 0) return false;
  const orfaos = [...papeis.todos()].filter(([, { foto }]) => !existem.has(foto)).map(([rosto]) => rosto);
  papeis.tirar(orfaos);
  return orfaos.length > 0;
}

function tirarRelidasOrfas(arvore) {
  const existem = new Set(arvore.filter(({ caminho }) => caminho.startsWith('fotos/')).map(({ sha }) => sha));
  if (existem.size > 0) reler.tirar(reler.todas().filter((sha) => !existem.has(sha) && !fotoDe.has(sha)));
}

async function sincronizarAgora(aoAndar) {
  const minha = vez;
  const arvore = await deps.lerArvore();
  const emDia = !estaAtrasada(arvore);
  const mudou = await puxar(arvore, minha, aoAndar);
  await respostas.puxar(arvore);
  const trocouPapel = await papeis.puxar(arvore).catch((erro) => {
    console.error(erro);
    return false;
  });
  const trocouFila = await reler.puxar(arvore).catch((erro) => {
    console.error(erro);
    return false;
  });
  if (minha !== vez) return false;
  const tirouPapel = tirarPapeisOrfaos(arvore);
  tirarRelidasOrfas(arvore);
  if (emDia) await comecarAplicadas();
  const aplicadas = await aplicarRespostas({ doRepositorio: emDia });
  if (await temAnaliseParaSubir(arvore)) {
    if (minha !== vez) return false;
    registro.sujo = true;
    await guardar();
  }
  if (registro.sujo) agendar();
  return mudou || aplicadas > 0 || trocouPapel || trocouFila || tirouPapel;
}

const falhouEmOutro = (sha) => !leituras.has(sha) && reler.falhou(sha);

export function semLeitura() {
  return [...fotoDe.values()].filter(({ sha }) => {
    const leitura = leituras.get(sha);
    if (falhouEmOutro(sha)) return false;
    return !leitura || (!leitura.falhou && (passeDe(leitura) < PASSE || leitura.faltaVetor));
  });
}

export function fotosSemNome() {
  const shas = new Set();
  for (const pessoa of registro.estado.pessoas) {
    if (pessoa.nome) continue;
    for (const id of Object.keys(pessoa.rostos)) {
      const rosto = porId.get(id);
      if (rosto) shas.add(rosto.foto.sha);
    }
  }
  return [...fotoDe.values()].filter(({ sha }) => shas.has(sha));
}

export const soFaltaAssinatura = () => semLeitura().every(({ sha }) => leituras.has(sha) && passeDe(leituras.get(sha)) >= PASSE);

export const semNenhumaLeitura = () => [...fotoDe.values()].filter(({ sha }) => !leituras.has(sha) && !reler.falhou(sha));

export const queFalharam = () => [...fotoDe.values()].filter(({ sha }) => leituras.get(sha)?.falhou || falhouEmOutro(sha));

export async function esquecerFalhas() {
  const falhas = queFalharam().map((foto) => leituras.get(foto.sha)).filter(Boolean);
  for (const { sha } of falhas) leituras.delete(sha);
  await guardados.tirar(falhas);
}

function rostosDecididos(sha) {
  const inicio = sha.slice(0, 12);
  const decididos = new Set(registro.estado.ocultos.filter((id) => fotoDoRosto(id) === inicio));
  for (const pessoa of registro.estado.pessoas) {
    for (const [id, situacao] of Object.entries(pessoa.rostos)) if (fotoDoRosto(id) === inicio && (pessoa.nome || situacao === 'confirmado')) decididos.add(id);
  }
  return decididos;
}

const recorteDoAchado = ({ amostra, graus = 0 }) => ({ recorte: amostra, graus });

function conferirRosto(rosto, achado, decidido, completa) {
  if (!achado) return completa && !decidido && !Number.isFinite(rosto.forca) ? { ...rosto, forca: 0 } : rosto;
  const medidas = arredondarMedidas(achado);
  if (!rosto.vetor) return { ...rosto, vetor: medidas.vetor, forca: medidas.forca };
  if (decidido || !logica.maisForte(medidas, rosto)) return rosto;
  return { ...rosto, ...medidas };
}

function comPosicao(rosto, achado) {
  return achado?.graus && achado.graus !== rosto.graus ? { ...rosto, graus: achado.graus } : rosto;
}

function unirLeitura(sha, resultado, completa) {
  const antiga = leituras.get(sha);
  const jaLidos = antiga && !antiga.falhou ? antiga.rostos : [];
  if (!resultado) return { leitura: jaLidos.length > 0 ? { ...antiga, passe: PASSE, faltaVetor: false } : { sha, falhou: true, tamanho: null, rostos: [] }, recortes: [], girados: [] };
  const novos = resultado.rostos.filter(({ caixa }) => !mesmoNaFoto(jaLidos, caixa));
  const montada = montarLeitura(sha, { ...resultado, rostos: novos }, jaLidos.length);
  const recortes = montada.rostos.map(({ id }, ordem) => [id, recorteDoAchado(novos[ordem])]);
  const decididos = rostosDecididos(sha);
  const girados = [];
  const conferidos = jaLidos.map((rosto) => {
    const achado = mesmoNaFoto(resultado.rostos, rosto.caixa);
    const conferido = comPosicao(conferirRosto(rosto, achado, decididos.has(rosto.id), completa), achado);
    if (!achado || conferido === rosto) return conferido;
    if (!rosto.vetor || achado.graus) recortes.push([rosto.id, recorteDoAchado(achado)]);
    if (achado.graus) girados.push(rosto.id);
    return conferido;
  });
  return { leitura: { ...montada, rostos: [...conferidos, ...montada.rostos] }, recortes, girados };
}

export async function incluirLeitura(foto, resultado, completa) {
  const minha = vez;
  const { leitura, recortes, girados } = unirLeitura(foto.sha, resultado, completa);
  await guardados.guardarLeituras([leitura], recortes);
  const naoLeu = Boolean(leitura.falhou);
  if (minha !== vez) return naoLeu;
  leituras.set(foto.sha, leitura);
  if (girados.length > 0) aoTrocarRostos(girados);
  if (fotoDe.has(foto.sha)) incluirRostos(leitura);
  return naoLeu;
}

export async function agruparNovos(intocaveis) {
  refazerRostos();
  const mudou = juntarRostosNovos(intocaveis);
  await guardar();
  return mudou;
}

export async function mudar(...mudancas) {
  const copia = { estado: JSON.stringify(registro.estado), quantas: registro.pendentes.length };
  for (const mudanca of mudancas) aplicar(mudanca);
  registro.pendentes.push(...mudancas);
  registro.sujo = true;
  anteriores = [...anteriores, copia].slice(-VOLTAS_GUARDADAS);
  await guardar();
  agendar();
}

export async function completar(mudanca) {
  if (!registro.estado.marcados?.[mudanca.rosto]) return;
  aplicar(mudanca);
  registro.pendentes.push(mudanca);
  registro.sujo = true;
  await guardar();
  agendar();
}

export const rostosDaFoto = (sha) => [...porId.values()].filter((rosto) => rosto.foto.sha === sha);
export const guardarRecorte = guardados.guardarRecorte;

const rostoParaGuardar = ({ capa, rostos: doGrupo }) => {
  const daMaquina = (id) => id && !id.includes('-m');
  return daMaquina(capa?.rosto) ? capa.rosto : (Object.keys(doGrupo).find(daMaquina) ?? capa?.rosto ?? Object.keys(doGrupo)[0]);
};

const papeisDa = (pessoa) => [...papeis.todos()].filter(([rosto]) => pessoa.rostos[rosto]);

export function papelDe(pessoa) {
  const emOrdem = papeisDa(pessoa).sort(([, a], [, b]) => (a.em < b.em ? 1 : -1));
  for (const [, { foto: inicio, posicao, giro = 0 }] of emOrdem) {
    const foto = [...fotoDe.values()].find(({ sha }) => sha.startsWith(inicio));
    if (foto) return { foto, giro, posicao: Math.min(100, Math.max(0, Number(posicao) || 0)) };
  }
  return null;
}

export function rostoPrincipal(pessoa) {
  return porId.get(pessoa.capa?.rosto) ?? porId.get(logica.melhorCapa(logica.rostosDe(pessoa, porId))) ?? null;
}

function rostoNaFoto(pessoa, inicio) {
  const daFoto = Object.keys(pessoa.rostos).filter((id) => fotoDoRosto(id) === inicio);
  return daFoto.find((id) => !id.includes('-m')) ?? daFoto[0];
}

export const rostoDaPessoaNaFoto = (pessoa, { sha }) => porId.get(rostoNaFoto(pessoa, sha.slice(0, 12))) ?? null;

export function definirPapel(pessoa, papel) {
  const antigos = papeisDa(pessoa).map(([rosto]) => rosto);
  const naFoto = papel && rostoNaFoto(pessoa, papel.foto.sha.slice(0, 12));
  const dono = papel && (naFoto ?? rostoParaGuardar(pessoa));
  papeis.tirar(antigos.filter((rosto) => rosto !== dono));
  if (papel) papeis.anotar(dono, { foto: papel.foto.sha.slice(0, 12), posicao: papel.posicao, giro: papel.giro });
}

const donoDoRosto = (id) => registro.estado.pessoas.find((pessoa) => pessoa.rostos[id]) ?? null;

export const anotarResposta = (a, b, resposta) => respostas.anotar(rostoParaGuardar(a), rostoParaGuardar(b), resposta);

export async function responder(a, b, resposta, junto = []) {
  const { chave, em } = anotarResposta(a, b, resposta);
  registro.respostasAplicadas[chave] = em;
  await mudar({ tipo: TIPO_DA_RESPOSTA[resposta], a: a.id, b: b.id, rosto_a: a.capa?.rosto, rosto_b: b.capa?.rosto }, ...junto);
  if (anteriores.length > 0) anteriores.at(-1).respostas = [chave];
}

async function comecarAplicadas() {
  if (registro.aplicadasConferidas) return;
  const jaContam = [...respostas.todas()].filter(([chave]) => !respostas.temPendente(chave));
  registro.respostasAplicadas = juntarAplicadas(registro.respostasAplicadas, Object.fromEntries(jaContam.map(([chave, { em }]) => [chave, em])));
  registro.aplicadasConferidas = true;
  if (jaContam.length > 0) registro.sujo = true;
  await guardar();
}

export async function aplicarRespostas({ doRepositorio = false } = {}) {
  const novas = [];
  for (const [chave, { resposta, em }] of respostas.todas()) {
    if (registro.respostasAplicadas[chave] >= em || !TIPO_DA_RESPOSTA[resposta]) continue;
    if (!doRepositorio && !respostas.temPendente(chave)) continue;
    const [rostoA, rostoB] = chave.split(' ');
    const [a, b] = [donoDoRosto(rostoA), donoDoRosto(rostoB)];
    if (!a || !b) continue;
    const [fica, sai] = (b.nome && !a.nome) || (Boolean(a.nome) === Boolean(b.nome) && Object.keys(b.rostos).length > Object.keys(a.rostos).length) ? [b, a] : [a, b];
    registro.respostasAplicadas[chave] = em;
    novas.push([chave, { tipo: TIPO_DA_RESPOSTA[resposta], a: fica.id, b: sai.id, rosto_a: fica === a ? rostoA : rostoB, rosto_b: fica === a ? rostoB : rostoA }]);
  }
  if (novas.length === 0) return 0;
  await mudar(...novas.map(([, mudanca]) => mudanca));
  if (anteriores.length > 0) anteriores.at(-1).respostas = novas.map(([chave]) => chave);
  return novas.length;
}

export function guardarFila(perguntas) {
  return guardados.guardarEstado(CHAVE_DA_FILA, perguntas.slice(0, TAMANHO_DA_FILA));
}

export async function filaDaFolha(arvore) {
  const [fila] = await Promise.all([guardados.lerEstado(CHAVE_DA_FILA), lerRegistro()]);
  if (!fila?.length) return [];
  await respostas.puxar(arvore).catch((erro) => console.error(erro));
  const respondidos = [...respostas.todas().keys()].map((chave) => chave.split(' '));
  const semResposta = new Set(registro.estado.sem_resposta ?? []);
  return fila.flatMap((pergunta) => {
    const [a, b] = [acharPessoa(pergunta.a), acharPessoa(pergunta.b)];
    if (!a?.capa?.rosto || !b?.capa?.rosto || Boolean(a.nome) === Boolean(b.nome)) return [];
    if (a.diferente_de.includes(b.id) || b.diferente_de.includes(a.id) || semResposta.has(logica.chaveDoPar(a.id, b.id))) return [];
    if (respondidos.some(([x, y]) => (a.rostos[x] && b.rostos[y]) || (a.rostos[y] && b.rostos[x]))) return [];
    return [{ a: { pessoa: a, resumo: pergunta.resumo_a }, b: { pessoa: b, resumo: pergunta.resumo_b }, idades: pergunta.idades }];
  });
}

export function lembrarPergunta(pergunta, placar) {
  if (anteriores.length > 0) Object.assign(anteriores.at(-1), { pergunta, placar });
}

export const ultimaMudanca = () => anteriores.at(-1) ?? null;

export const perguntaAnterior = () => ultimaMudanca()?.pergunta ?? null;

export async function desfazer() {
  const anterior = anteriores.pop();
  if (!anterior) return;
  if (anterior.respostas) respostas.tirar(anterior.respostas);
  registro.estado = JSON.parse(anterior.estado);
  registro.pendentes.length = Math.min(registro.pendentes.length, anterior.quantas);
  acertarMarcados();
  juntarRostosNovos();
  registro.sujo = true;
  await guardar();
  agendar();
}

export async function tirarFotos(shas) {
  reler.tirar(shas);
  const apagadas = new Set(shas.map((sha) => sha.slice(0, 12)));
  papeis.tirar([...papeis.todos()].filter(([, { foto }]) => apagadas.has(foto)).map(([rosto]) => rosto));
  await preparar();
  for (const [rosto, papel] of papeis.todos()) {
    if (!apagadas.has(fotoDoRosto(rosto))) continue;
    const pessoa = donoDoRosto(rosto);
    const outro = pessoa && (rostoNaFoto(pessoa, papel.foto) ?? Object.keys(pessoa.rostos).find((id) => !apagadas.has(fotoDoRosto(id))));
    papeis.tirar([rosto]);
    if (outro && !papeis.todos().has(outro)) papeis.anotar(outro, papel);
  }
  const saem = shas.map((sha) => leituras.get(sha)).filter(Boolean);
  const marcados = Object.entries(registro.estado.marcados ?? {}).filter(([, marca]) => shas.includes(marca.foto));
  if (saem.length + marcados.length === 0) return;
  for (const [id] of marcados) porId.delete(id);
  for (const { sha, rostos: lidos } of saem) {
    leituras.delete(sha);
    for (const { id } of lidos) porId.delete(id);
  }
  const fora = new Set(shas.map((sha) => sha.slice(0, 12)));
  logica.tirarRostos(registro.estado, (id) => fora.has(fotoDoRosto(id)), porId);
  anteriores = [];
  registro.sujo = true;
  await guardados.tirar([...saem, ...marcados.map(([id, { foto }]) => ({ sha: foto, rostos: [{ id }] }))]);
  await guardar();
  agendar();
}

export function posicaoDoRosto(id) {
  const rosto = porId.get(id);
  return rosto ? rosto.graus || giroDe(rosto.foto) : null;
}

export async function recorteDe(id) {
  const graus = posicaoDoRosto(id);
  const lido = await guardados.lerRecorte(id);
  const guardado = lido instanceof Blob ? { recorte: lido, graus: 0 } : lido;
  if (guardado && (graus === null || guardado.graus === graus)) return guardado.recorte;
  const rosto = porId.get(id);
  if (!rosto) throw new Error('rosto ausente');
  const recorte = await deps.recortar(rosto, graus);
  guardados.guardarRecorte(id, { recorte, graus }).catch((erro) => console.error(erro));
  return recorte;
}

function agendar(espera = ESPERA_PARA_GRAVAR) {
  clearTimeout(relogio);
  relogio = setTimeout(() => {
    relogio = null;
    gravar().catch((erro) => console.error(erro));
  }, espera);
}

async function gravarAgora() {
  const minha = vez;
  await preparar();
  await reler.salvar();
  const arvore = await deps.lerArvore();
  await puxar(arvore, minha);
  const doRepositorio = [...mapaDas(deps.fotosDa(arvore)).values()];
  const existem = new Set(doRepositorio.map(({ sha }) => sha.slice(0, 12)));
  const enviadas = registro.pendentes.length;
  const copia = structuredClone(registro.estado);
  logica.tirarRostos(copia, (id) => !existem.has(fotoDoRosto(id)), porId);
  registro.sujo = false;
  const shas = new Map(arvore.map((arquivo) => [arquivo.caminho, arquivo.sha]));
  const arquivos = montarArquivos({ leituras, estado: copia, fotos: doRepositorio });
  if (registro.aplicadasConferidas) arquivos.push(montarAplicadas(registro.respostasAplicadas));
  const prontos = await Promise.all(arquivos.map(async (arquivo) => ({ ...arquivo, sha: await shaDoGit(arquivo.texto) })));
  const atuais = new Set(prontos.map((arquivo) => arquivo.caminho));
  const mudaram = prontos.filter((arquivo) => shas.get(arquivo.caminho) !== arquivo.sha);
  const somem = [...shas.keys()].filter((caminho) => (ARQUIVO_DO_ANO.test(caminho) || ASSINATURAS_DO_ANO.test(caminho)) && !atuais.has(caminho));
  if (minha !== vez) return;
  if (mudaram.length + somem.length > 0) {
    await deps.gravar([...mudaram.map(({ caminho, texto }) => ({ caminho, texto })), ...somem.map((caminho) => ({ caminho, apagar: true }))], 'pessoas: atualizar');
  }
  if (minha !== vez) return;
  const marco = mudaram.find(({ caminho }) => caminho === ARQUIVO_DAS_PESSOAS) ?? mudaram[0];
  if (marco) superada = { caminho: marco.caminho, sha: shas.get(marco.caminho) ?? null, ate: Date.now() + TEMPO_DA_SUPERADA };
  for (const { caminho, sha } of prontos) {
    const [, daLeitura] = ARQUIVO_DO_ANO.exec(caminho) ?? [];
    const [, daAssinatura] = ASSINATURAS_DO_ANO.exec(caminho) ?? [];
    if (daLeitura) registro.anosLidos[daLeitura] = sha;
    if (daAssinatura) registro.assinaturasLidas[daAssinatura] = sha;
    if (caminho === ARQUIVO_DAS_APLICADAS) registro.aplicadasLidas = sha;
  }
  registro.pessoasLidas = prontos.find((arquivo) => arquivo.caminho === ARQUIVO_DAS_PESSOAS).sha;
  registro.pendentes.splice(0, enviadas);
  for (const anterior of anteriores) anterior.quantas = Math.max(0, anterior.quantas - enviadas);
  await guardar();
}

async function gravar() {
  if (gravando || !registro.sujo || !deps.temToken()) return;
  const minha = vez;
  gravando = umaPorVez(() => (minha === vez ? gravarAgora() : null));
  try {
    await gravando;
  } catch (erro) {
    console.error(erro);
    if (minha !== vez) return;
    registro.sujo = true;
    if (!deps.tokenVenceu(erro)) agendar(ESPERA_DEPOIS_DO_ERRO);
    return;
  } finally {
    gravando = null;
  }
  if (registro.sujo) agendar();
}

export async function guardarTudo() {
  await lerRegistro();
  clearTimeout(relogio);
  relogio = null;
  if (gravando) await gravando.catch(() => {});
  await gravar();
  return !registro.sujo;
}

export async function limpar() {
  vez++;
  clearTimeout(relogio);
  relogio = null;
  fotos = null;
  fotoDe = new Map();
  leituras = new Map();
  porId = new Map();
  registro = registroVazio();
  anteriores = [];
  superada = null;
  baixados = new Map();
  preparo = null;
  leituraDoRegistro = null;
  porFoto = null;
  respostas.limpar();
  papeis.limpar();
  reler.limpar();
  await guardados.limpar();
}
