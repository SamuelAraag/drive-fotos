import * as acervo from './acervo-de-pessoas.js';
import { aosPoucos } from './aos-poucos.js';
import * as analise from './analise-de-rostos.js';
import { arrumarFilhos } from './janela-da-grade.js';
import * as rostinhos from './janela-de-rostinhos.js';
import * as logica from './pessoas.js';
import * as marcador from './marcar-rosto.js';
import * as papel from './papel-de-parede.js';
import * as roda from './roda-de-rostos.js';
import { vetorParaTexto } from './pessoas-arquivos.js';
import { giroDe, marcarGiro, porConferir } from './giros.js';
import * as posicao from './posicao-das-fotos.js';
import { marcarEspera, marcarFalha, mostrarQuandoAbrir } from './imagem.js';
import { entrarNoPar, esperarNoPar, ligarDeslize, sairDoPar, vestirPar } from './deslize-de-duvida.js';
import { ligarBarraDeAnos } from './barra-de-anos.js';
import { animarOQueAparece, avisarSalto } from './volta-ao-inicio.js';

const $ = (id) => document.getElementById(id);
const ROTA = '#pessoas';
const ROTA_DAS_DUVIDAS = `${ROTA}/duvidas`;
const TEMPO_DO_RECADO = 8000;
const PESSOAS_POR_VEZ = 36;
const DISTANCIA_DO_FIM = 800;
const ITENS_NA_ESCOLHA = 200;
const NOMES_NO_RESUMO = 3;
const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const PARTES = ['pessoas-lista', 'pessoas-duvidas', 'pessoas-uma'];
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

const { nomeDe } = logica;
const rostosDe = (pessoa) => logica.rostosDe(pessoa, acervo.rostos());
const fotosDe = (pessoa) => logica.perfilDe(pessoa, acervo.rostos()).fotos.size;
const contar = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
const idDaRota = () => location.hash.slice(ROTA.length + 1);
const pessoaAberta = () => (naRota() ? acervo.acharPessoa(idDaRota()) : null);

let deps = null;
let pronta = false;
let falhou = false;
let subidaEm = 0;
let semBase = true;
let buscaFalhou = false;
let visita = 0;
const TEMPO_ENTRE_CONFERENCIAS = 10000;
const TEMPO_ENTRE_SUBIDAS = 600000;
let conferidaEm = 0;
const ESPERA_DO_ATUALIZANDO = 400;
let desenhoAdiado = null;
let perguntas = null;
let vezDasDuvidas = 0;
let falhasTentadas = 0;
let perguntaAberta = null;
let perguntaMantida = null;
let respondendo = false;
let avisoDaDuvida = '';
let tiradasNaFolha = 0;
let respondidas = [];
let encerradas = false;
let mudancaDoRecado = null;
let rostosDoFim = '';
let nomeando = null;
let salvando = false;
let rolagemDaLista = 0;
let barraDeAnos = null;
const ESPERA_DA_TROCA = 100;
let abertaPelaLista = null;
let marcadaSozinha = null;
let parteAtual = null;
let relogio = null;
let aoDesfazer = null;
let aoManter = null;
let relogioDaAnalise = null;
let fechandoRecado = null;
let aoEscolher = null;
let aoConferirDiferentes = null;
const ROSTOS_NO_AVISO = 6;
let avulsas = [];
let fechandoAvulsas = false;
const emLotes = new Map();
let ultimaFase = 'parada';
const enderecos = new Map();
const MAIOR_ESPERA_DO_ROSTO = 4000;
const ESPERA_PARA_AVISAR = 350;
const DICA = 'Deslize a carta ou toque na resposta.';
const TEXTOS_DA_RESPOSTA = { mesma: 'mesma pessoa', diferentes: 'pessoas diferentes', pular: 'não sei' };
const PLACAR = { mesma: 'Mesma pessoa', diferentes: 'Diferentes', pular: 'Não sei' };
const ROSTOS_NO_FIM = 4;
const ROSTOS_NA_CARTA = 4;
const ROSTOS_PARA_CORRIGIR = 8;
const ESPERA_DO_VOLTAR = 300;
const ESPERA_DA_REDE = 30000;
const LAPIS = '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />';
const TECLAS_DA_DUVIDA = { ArrowRight: 'mesma', ArrowLeft: 'diferentes', ArrowUp: 'pular' };

export const naLista = () => location.hash === ROTA;
export const naRota = () => location.hash === ROTA || location.hash.startsWith(`${ROTA}/`);

function protegido(tarefa) {
  return async (...dados) => {
    try {
      await tarefa(...dados);
    } catch (erro) {
      console.error(erro);
      avisar('Não deu para concluir. Tente de novo.', { desfazer: false });
    }
  };
}

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function animar(elemento, quadros, duracao, curva = CURVA) {
  return semMovimento.matches ? Promise.resolve() : elemento.animate(quadros, { duration: duracao, easing: curva }).finished.catch(() => {});
}

const vigia = new IntersectionObserver(
  (entradas) => {
    for (const { isIntersecting: visivel, target: imagem } of entradas) {
      if (!visivel) continue;
      vigia.unobserve(imagem);
      if (imagem.dataset.rosto) carregarRosto(imagem);
      else carregarFoto(imagem);
    }
  },
  { rootMargin: '300px' },
);

function guardarEndereco(chave, rosto, recorte) {
  const espera = recorte.then((arquivo) => URL.createObjectURL(arquivo));
  espera.graus = acervo.posicaoDoRosto(rosto);
  enderecos.set(chave, espera);
  return espera;
}

function virou(chave, rosto) {
  const espera = enderecos.get(chave);
  return Boolean(espera) && espera.graus !== acervo.posicaoDoRosto(rosto);
}

export function acertarRostos() {
  for (const imagem of document.querySelectorAll('[data-rosto]')) {
    if (!virou(imagem.dataset.rosto, imagem.dataset.rosto)) continue;
    esquecerRecortes([imagem.dataset.rosto]);
    trocarRosto(imagem.dataset.rosto).catch((erro) => console.error(erro));
  }
  const pessoa = carregada() && naRota() ? pessoaAberta() : null;
  if (pessoa && parteAtual) papel.desenhar(pessoa);
}

async function trocarRosto(rosto) {
  const endereco = await enderecoDoRosto(rosto);
  for (const imagem of document.querySelectorAll(`[data-rosto="${rosto}"]`)) {
    if (!imagem.src) continue;
    imagem.src = endereco;
    animar(imagem, [{ opacity: 0 }, { opacity: 1 }], 200, 'ease');
  }
}

async function enderecoDoRosto(rosto) {
  if (virou(rosto, rosto)) esquecerRecortes([rosto]);
  if (!enderecos.has(rosto)) guardarEndereco(rosto, rosto, acervo.recorteDe(rosto));
  const espera = enderecos.get(rosto);
  espera.endereco = await espera;
  return espera.endereco;
}

async function adiantarRosto(rosto) {
  try {
    const imagem = new Image();
    imagem.src = await enderecoDoRosto(rosto);
    await imagem.decode();
  } catch (erro) {
    console.error(erro);
    enderecos.delete(rosto);
  }
}

function naoCarregou(imagem, erro) {
  if (erro?.name === 'AbortError') {
    delete imagem.dataset.chegando;
    if (imagem.isConnected) vigia.observe(imagem);
    return;
  }
  console.error(erro);
  marcarFalha(imagem);
}

async function carregarRosto(imagem) {
  const { rosto } = imagem.dataset;
  marcarEspera(imagem);
  try {
    await mostrarQuandoAbrir(imagem, await enderecoDoRosto(rosto));
    animar(imagem, [{ opacity: 0 }, { opacity: 1 }], 200, 'ease');
  } catch (erro) {
    enderecos.delete(rosto);
    naoCarregou(imagem, erro);
  }
}

function esquecerRecortes(ids) {
  for (const id of ids) {
    enderecos.get(id)?.then(URL.revokeObjectURL, () => {});
    enderecos.delete(id);
    enderecos.get(`grande:${id}`)?.then(URL.revokeObjectURL, () => {});
    enderecos.delete(`grande:${id}`);
  }
}

function imagemDo(rosto, alt = '') {
  const imagem = criar('img', 'miniatura');
  Object.assign(imagem, { alt, width: 192, height: 192 });
  if (!rosto) {
    marcarFalha(imagem);
    return imagem;
  }
  imagem.dataset.rosto = rosto;
  const pronto = virou(rosto, rosto) ? null : enderecos.get(rosto)?.endereco;
  if (pronto) imagem.src = pronto;
  else vigia.observe(imagem);
  return imagem;
}

const fotoDaImagem = new WeakMap();
const fotosMostradas = new Set();

const daLista = new WeakSet();
const montadasNaLista = new Map();

function enderecoDaFoto({ sha, miniatura }, baixar = deps.enderecoDaMiniatura) {
  if (miniatura) return baixar(miniatura);
  const chave = `foto:${sha}`;
  if (!enderecos.has(chave)) enderecos.set(chave, deps.original({ sha }).then((arquivo) => URL.createObjectURL(arquivo)));
  return enderecos.get(chave);
}

function soltarEndereco({ sha, miniatura }) {
  if (miniatura) {
    deps.miniaturaDaLista.soltar(miniatura);
    return;
  }
  const chave = `foto:${sha}`;
  enderecos.get(chave)?.then(URL.revokeObjectURL, () => {});
  enderecos.delete(chave);
}

function imagemNaLista(foto) {
  montadasNaLista.set(foto.sha, (montadasNaLista.get(foto.sha) ?? 0) + 1);
  return imagemDaFoto(foto, { solta: true });
}

function aproveitarNaLista(item, { rosto }) {
  const imagem = item.querySelector('img');
  marcarGiro(imagem, giroDe(rosto.foto));
  return imagem.dataset.falhou === undefined;
}

function soltarDaLista(imagem) {
  const foto = fotoDaImagem.get(imagem);
  vigia.unobserve(imagem);
  const outras = montadasNaLista.get(foto.sha) - 1;
  if (outras > 0) {
    montadasNaLista.set(foto.sha, outras);
    return;
  }
  montadasNaLista.delete(foto.sha);
  if (imagem.hasAttribute('src')) soltarEndereco(foto);
  else if (foto.miniatura && imagem.dataset.chegando !== undefined) deps.miniaturaDaLista.cancelar(foto.miniatura);
}

async function carregarFoto(imagem) {
  const foto = fotoDaImagem.get(imagem);
  const solta = daLista.has(imagem);
  marcarEspera(imagem);
  try {
    const endereco = await enderecoDaFoto(foto, solta ? deps.miniaturaDaLista : undefined);
    if (solta && !montadasNaLista.has(foto.sha)) {
      soltarEndereco(foto);
      return;
    }
    await mostrarQuandoAbrir(imagem, endereco);
    if (solta && !montadasNaLista.has(foto.sha)) {
      soltarEndereco(foto);
      return;
    }
    if (fotosMostradas.has(foto.sha)) return;
    fotosMostradas.add(foto.sha);
    animar(imagem, [{ opacity: 0 }, { opacity: 1 }], 200, 'ease');
  } catch (erro) {
    if (erro?.name !== 'AbortError') enderecos.delete(`foto:${foto.sha}`);
    if (solta && !imagem.isConnected) return;
    naoCarregou(imagem, erro);
  }
}

export function imagemDaFoto(foto, { solta = false } = {}) {
  const imagem = criar('img', 'miniatura');
  Object.assign(imagem, { alt: '', width: 192, height: 192 });
  fotoDaImagem.set(imagem, foto);
  if (solta) daLista.add(imagem);
  marcarGiro(imagem, giroDe(foto));
  if (fotosMostradas.has(foto.sha)) carregarFoto(imagem);
  else vigia.observe(imagem);
  return imagem;
}

const imagemDa = (pessoa, alt) => imagemDo(pessoa.capa?.rosto, alt);

let preparandoBusca = null;

export const prontaParaBuscar = () => carregada();

export function prepararBusca() {
  preparandoBusca ??= (async () => {
    await aprontar();
    if (pronta && semBase) await conferirRepositorio();
    return carregada();
  })().finally(() => {
    preparandoBusca = null;
  });
  return preparandoBusca;
}

export function pessoasComNome() {
  if (!carregada()) return [];
  return acervo
    .estado()
    .pessoas.filter((pessoa) => pessoa.nome)
    .map((pessoa) => ({ id: pessoa.id, nome: pessoa.nome, quantas: fotosDe(pessoa) }))
    .filter(({ quantas }) => quantas > 0)
    .sort((a, b) => b.quantas - a.quantas || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export const rostoDaPessoa = (id) => imagemDa(acervo.acharPessoa(id));

function anosDe(rostos) {
  let inicio = Infinity;
  let fim = -Infinity;
  for (const rosto of rostos) {
    const ano = logica.anoDo(rosto);
    if (ano === null) continue;
    inicio = Math.min(inicio, ano);
    fim = Math.max(fim, ano);
  }
  if (inicio === Infinity) return 'sem data';
  return inicio === fim ? String(inicio) : `${inicio} a ${fim}`;
}

const resumoDe = (pessoa) => `${contar(fotosDe(pessoa), 'foto', 'fotos')}, ${anosDe(rostosDe(pessoa))}`;

const MES_POR_EXTENSO = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const DIA_POR_EXTENSO = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const dataDe = ({ dia }) => DIA_POR_EXTENSO.format(new Date(Number(dia.slice(0, 4)), Number(dia.slice(4, 6)) - 1, Number(dia.slice(6, 8))));

async function mudar(mudancas, texto) {
  await acervo.mudar(...mudancas);
  mostrarMudanca(texto);
}

function mostrarMudanca(texto) {
  perguntas = null;
  desenhar();
  atualizarNaFoto();
  avisar(texto);
}

export function avisar(texto, { desfazer = true, manter = null } = {}) {
  clearTimeout(relogio);
  const casa = $('visor').open ? $('visor') : document.body;
  if ($('recado').parentElement !== casa) casa.append($('recado'));
  const jaAberto = !$('recado-corpo').hidden && !fechandoRecado;
  if (fechandoRecado) for (const saida of $('recado-corpo').getAnimations()) saida.cancel();
  fechandoRecado = null;
  $('recado-texto').textContent = texto;
  $('recado-desfazer').hidden = !desfazer;
  $('recado-manter').hidden = !manter;
  aoManter = manter;
  aoDesfazer = typeof desfazer === 'function' ? desfazer : null;
  mudancaDoRecado = desfazer ? acervo.ultimaMudanca() : null;
  $('recado-corpo').hidden = false;
  if (!jaAberto) animar($('recado-corpo'), [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260);
  contarTempo();
}

function contarTempo() {
  clearTimeout(relogio);
  if (aoManter) return;
  relogio = setTimeout(protegido(fecharRecado), TEMPO_DO_RECADO);
}

export function fecharAviso() {
  fecharRecado().catch((erro) => console.error(erro));
}

async function fecharRecado() {
  clearTimeout(relogio);
  if ($('recado-corpo').hidden) return;
  const fechamento = {};
  fechandoRecado = fechamento;
  await animar($('recado-corpo'), [{ opacity: 1 }, { opacity: 0, transform: 'translateY(16px)' }], 160, 'ease-in');
  if (fechandoRecado !== fechamento) return;
  fechandoRecado = null;
  $('recado-corpo').hidden = true;
}

const itensComChave = () => [...$('tela-pessoas').querySelectorAll('[data-chave]')];

function posicoes() {
  const mapa = new Map();
  if (semMovimento.matches) return mapa;
  for (const item of itensComChave()) {
    const caixa = item.getBoundingClientRect();
    if (caixa.width > 0 && caixa.bottom > -innerHeight && caixa.top < innerHeight * 2) mapa.set(item.dataset.chave, caixa);
  }
  return mapa;
}

function deslizar(antes) {
  if (semMovimento.matches || antes.size === 0) return;
  const itens = itensComChave().map((item) => [item, antes.get(item.dataset.chave), item.getBoundingClientRect()]);
  for (const [item, de, para] of itens) {
    if (para.width === 0 || para.bottom < -innerHeight || para.top > innerHeight * 2) continue;
    if (!de) animar(item, [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], 260);
    else if (Math.abs(de.left - para.left) > 1 || Math.abs(de.top - para.top) > 1) {
      animar(item, [{ transform: `translate(${de.left - para.left}px, ${de.top - para.top}px)` }, { transform: 'none' }], 360);
    }
  }
}

const COROA = `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" /> <path d="M5 21h14" /></svg>`;
let pessoaDesenhada = null;

function coroa(classe) {
  const selo = criar('span', classe);
  selo.innerHTML = COROA;
  selo.setAttribute('aria-hidden', 'true');
  return selo;
}

const partesDoSelo = () => [$('pessoa-selo'), $('pessoa-capa').querySelector('.coroa')].filter((parte) => parte && !parte.hidden);

const alturas = () => new Map(['pessoa-detalhe', 'pessoa-anos'].map((id) => [id, $(id).getBoundingClientRect().top]));

function desenharSelo(pessoa) {
  const mesma = pessoaDesenhada === pessoa.id && !$('pessoas-uma').hidden;
  const antes = mesma ? alturas() : new Map();
  const tinha = !$('pessoa-selo').hidden;
  const tem = Boolean(pessoa.principal);
  pessoaDesenhada = pessoa.id;
  $('pessoa-principal').hidden = !pessoa.nome;
  $('pessoa-principal-texto').textContent = tem ? 'Tirar de pessoa principal' : 'Marcar como pessoa principal';
  $('pessoa-convite').hidden = !pessoa.nome || acervo.estado().pessoas.some(({ principal }) => principal);
  $('pessoa-selo').hidden = !tem;
  if (tem) $('pessoa-capa').append(coroa('coroa'));
  for (const [id, de] of antes) {
    const distancia = de - $(id).getBoundingClientRect().top;
    if (Math.abs(distancia) > 1) animar($(id), [{ transform: `translateY(${distancia}px)` }, { transform: 'none' }], 360);
  }
  if (!mesma || tinha === tem) return;
  for (const parte of tem ? partesDoSelo() : [$('pessoa-convite')]) animar(parte, [{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], 260);
}

async function alternarPrincipal() {
  const pessoa = pessoaAberta();
  const marcada = !pessoa.principal;
  const outra = acervo.estado().pessoas.find((uma) => uma.principal && uma !== pessoa);
  if (!marcada) await Promise.all(partesDoSelo().map((parte) => animar(parte, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.8)' }], 160, 'ease-in')));
  const texto = marcada
    ? outra
      ? `O selo de pessoa principal passou de ${nomeDe(outra)} para ${nomeDe(pessoa)}.`
      : `${nomeDe(pessoa)} recebeu o selo de pessoa principal.`
    : `Selo de pessoa principal retirado de ${nomeDe(pessoa)}.`;
  await mudar([{ tipo: 'principal', pessoa: pessoa.id, rosto: pessoa.capa?.rosto, marcada }], texto);
}

function cartao(pessoa) {
  const item = criar('li');
  item.dataset.chave = pessoa.id;
  const link = criar('a', 'pessoa-cartao');
  link.href = `${ROTA}/${pessoa.id}`;
  link.title = nomeDe(pessoa);
  link.append(imagemDa(pessoa), criar('span', 'pessoa-cartao__nome', nomeDe(pessoa)), criar('span', 'so-leitor', `, ${resumoDe(pessoa)}`));
  if (pessoa.principal) {
    link.title = `${nomeDe(pessoa)}, pessoa principal`;
    link.append(coroa('coroa coroa--cartao'), criar('span', 'so-leitor', ', pessoa principal'));
  }
  if (!pessoa.nome) {
    link.classList.add('pessoa-cartao--falta');
    const etiqueta = criar('span', 'pessoa-cartao__falta', contar(fotosDe(pessoa), 'foto', 'fotos'));
    etiqueta.setAttribute('aria-hidden', 'true');
    link.append(etiqueta);
  }
  item.append(link);
  return item;
}

const versoesDosCartoes = new WeakMap();

const versaoDoCartao = (pessoa) => JSON.stringify([nomeDe(pessoa), resumoDe(pessoa), Boolean(pessoa.nome), Boolean(pessoa.principal), pessoa.capa?.rosto]);

function rostoContinua(imagem) {
  const { rosto, falhou } = imagem.dataset;
  if (falhou !== undefined) return false;
  if (!rosto || !imagem.hasAttribute('src')) return true;
  return imagem.src === enderecos.get(rosto)?.endereco && !virou(rosto, rosto);
}

function desenharCartoes(id, pessoas) {
  const antigos = new Map([...$(id).children].map((item) => [item.dataset.chave, item]));
  const itens = pessoas.map((pessoa) => {
    const antigo = antigos.get(pessoa.id);
    const versao = versaoDoCartao(pessoa);
    if (antigo && versoesDosCartoes.get(antigo) === versao && rostoContinua(antigo.querySelector('.miniatura'))) return antigo;
    const novo = cartao(pessoa);
    versoesDosCartoes.set(novo, versao);
    return novo;
  });
  arrumarFilhos($(id), itens);
  return itens;
}

function duvidasAbertas() {
  if (!perguntas) {
    perguntas = logica.perguntas(acervo.estado(), acervo.rostos());
    const comResumo = perguntas.map((pergunta) => ({ ...pergunta, resumo_a: resumoDe(acervo.acharPessoa(pergunta.a)), resumo_b: resumoDe(acervo.acharPessoa(pergunta.b)) }));
    acervo.guardarFila(comResumo).then(() => {
      if (comResumo.length > 0) deps.temPerguntas();
    }, (erro) => console.error(erro));
  }
  return perguntas;
}

function mostrarBotaoDasDuvidas() {
  const botao = $('pessoas-ver-duvidas');
  const quantas = duvidasAbertas().length;
  const chegou = botao.hidden && quantas > 0;
  botao.hidden = quantas === 0;
  botao.textContent = `Responder ${contar(quantas, 'dúvida', 'dúvidas')}`;
  if (chegou) animar(botao, [{ opacity: 0 }, { opacity: 1 }], 200, 'ease');
}

async function prepararDuvidas() {
  const minha = ++vezDasDuvidas;
  while (minha === vezDasDuvidas && carregada()) {
    const [estado, rostos] = [acervo.estado(), acervo.rostos()];
    const aindaVale = () => minha === vezDasDuvidas && carregada() && acervo.estado() === estado && acervo.rostos() === rostos;
    if (!perguntas && !(await aosPoucos(logica.adiantarPerguntas(estado, rostos), aindaVale))) continue;
    mostrarBotaoDasDuvidas();
    return;
  }
}

const adiantarDuvidas = () => prepararDuvidas().catch((erro) => console.error(erro));

function botaoDeTirar(pessoa, rosto) {
  const botao = criar('button', 'duvida__tirar');
  botao.type = 'button';
  botao.dataset.chave = rosto.id;
  botao.dataset.pessoa = pessoa.id;
  botao.title = 'Tirar este rosto';
  botao.setAttribute('aria-label', `Tirar este rosto de ${nomeDe(pessoa)}`);
  botao.append(imagemDo(rosto.id));
  botao.insertAdjacentHTML('beforeend', '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>');
  return botao;
}

async function tirarDaDuvida(botao) {
  if (respondendo || salvando || !perguntaAberta) return;
  const pessoa = acervo.acharPessoa(botao.dataset.pessoa);
  const rosto = botao.dataset.chave;
  if (!pessoa?.rostos[rosto]) return;
  const irmaos = [...botao.parentElement.children];
  const vizinho = (irmaos[irmaos.indexOf(botao) + 1] ?? irmaos[irmaos.indexOf(botao) - 1])?.dataset.chave;
  await comTrava(botoesDe('corrigir'), async () => {
    await animar(botao, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.6)' }], 180, 'ease-in');
    perguntaMantida = perguntaAberta;
    await acervo.mudar({ tipo: 'separar', pessoa: pessoa.id, rostos: [rosto], nova: logica.novoId() });
    acervo.lembrarPergunta(perguntaMantida, { respondidas, encerradas });
    perguntas = null;
    tiradasNaFolha++;
    avisoDaDuvida = `Rosto tirado de ${nomeDe(pessoa)}.`;
    $('corrigir-aviso').textContent = `${avisoDaDuvida} Ele virou outra pessoa, sem nome.`;
    desenhar();
    atualizarNaFoto();
  });
  acertarDesfazer();
  const proximo = botoesDe('corrigir-lista').find((outro) => outro.dataset.chave === vizinho);
  (proximo ?? $('corrigir-titulo')).focus({ preventScroll: true });
}

function acertarDesfazer() {
  const pode = acervo.perguntaAnterior() !== null;
  $('duvida-desfazer').disabled = !pode;
  $('duvida-fim-desfazer').disabled = !pode;
  $('corrigir-desfazer').disabled = !pode || tiradasNaFolha === 0;
}

function abrirCorrecao() {
  if (respondendo || salvando || !perguntaAberta) return;
  tiradasNaFolha = 0;
  $('corrigir-aviso').textContent = '';
  acertarDesfazer();
  abrirDialogo($('corrigir'));
  $('corrigir-titulo').focus({ preventScroll: true });
}

async function desfazerNaFolha() {
  if (tiradasNaFolha === 0) return;
  tiradasNaFolha--;
  await desfazerNaDuvida();
  $('corrigir-aviso').textContent = avisoDaDuvida;
  if ($('corrigir-desfazer').disabled) $('corrigir-titulo').focus({ preventScroll: true });
}

function filaDeDuvidas() {
  const fila = duvidasAbertas();
  if (!perguntaMantida || !acervo.acharPessoa(perguntaMantida.a) || !acervo.acharPessoa(perguntaMantida.b)) return fila;
  const par = logica.chaveDoPar(perguntaMantida.a, perguntaMantida.b);
  return [perguntaMantida, ...fila.filter(({ a, b }) => logica.chaveDoPar(a, b) !== par)];
}

const demaisRostos = (pessoa) => rostosDe(pessoa).filter((rosto) => rosto.id !== pessoa.capa?.rosto);

function amostrasDe(pessoa) {
  const amostras = criar('div', 'duvida__amostras');
  amostras.append(...demaisRostos(pessoa).slice(0, ROSTOS_NA_CARTA).map((rosto) => imagemDo(rosto.id)));
  return amostras;
}

function botaoDeNomear(pessoa) {
  const botao = criar('button', 'duvida__nome duvida__nomear', nomeDe(pessoa));
  botao.type = 'button';
  botao.dataset.nomear = pessoa.id;
  botao.title = 'Dar nome';
  botao.setAttribute('aria-label', `Dar nome a ${nomeDe(pessoa)}`);
  botao.insertAdjacentHTML('beforeend', `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${LAPIS}</svg>`);
  return botao;
}

function ladoDaDuvida(pessoa) {
  const lado = criar('div', 'duvida__lado');
  const capa = imagemDa(pessoa, `Rosto de ${nomeDe(pessoa)}`);
  capa.classList.add('duvida__capa');
  capa.draggable = false;
  lado.append(capa, amostrasDe(pessoa), pessoa.nome ? criar('p', 'duvida__nome', pessoa.nome) : botaoDeNomear(pessoa), criar('p', 'texto-suave texto-pequeno', resumoDe(pessoa)));
  return lado;
}

function correcaoDe(pessoa) {
  const grupo = criar('div', 'duvida__correcao');
  const outros = criar('div', 'duvida__outros');
  outros.append(...demaisRostos(pessoa).slice(0, ROSTOS_PARA_CORRIGIR).map((rosto) => botaoDeTirar(pessoa, rosto)));
  grupo.append(criar('p', 'duvida__nome', nomeDe(pessoa)), outros.children.length > 0 ? outros : criar('p', 'texto-suave texto-pequeno', 'Só tem o rosto principal.'));
  return grupo;
}

function fraseDoGanho(feitas) {
  const ganhos = new Map();
  for (const { ganhou, fotos } of feitas) if (ganhou && fotos > 0) ganhos.set(ganhou, (ganhos.get(ganhou) ?? 0) + fotos);
  const lista = [...ganhos].flatMap(([id, fotos]) => (acervo.acharPessoa(id)?.nome ? [{ nome: acervo.acharPessoa(id).nome, fotos }] : []));
  const novos = [...new Set(feitas.flatMap(({ batizada }) => acervo.acharPessoa(batizada)?.nome ?? []))];
  const frases = [];
  if (lista.length === 1) frases.push(`${lista[0].nome} ganhou ${contar(lista[0].fotos, 'foto', 'fotos')}.`);
  if (lista.length === 2) frases.push(`${lista[0].nome} ganhou ${contar(lista[0].fotos, 'foto', 'fotos')} e ${lista[1].nome}, ${lista[1].fotos.toLocaleString('pt-BR')}.`);
  if (lista.length > 2) frases.push(`${lista.length} pessoas ganharam ${contar(lista.reduce((soma, { fotos }) => soma + fotos, 0), 'foto', 'fotos')} no total.`);
  if (novos.length === 1) frases.push(`${novos[0]} agora tem nome.`);
  if (novos.length > 1) frases.push(`${novos.length} pessoas agora têm nome.`);
  if (frases.length > 0) return frases.join(' ');
  if (feitas.some(({ resposta }) => resposta === 'diferentes')) return 'Os rostos continuam separados.';
  return feitas.length > 0 ? 'Essas perguntas não voltam a aparecer.' : '';
}

function desenharFim() {
  const feitas = respondidas;
  encerradas = true;
  const pessoas = acervo.estado().pessoas.filter((pessoa) => fotosDe(pessoa) > 0);
  const faltam = pessoas.filter(({ nome }) => !nome).length;
  const ids = [...new Set([...feitas.map(({ ganhou }) => ganhou), ...feitas.map(({ batizada }) => batizada), ...feitas.map(({ quem }) => quem)])];
  const comRosto = ids.map((id) => acervo.acharPessoa(id)).filter((pessoa) => pessoa?.nome).slice(0, ROSTOS_NO_FIM);
  const chave = comRosto.map(({ id, capa }) => `${id} ${capa?.rosto}`).join();
  if (chave !== rostosDoFim) {
    rostosDoFim = chave;
    $('duvida-fim-rostos').replaceChildren(...comRosto.map((pessoa) => imagemDa(pessoa, nomeDe(pessoa))));
  }
  $('duvida-fim-rostos').hidden = comRosto.length === 0;
  const completo = faltam === 0 && pessoas.length > 0;
  $('duvida-fim-selo').hidden = feitas.length === 0 && !completo;
  $('duvida-fim-titulo').textContent = completo ? 'Todos os rostos já foram identificados' : feitas.length > 0 ? 'Tudo resolvido' : 'Nenhuma pergunta agora';
  $('duvida-fim-desfazer').hidden = !acervo.perguntaAnterior();
  $('duvida-fim-ganho').textContent = fraseDoGanho(feitas);
  $('duvida-placar').hidden = feitas.length === 0;
  $('duvida-placar').replaceChildren(
    ...Object.entries(PLACAR).map(([resposta, texto]) => {
      const item = criar('div', 'duvida__placar-item');
      item.append(criar('dt', 'texto-suave texto-pequeno', texto), criar('dd', 'duvida__placar-numero', feitas.filter((feita) => feita.resposta === resposta).length.toLocaleString('pt-BR')));
      return item;
    }),
  );
  $('duvida-fim-proximo').textContent = faltam > 0 ? `${faltam === 1 ? 'Ainda falta' : 'Ainda faltam'} ${contar(faltam, 'pessoa', 'pessoas')} sem nome em Pessoas. Cada nome novo pode trazer outras perguntas.` : 'Fotos novas podem trazer outras perguntas.';
}

const tituloDaDuvida = () => $(perguntaAberta ? 'duvida-titulo' : 'duvida-fim-titulo');

function desenharDuvida() {
  const fila = filaDeDuvidas();
  perguntaAberta = fila[0] ?? null;
  $('duvida-par').hidden = !perguntaAberta;
  $('duvida-botoes').hidden = !perguntaAberta;
  $('duvida-corrigir').hidden = !perguntaAberta;
  $('duvida-topo').hidden = !perguntaAberta;
  $('duvida-desfazer').hidden = !perguntaAberta;
  $('duvida').setAttribute('aria-labelledby', tituloDaDuvida().id);
  acertarDesfazer();
  $('duvida-fim').hidden = Boolean(perguntaAberta);
  if (!perguntaAberta) {
    $('duvida-conta').textContent = '';
    $('duvida-dica').textContent = '';
    $('duvida-nota').textContent = '';
    desenharFim();
    return;
  }
  $('duvida-titulo').textContent = 'É a mesma pessoa?';
  $('duvida-conta').textContent = contar(fila.length, 'pergunta', 'perguntas');
  $('duvida-dica').textContent = avisoDaDuvida || DICA;
  $('duvida-nota').textContent = perguntaAberta.idades ? 'As fotos são de épocas distantes. Pode ser a mesma pessoa em outra idade.' : '';
  const par = [acervo.acharPessoa(perguntaAberta.a), acervo.acharPessoa(perguntaAberta.b)];
  $('duvida-par').replaceChildren(...par.map(ladoDaDuvida));
  $('corrigir-lista').replaceChildren(...par.map(correcaoDe));
  vestirPar($('duvida-par'));
}

const vigiaDoFim = new IntersectionObserver(
  (entradas) => {
    try {
      for (const { isIntersecting: perto, target: fim } of entradas) if (perto) carregarMais(fim.dataset.lista);
    } catch (erro) {
      console.error(erro);
    }
  },
  { rootMargin: `0px 0px ${DISTANCIA_DO_FIM}px 0px` },
);

function vigiarFim(id) {
  const { lista, quantas } = emLotes.get(id);
  const fim = $(`${id}-fim`);
  vigiaDoFim.unobserve(fim);
  fim.hidden = quantas >= lista.length;
  if (!fim.hidden) vigiaDoFim.observe(fim);
}

function desenharLotes(id, lista) {
  const quantas = emLotes.get(id)?.quantas ?? PESSOAS_POR_VEZ;
  emLotes.set(id, { lista, quantas });
  desenharCartoes(id, lista.slice(0, quantas));
  vigiarFim(id);
}

function carregarMais(id) {
  const { lista, quantas } = emLotes.get(id);
  emLotes.set(id, { lista, quantas: quantas + PESSOAS_POR_VEZ });
  const novos = desenharCartoes(id, lista.slice(0, quantas + PESSOAS_POR_VEZ)).slice(quantas);
  for (const item of novos) animar(item, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 240);
  vigiarFim(id);
}

async function fecharAvulsas() {
  if (fechandoAvulsas) return;
  fechandoAvulsas = true;
  try {
    await animar($('pessoas-avulsas-grade'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], 160, 'ease-in');
    $('pessoas-avulsas').open = false;
  } finally {
    fechandoAvulsas = false;
  }
}

function alternouAvulsas() {
  emLotes.delete('pessoas-avulsas-grade');
  desenharAvulsas();
  if ($('pessoas-avulsas').open) animar($('pessoas-avulsas-grade'), [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], 240);
}

function desenharAvulsas() {
  $('pessoas-avulsas').hidden = avulsas.length === 0;
  $('pessoas-avulsas-titulo').textContent = contar(avulsas.length, 'rosto que apareceu em uma foto só', 'rostos que apareceram em uma foto só');
  if ($('pessoas-avulsas').open) desenharLotes('pessoas-avulsas-grade', avulsas);
  else $('pessoas-avulsas-grade').replaceChildren();
}

const HORA = { hour: '2-digit', minute: '2-digit' };

const fotosDaFila = (shas) => shas.map(acervo.fotoPorSha).filter(Boolean);

function restoDaVez(daVez) {
  const estas = new Set(daVez);
  const semLer = new Set([...acervo.semNenhumaLeitura().map(({ sha }) => sha), ...analise.naPrimeira()]);
  const primeira = fotosDaFila([...estas].filter((sha) => semLer.has(sha)));
  if (primeira.length > 0) return { lista: primeira, etapa: 1 };
  return { lista: fotosDaFila(analise.naSegunda().filter((sha) => estas.has(sha))), etapa: 2 };
}

function proximaAnalise() {
  const pendentes = acervo.semLeitura();
  const primeira = [...new Set([...fotosDaFila(analise.naPrimeira()), ...pendentes])];
  if (primeira.length > 0) return { lista: primeira, etapa: 1 };
  const segunda = fotosDaFila(analise.naSegunda());
  if (segunda.length > 0) return { lista: segunda, etapa: 2 };
  const falhas = acervo.queFalharam();
  if (falhas.length > falhasTentadas) return { lista: falhas, etapa: 1, falhas: true };
  return { lista: acervo.fotosSemNome(), etapa: 1 };
}

function textosDaAnalise() {
  const { fase, etapa, feitas, total, baixado, ate } = analise.situacao;
  const faltam = acervo.semLeitura().length;
  const quantas = `${feitas.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} fotos`;
  const deTotal = etapa === 2 ? `Segunda análise: ${quantas}` : `${quantas} analisadas`;
  if (fase === 'preparando') return { texto: 'Baixando o leitor de rostos', detalhe: 'São 54 MB, só na primeira vez neste navegador.', barra: baixado, acao: 'Pausar' };
  if (fase === 'lendo') return { texto: deTotal, detalhe: 'Deixe esta aba aberta. Se fechar, a análise continua sozinha quando você voltar a Pessoas.', barra: feitas / total, acao: 'Pausar' };
  if (fase === 'esperando') {
    return { texto: deTotal, detalhe: `O GitHub limita quantas fotos dá para ler por hora. A análise continua sozinha às ${ate.toLocaleTimeString('pt-BR', HORA)}.`, barra: feitas / total, acao: 'Pausar' };
  }
  if (fase === 'enviando') return { texto: deTotal, detalhe: 'A análise continua quando o envio das fotos terminar.', barra: feitas / total, acao: 'Pausar' };
  if (fase === 'pausando') return { texto: deTotal, detalhe: 'Pausando...', barra: feitas / total, acao: 'Pausar', travado: true };
  if (faltam > 0 && acervo.semNenhumaLeitura().length === 0) {
    const detalhe = acervo.soFaltaAssinatura()
      ? 'Elas já foram analisadas em outro aparelho. Abra Pessoas nele para trazer a análise pronta, sem ler tudo de novo aqui.'
      : 'O app agora procura também os rostos pequenos, como os de fotos de grupo.';
    return { texto: contar(faltam, 'foto para conferir', 'fotos para conferir'), detalhe, acao: 'Conferir agora' };
  }
  if (faltam > 0) {
    const detalhe = 'A leitura acontece neste navegador. Nenhuma foto vai para outro serviço.';
    return { texto: `${contar(faltam, 'foto ainda não analisada', 'fotos ainda não analisadas')}`, detalhe, acao: 'Analisar agora' };
  }
  const paradas = fotosDaFila(analise.naPrimeira()).length;
  if (paradas > 0) return { texto: contar(paradas, 'foto para terminar de ler', 'fotos para terminar de ler'), detalhe: 'A análise continua de onde parou.', acao: 'Continuar análise' };
  const segunda = fotosDaFila(analise.naSegunda()).length;
  if (segunda > 0) {
    return {
      texto: contar(segunda, 'foto para a segunda análise', 'fotos para a segunda análise'),
      detalhe: 'O app procura rostos deitados e pequenos, e deixa em pé as fotos deitadas.',
      acao: 'Continuar análise',
    };
  }
  const falhas = acervo.queFalharam().length;
  if (falhas > falhasTentadas) return { texto: contar(falhas, 'foto não pôde ser lida', 'fotos não puderam ser lidas'), detalhe: '', acao: 'Tentar de novo' };
  const semNome = acervo.fotosSemNome().length;
  if (semNome > 0) {
    return {
      texto: contar(semNome, 'foto com rosto sem nome', 'fotos com rostos sem nome'),
      detalhe: 'Ler de novo confere se são rostos mesmo e procura outros nessas fotos. Os nomes e as respostas que você já deu não mudam.',
      acao: 'Ler de novo',
    };
  }
  return null;
}

const GIRADAS_NA_TELA = 24;

const giradasPorConferir = () => (carregada() ? acervo.todasAsFotos().filter(porConferir) : []);

function fotoGirada(foto) {
  const item = criar('li');
  item.dataset.foto = foto.id;
  const botao = criar('button', 'rostinho');
  botao.type = 'button';
  botao.dataset.abrir = foto.id;
  botao.setAttribute('aria-label', `Conferir foto de ${dataDe(foto)}`);
  botao.append(imagemDaFoto(foto));
  item.append(botao);
  return item;
}

function desenharGiradas(giradas) {
  const naTela = giradas.slice(0, GIRADAS_NA_TELA);
  const chave = naTela.map(({ sha }) => sha).join();
  const lista = $('analise-giradas');
  $('analise-giradas-texto').textContent = giradas.length > 0 ? `${contar(giradas.length, 'foto girada', 'fotos giradas')}. Abra para manter ou desfazer.` : '';
  $('analise-giradas-texto').hidden = giradas.length === 0;
  lista.hidden = giradas.length === 0;
  if (lista.dataset.chave === chave) return;
  lista.dataset.chave = chave;
  const antigas = new Map([...lista.children].map((item) => [item.dataset.foto, item]));
  lista.replaceChildren(...naTela.map((foto) => antigas.get(foto.id) ?? fotoGirada(foto)));
  for (const item of lista.children) if (!antigas.has(item.dataset.foto)) animar(item, [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }], 240);
}

function aoVerPosicoes(foto, posicoes) {
  if (posicao.girarSeDeitada(foto, posicoes)) deps.aoGirarSozinha(foto);
}

function desenharAnalise() {
  const giradas = giradasPorConferir();
  const textos = carregada() ? (textosDaAnalise() ?? (giradas.length > 0 ? { texto: 'Todas as fotos foram analisadas', detalhe: '' } : null)) : null;
  const { fase, erro } = analise.situacao;
  desenharGiradas(giradas);
  $('pessoas-analise').hidden = !textos;
  if (textos) {
    $('pessoas-analise-texto').textContent = textos.texto;
    $('pessoas-analise-detalhe').textContent = textos.detalhe;
    $('pessoas-analise-botao').hidden = !textos.acao;
    $('pessoas-analise-botao').textContent = textos.acao ?? '';
    $('pessoas-analise-botao').disabled = Boolean(textos.travado);
    $('pessoas-analise-botao').classList.toggle('botao--primario', fase === 'parada');
    $('pessoas-analise-botao').classList.toggle('botao--secundario', fase !== 'parada');
    $('pessoas-analise-barra').hidden = textos.barra === undefined;
    if (textos.barra !== undefined) $('pessoas-analise-barra').value = textos.barra;
  }
  $('pessoas-analise-erro').hidden = !erro;
  if ($('pessoas-analise-erro').textContent !== (erro ?? '')) $('pessoas-analise-erro').textContent = erro ?? '';
  if (fase !== ultimaFase) {
    ultimaFase = fase;
    const falas = { preparando: 'Análise começou.', esperando: 'Análise em espera.', parada: textos?.acao ? 'Análise parada.' : 'Todas as fotos foram analisadas.' };
    if (falas[fase]) $('pessoas-analise-status').textContent = falas[fase];
  }
}

const temPessoas = () => acervo.estado().pessoas.length > 0;
const carregada = () => pronta && !semBase;

function desenharBusca() {
  if (carregada() || falhou) roda.esconder();
  else if (buscaFalhou) roda.falhar();
  else roda.mostrar();
}

function desenharLista() {
  desenharAnalise();
  const lista = carregada()
    ? acervo.estado().pessoas
        .map((pessoa) => ({ pessoa, quantas: fotosDe(pessoa) }))
        .filter((item) => item.quantas > 0)
        .sort((a, b) => b.quantas - a.quantas || (a.pessoa.id < b.pessoa.id ? -1 : 1))
    : [];
  const pessoas = (filtro) => lista.filter(filtro).map(({ pessoa }) => pessoa);
  const nomeadas = pessoas(({ pessoa }) => pessoa.nome);
  const semNome = pessoas(({ pessoa, quantas }) => !pessoa.nome && quantas > 1);
  avulsas = pessoas(({ pessoa, quantas }) => !pessoa.nome && quantas === 1);
  const naGrade = [...nomeadas, ...semNome];
  desenharBusca();
  $('pessoas-quantas').textContent = naGrade.length > 0 ? naGrade.length.toLocaleString('pt-BR') : '';
  if (!carregada()) $('pessoas-ver-duvidas').hidden = true;
  else if (perguntas) mostrarBotaoDasDuvidas();
  else adiantarDuvidas();
  $('pessoas-vazia').hidden = falhou ? false : !carregada() || lista.length > 0;
  $('pessoas-de-novo').hidden = !falhou;
  $('pessoas-vazia-titulo').textContent = falhou ? 'Não deu para abrir Pessoas' : acervo.temLeituras() ? 'Nenhum rosto encontrado até agora' : 'Nenhuma pessoa ainda';
  $('pessoas-vazia-texto').textContent = falhou
    ? 'O navegador não deixou ler o que está guardado neste aparelho.'
    : acervo.temLeituras()
      ? 'Rostos muito pequenos ou de costas ficam de fora.'
      : 'As pessoas aparecem aqui depois da análise.';
  $('pessoas-grade').hidden = nomeadas.length === 0;
  desenharCartoes('pessoas-grade', nomeadas);
  $('pessoas-faltam').hidden = semNome.length + avulsas.length === 0;
  $('pessoas-faltam-quantas').textContent = (semNome.length + avulsas.length).toLocaleString('pt-BR');
  $('pessoas-sem-nome').hidden = semNome.length === 0;
  desenharLotes('pessoas-sem-nome', semNome);
  desenharAvulsas();
}

function rostoNaPessoa({ rosto, capa }) {
  const item = criar('li');
  item.dataset.chave = rosto.id;
  item.dataset.foto = rosto.foto.id;
  const botao = criar('button', 'rostinho');
  botao.type = 'button';
  botao.dataset.abrir = rosto.foto.id;
  botao.setAttribute('aria-label', `Abrir foto de ${dataDe(rosto.foto)}`);
  botao.append(imagemNaLista(rosto.foto));
  if (capa) botao.append(criar('span', 'rostinho__capa', 'Rosto'));
  item.append(botao);
  return item;
}

function itemDaPessoa(pessoa, rosto) {
  const capa = rosto.id === pessoa.capa?.rosto;
  return { id: rosto.id, foto: rosto.foto.id, versao: `${rosto.foto.id} ${rosto.foto.miniatura} ${capa}`, rosto, capa };
}

function mesesDoAno({ fotos }) {
  const marcos = [];
  let anterior = null;
  for (const [qual, { rosto }] of fotos.entries()) {
    const mes = rosto.foto.dia.slice(0, 6);
    if (mes === anterior) continue;
    anterior = mes;
    const texto = MES_POR_EXTENSO.format(new Date(Number(mes.slice(0, 4)), Number(mes.slice(4)) - 1, 1));
    marcos.push({ parte: qual / fotos.length, texto: texto.charAt(0).toUpperCase() + texto.slice(1) });
  }
  return marcos;
}

const rostosEmOrdem = (pessoa) => rostosDe(pessoa).sort((a, b) => (a.foto.id < b.foto.id ? 1 : a.foto.id > b.foto.id ? -1 : 0));

function desenharPessoa(pessoa) {
  const rostos = rostosEmOrdem(pessoa);
  $('pessoa-capa').replaceChildren(imagemDa(pessoa));
  $('pessoa-nome').textContent = nomeDe(pessoa);
  $('pessoa-detalhe').textContent = resumoDe(pessoa);
  $('pessoa-editar').hidden = Boolean(pessoa.nome);
  $('pessoa-lapis').hidden = !pessoa.nome;
  $('pessoa-esconder').hidden = Boolean(pessoa.nome);
  $('pessoa-separar').hidden = rostos.length < 2;
  desenharSelo(pessoa);
  $('pessoa-trocar-capa').hidden = rostos.length < 2;
  const porAno = new Map();
  const capa = rostos.find((rosto) => rosto.id === pessoa.capa?.rosto);
  const umPorFoto = new Map(rostos.map((rosto) => [rosto.foto.sha, rosto]));
  if (capa) umPorFoto.set(capa.foto.sha, capa);
  for (const rosto of umPorFoto.values()) {
    const ano = logica.anoDo(rosto);
    if (!porAno.has(ano)) porAno.set(ano, []);
    porAno.get(ano).push(rosto);
  }
  rostinhos.mostrar(
    pessoa.id,
    [...porAno].map(([ano, lista]) => {
      const idade = ano - pessoa.nascimento;
      const titulo = () => {
        const linha = criar('h3', 'pessoa__ano', String(ano));
        if (pessoa.nascimento && idade >= 0) linha.append(criar('span', 'texto-suave', idade === 0 ? '(ano em que nasceu)' : `(${contar(idade, 'ano', 'anos')})`));
        return linha;
      };
      return { dia: String(ano), titulo, fotos: lista.map((rosto) => itemDaPessoa(pessoa, rosto)) };
    }),
  );
}

let fotoNoVisor = null;
let marcando = null;

export async function mostrarNaFoto(foto) {
  fotoNoVisor = foto;
  const lugares = ['painel-pessoas', 'visor-pessoas'];
  const mostrar = (pessoas) => {
    for (const lugar of lugares) {
      $(`${lugar}-lista`).replaceChildren(...pessoas.map(etiquetaDa), botaoDeAdicionar(pessoas.length === 0));
    }
  };
  let pessoas = [];
  try {
    pessoas = await acervo.pessoasDaFoto(foto.sha);
  } catch (erro) {
    console.error(erro);
  }
  if (fotoNoVisor !== foto) return;
  mostrar(pessoas);
  adiantarRostos(foto, pessoas).catch((erro) => console.error(erro));
}

function atualizarNaFoto() {
  if (fotoNoVisor && deps.visorAberto()) mostrarNaFoto(fotoNoVisor);
}

export function fotoFechou() {
  if (naRota() && parteAtual?.startsWith('pessoas-lista')) desenharAnalise();
  fotoNoVisor = null;
  marcando = null;
  for (const id of ['marcar', 'quem']) if ($(id).open) $(id).close();
  if ($('recado').parentElement !== document.body) document.body.append($('recado'));
}

function botaoDeAdicionar(comTexto) {
  const item = criar('li', 'na-foto__mais');
  const botao = criar('button', 'na-foto na-foto--adicionar');
  botao.type = 'button';
  botao.dataset.adicionar = '';
  const sinal = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sinal.setAttribute('viewBox', '0 0 24 24');
  sinal.setAttribute('aria-hidden', 'true');
  const traco = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  traco.setAttribute('d', 'M12 5v14M5 12h14');
  sinal.append(traco);
  botao.append(sinal);
  if (comTexto) botao.append(criar('span', null, 'Adicionar pessoa'));
  else {
    botao.setAttribute('aria-label', 'Adicionar pessoa');
    botao.title = 'Adicionar pessoa';
  }
  item.append(botao);
  return item;
}

async function abrirMarcacao() {
  const foto = fotoNoVisor;
  if (!foto) return;
  const vez = { foto };
  marcando = vez;
  $('marcar-erro').textContent = '';
  $('marcar-continuar').disabled = true;
  abrirDialogo($('marcar'));
  $('marcar-titulo').focus({ preventScroll: true });
  const vale = () => marcando === vez && $('marcar').open;
  try {
    const preparo = acervo.preparar();
    await marcador.carregar(foto.miniatura ? deps.enderecoDaMiniatura(foto.miniatura) : null, deps.enderecoDoOriginal(foto), vale);
    await preparo;
    if (vale()) $('marcar-continuar').disabled = false;
  } catch (erro) {
    console.error(erro);
    if (!vale()) return;
    $('marcar-lendo').hidden = true;
    $('marcar-erro').textContent = 'Não deu para abrir a foto. Feche e tente de novo.';
  }
}

async function continuarMarcacao() {
  const { foto } = marcando;
  const feita = marcador.marca();
  if (!feita) return;
  const repetido = acervo.rostosDaFoto(foto.sha).find((rosto) => logica.mesmoLugar(rosto.caixa, feita.caixa));
  const dona = repetido && acervo.estado().pessoas.find((pessoa) => pessoa.rostos[repetido.id]);
  if (dona) {
    $('marcar-erro').textContent = `Este rosto já está em ${nomeDe(dona)}. Para mudar, abra ${nomeDe(dona)} e use Separar rostos.`;
    return;
  }
  const rosto = `${foto.sha.slice(0, 12)}-m${logica.novoId().slice(2)}`;
  Object.assign(marcando, feita, { rosto });
  const previa = $('quem-rosto').getContext('2d');
  previa.drawImage(marcador.lupa(), 0, 0);
  await fecharDialogo($('marcar'), { mantem: true });
  abrirNome();
}

const jaNaFoto = (pessoa) => acervo.rostosDaFoto(marcando.foto.sha).some((rosto) => pessoa.rostos[rosto.id]);

async function salvarMarcado(nome) {
  const { foto, caixa, tamanho, rosto } = marcando;
  const existente = pessoaDeMesmoNome();
  if (existente && jaNaFoto(existente)) {
    erroNoCampo('quem-nome', `${nomeDe(existente)} já está nesta foto.`);
    $('quem-nome').focus();
    return;
  }
  await fecharDialogo($('quem'));
  await mudar(
    [{ tipo: 'marcar', rosto, foto: foto.sha, tamanho, caixa, pessoa: existente?.id ?? logica.novoId(), referencia: existente?.capa?.rosto, nome }],
    `${existente ? nomeDe(existente) : nome} entrou nesta foto.`,
  );
  descreverMarcado(foto, rosto, caixa).catch((erro) => console.error(erro));
}

async function descreverMarcado(foto, rosto, caixa) {
  const vetor = await deps.descrever(await deps.original(foto), caixa);
  if (!vetor) return;
  await acervo.completar({ tipo: 'vetor', rosto, vetor: vetorParaTexto(vetor) });
  perguntas = null;
}

const ROSTOS_ADIANTADOS = 4;
const ESPERA_PARA_ADIANTAR = 600;

async function rostoGrandeDe(id) {
  await acervo.preparar();
  const pessoa = acervo.acharPessoa(id);
  const rosto = pessoa && acervo.rostoPrincipal(pessoa);
  if (!rosto) return null;
  const chave = `grande:${rosto.id}`;
  if (virou(chave, rosto.id)) esquecerRecortes([rosto.id]);
  if (!enderecos.has(chave)) {
    const espera = guardarEndereco(chave, rosto.id, deps.rostoGrande(rosto, acervo.posicaoDoRosto(rosto.id)));
    espera.catch((erro) => {
      console.error(erro);
      enderecos.delete(chave);
    });
  }
  return enderecos.get(chave);
}

async function adiantarRostos(foto, pessoas) {
  await new Promise((pronto) => setTimeout(pronto, ESPERA_PARA_ADIANTAR));
  if (fotoNoVisor !== foto || semMovimento.matches || navigator.connection?.saveData) return;
  await acervo.preparar();
  for (const pessoa of pessoas.slice(0, ROSTOS_ADIANTADOS)) {
    if (fotoNoVisor !== foto) return;
    await rostoGrandeDe(pessoa.id).catch(() => {});
  }
}

function etiquetaDa(pessoa) {
  const item = criar('li');
  const botao = criar('button', 'na-foto');
  botao.type = 'button';
  botao.dataset.pessoa = pessoa.id;
  botao.title = `Ver as fotos de ${nomeDe(pessoa)}`;
  botao.append(imagemDa(pessoa), criar('span', 'na-foto__nome', nomeDe(pessoa)));
  item.append(botao);
  return item;
}

export function fotosNaTela() {
  const pessoa = pessoaAberta();
  return pessoa ? [...new Set(rostosEmOrdem(pessoa).map((rosto) => rosto.foto.id))] : null;
}

const LIMITE_DA_CAPA = 250;

export async function capaPronta() {
  const imagem = $('pessoa-capa').querySelector('img');
  if (!imagem?.src) return;
  await Promise.race([imagem.decode().catch(() => {}), new Promise((pronto) => setTimeout(pronto, LIMITE_DA_CAPA))]);
}

const ESPERAS_DO_TOPO = [0, 80, 200, 400];
const GESTOS_DE_ROLAGEM = ['touchstart', 'wheel', 'keydown', 'pointerdown'];

export const mostrarComecoDaPessoa = () => rostinhos.irAoInicio();

export function irParaOTopo() {
  const rota = location.hash;
  const relogios = ESPERAS_DO_TOPO.map((espera) => setTimeout(protegido(() => {
    if (location.hash !== rota || scrollY === 0) return;
    scrollTo(0, 0);
    avisarSalto(ESPERA_DA_TROCA);
  }), espera));
  const parar = () => {
    for (const espera of relogios) clearTimeout(espera);
    for (const gesto of GESTOS_DE_ROLAGEM) removeEventListener(gesto, parar);
  };
  for (const gesto of GESTOS_DE_ROLAGEM) addEventListener(gesto, parar, { passive: true });
  setTimeout(parar, ESPERAS_DO_TOPO.at(-1) + 50);
}

export function desenhar() {
  if (!naRota()) {
    if (parteAtual) papel.fechar();
    parteAtual = null;
    return;
  }
  const pessoa = carregada() ? pessoaAberta() : null;
  const parte = pessoa ? 'pessoas-uma' : carregada() && location.hash === ROTA_DAS_DUVIDAS ? 'pessoas-duvidas' : 'pessoas-lista';
  const chave = `${parte} ${pessoa?.id ?? ''}`;
  const mesmaParte = parteAtual === chave;
  const antes = mesmaParte ? posicoes() : new Map();
  const voltarAoLugar = mesmaParte && pessoa ? rostinhos.guardarLugar() : () => {};
  if (!mesmaParte) {
    perguntaMantida = null;
    avisoDaDuvida = '';
  }
  if (pessoa) desenharPessoa(pessoa);
  else papel.fechar();
  if (parte === 'pessoas-lista') desenharLista();
  else if (!pessoa) desenharDuvida();
  for (const nome of PARTES) $(nome).hidden = nome !== parte;
  if (pessoa) {
    papel.desenhar(pessoa);
    rostinhos.ajustar();
    voltarAoLugar();
    barraDeAnos.atualizar();
  } else rostinhos.limpar();
  if (mesmaParte) {
    deslizar(antes);
    return;
  }
  parteAtual = chave;
  const naLista = parte === 'pessoas-lista';
  requestAnimationFrame(() => {
    scrollTo(0, naLista ? rolagemDaLista : 0);
    avisarSalto(ESPERA_DA_TROCA);
  });
  (pessoa ? $('pessoa-nome') : naLista ? $('pessoas-titulo') : tituloDaDuvida()).focus({ preventScroll: true });
  if (document.documentElement.classList.contains('levando-rosto')) return;
  animarOQueAparece($(parte), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: CURVA });
}

export async function aprontar() {
  if (pronta) return;
  falhou = false;
  try {
    await analise.carregar();
    await acervo.preparar();
    await acervo.aplicarRespostas();
    pronta = true;
    semBase = !temPessoas();
    perguntas = null;
  } catch (erro) {
    console.error(erro);
    falhou = true;
  }
}

export async function abrir() {
  if (!pronta) falhou = false;
  desenhar();
  if (!pronta) {
    await aprontar();
    desenhar();
  }
  if (!pronta) return;
  await conferirRepositorio();
  await retomarAnalise();
}

async function conferirRepositorio() {
  if (Date.now() - conferidaEm < TEMPO_ENTRE_CONFERENCIAS) return;
  conferidaEm = Date.now();
  const minha = visita;
  const primeira = semBase;
  let aviso = null;
  if (primeira) {
    buscaFalhou = false;
    desenhar();
  } else {
    aviso = setTimeout(protegido(() => mostrarAtualizando(true)), ESPERA_DO_ATUALIZANDO);
  }
  try {
    const mudou = await acervo.sincronizar(primeira ? roda.andar : undefined);
    if (minha !== visita) return;
    if (primeira) {
      await terminarBusca(minha);
      return;
    }
    if (!mudou) return;
    perguntas = null;
    desenharQuandoDer();
  } catch (erro) {
    console.error(erro);
    if (minha !== visita) return;
    conferidaEm = 0;
    if (!primeira || !semBase) return;
    buscaFalhou = true;
    desenhar();
  } finally {
    clearTimeout(aviso);
    if (!primeira) mostrarAtualizando(false);
  }
}

function mostrarAtualizando(sim) {
  $('pessoas-atualizando').textContent = sim ? 'Atualizando...' : '';
}

async function terminarBusca(minha) {
  if (acervo.estado().pessoas.some((pessoa) => fotosDe(pessoa) > 0) && naRota() && !document.hidden && !deps.visorAberto()) await roda.concluir();
  if (minha !== visita) return;
  semBase = false;
  perguntas = null;
  desenhar();
  if (naRota()) roda.voarPara([...$('pessoas-grade').children, ...$('pessoas-sem-nome').children]);
}

function desenharQuandoDer() {
  clearTimeout(desenhoAdiado);
  if (!naRota() || !carregada()) return;
  if (ocupada()) desenhoAdiado = setTimeout(protegido(desenharQuandoDer), 1000);
  else desenhar();
}

function intocaveis() {
  const ids = [pessoaAberta()?.id];
  if (location.hash === ROTA_DAS_DUVIDAS && perguntaAberta) ids.push(perguntaAberta.a, perguntaAberta.b);
  return new Set(ids.filter(Boolean));
}

const ocupada = () => respondendo || salvando || papel.ajustando() || deps.visorAberto() || $('duvida-par').classList.contains('arrastando') || Boolean(document.querySelector('dialog[open]'));

async function juntarNovos() {
  const agrupou = await acervo.agruparNovos(intocaveis());
  const mudou = (await acervo.aplicarRespostas()) > 0 || agrupou;
  if (mudou) perguntas = null;
  if (naRota() && parteAtual?.startsWith('pessoas-lista') && !ocupada()) desenhar();
}

async function alternarAnalise() {
  if (analise.situacao.fase !== 'parada') {
    const parou = analise.pausar();
    desenharAnalise();
    await parou;
    return;
  }
  await comecarAnalise();
}

function faltaTerminar() {
  return fotosDaFila([...analise.naPrimeira(), ...analise.naSegunda()]).length > 0 || acervo.semLeitura().length > 0;
}

async function retomarAnalise() {
  clearTimeout(relogioDaAnalise);
  if (!podeComecarSozinha()) return;
  if (analise.interrompida() && !analise.daVez() && faltaTerminar()) {
    await comecarAnalise({ sozinha: true });
    return;
  }
  if (deps.fimDoEnvio() || !(await deps.leitorBaixado())) return;
  await conferirRepositorio();
  if (conferidaEm === 0 || !podeComecarSozinha()) return;
  const daVez = [...new Set([...(analise.daVez() ?? []), ...acervo.semNenhumaLeitura().map(({ sha }) => sha), ...analise.naSegunda()])];
  await comecarAnalise({ sozinha: true, daVez, proxima: restoDaVez(daVez) });
}

const podeComecarSozinha = () => carregada() && naRota() && analise.situacao.fase === 'parada' && !analise.pausadaPelaPessoa();

export async function analisarNovas(shas) {
  if (analise.situacao.fase !== 'parada') return;
  await aprontar();
  if (!carregada() || analise.pausadaPelaPessoa() || (analise.interrompida() && !analise.daVez())) return;
  if (!(await deps.leitorBaixado())) return;
  await conferirRepositorio();
  const daVez = new Set([...(analise.interrompida() ? analise.daVez() : []), ...shas]);
  if (analise.situacao.fase !== 'parada') return;
  await comecarAnalise({ sozinha: true, daVez: [...daVez], proxima: restoDaVez(daVez) });
}

export const jaLidas = (shas) => carregada() && analise.situacao.fase === 'parada' && restoDaVez(shas).lista.length === 0;

function tentarMaisTarde() {
  clearTimeout(relogioDaAnalise);
  if (analise.situacao.semRede) relogioDaAnalise = setTimeout(protegido(retomarAnalise), ESPERA_DA_REDE);
}

function subirAnalise() {
  subidaEm = Date.now();
  acervo.subirAnalise().catch((erro) => console.error(erro));
}

async function comecarAnalise({ sozinha = false, daVez = null, proxima = proximaAnalise() } = {}) {
  const { lista, etapa, falhas } = proxima;
  if (lista.length === 0) return;
  subidaEm = Date.now();
  if (falhas) await acervo.esquecerFalhas();
  const andamento = analise.comecar(lista, {
    ...deps,
    aoAndar: () => {
      if (naRota()) desenharAnalise();
    },
    aoLer: acervo.incluirLeitura,
    aoVerPosicoes,
    fotoPorSha: acervo.fotoPorSha,
    semLeitura: acervo.semLeitura,
    aoJuntar: async () => {
      await juntarNovos();
      if (Date.now() - subidaEm > TEMPO_ENTRE_SUBIDAS) subirAnalise();
    },
    aoAcabarPrimeira: subirAnalise,
    aoTerminar: async () => {
      tentarMaisTarde();
      deps.salvarGiros();
      if (falhas) falhasTentadas = acervo.queFalharam().length;
      if (pronta) {
        await juntarNovos();
        adiantarDuvidas();
      }
      desenharAnalise();
      subirAnalise();
    },
  }, { etapa, sozinha, daVez });
  desenharAnalise();
  await andamento;
}

async function prepararProxima() {
  const proxima = filaDeDuvidas()[0];
  if (!proxima) return;
  const capas = [proxima.a, proxima.b].map((id) => acervo.acharPessoa(id)?.capa?.rosto).filter(Boolean);
  await Promise.race([Promise.all(capas.map(adiantarRosto)), new Promise((pronto) => setTimeout(pronto, MAIOR_ESPERA_DO_ROSTO))]);
}

async function guardarResposta(pergunta, resposta, nomeacao) {
  const [uma, outra] = [acervo.acharPessoa(pergunta.a), acervo.acharPessoa(pergunta.b)];
  const aviso = nomeacao?.aviso ?? (uma && outra ? `${nomeDe(uma)} e ${nomeDe(outra)}: ${TEXTOS_DA_RESPOSTA[resposta]}.` : '');
  if (uma && outra) {
    const ganhou = nomeacao?.entrou ?? (resposta === 'mesma' ? uma.id : null);
    const antes = ganhou ? fotosDe(acervo.acharPessoa(ganhou)) : 0;
    await acervo.responder(uma, outra, resposta, nomeacao?.junto);
    acervo.lembrarPergunta(pergunta, { respondidas, encerradas });
    const feita = { resposta, quem: uma.id, ganhou, fotos: ganhou ? fotosDe(acervo.acharPessoa(ganhou)) - antes : 0, batizada: nomeacao?.batizada ?? null };
    respondidas = encerradas ? [feita] : [...respondidas, feita];
    encerradas = false;
  }
  perguntas = null;
  await prepararProxima();
  return () => {
    avisoDaDuvida = aviso;
    desenhar();
    if (uma && outra) atualizarNaFoto();
  };
}

function parMuitoDiferente({ a, b }) {
  const [uma, outra] = [acervo.acharPessoa(a), acervo.acharPessoa(b)];
  return uma && outra && logica.muitoDiferentes(uma, [outra], acervo.rostos()).length > 0 ? [uma, outra] : null;
}

const mesmoPar = (x, y) => logica.chaveDoPar(x.a, x.b) === logica.chaveDoPar(y.a, y.b);

async function responder(resposta, gesto, nomeacao) {
  const pergunta = perguntaAberta;
  const par = $('duvida-par');
  if (respondendo || (salvando && !nomeacao) || !pergunta || (gesto && !mesmoPar(gesto.alvo, pergunta))) {
    gesto?.voltar();
    return;
  }
  let sair = gesto?.sair ?? (() => sairDoPar(par, resposta));
  const diferente = resposta === 'mesma' && !nomeacao ? parMuitoDiferente(pergunta) : null;
  if (diferente) {
    gesto?.voltar();
    if (!(await podeJuntar(diferente[0], [diferente[1]]))) return;
    if (respondendo || salvando || !pronta || location.hash !== ROTA_DAS_DUVIDAS || perguntaAberta !== pergunta) return;
    sair = () => sairDoPar(par, resposta);
  }
  respondendo = true;
  fecharRecado().catch((erro) => console.error(erro));
  perguntaMantida = null;
  const focado = document.activeElement;
  const botoes = [...botoesDe('duvida-botoes'), ...botoesDe('duvida-par'), $('duvida-corrigir'), $('duvida-desfazer')];
  for (const botao of botoes) botao.disabled = true;
  let espera = null;
  const saiu = sair().then(() => {
    espera = setTimeout(() => esperarNoPar(par), ESPERA_PARA_AVISAR);
  });
  try {
    const [pintar] = await Promise.all([guardarResposta(pergunta, resposta, nomeacao), saiu]);
    clearTimeout(espera);
    pintar();
  } catch (erro) {
    await saiu;
    clearTimeout(espera);
    desenharDuvida();
    throw erro;
  } finally {
    respondendo = false;
    for (const botao of botoes) botao.disabled = false;
    acertarDesfazer();
    entrarNoPar(par);
    if (!perguntaAberta || nomeacao) tituloDaDuvida().focus({ preventScroll: true });
    else if (botoes.includes(focado) && focado.isConnected) focado.focus({ preventScroll: true });
  }
}

async function desfazerNaDuvida() {
  const pergunta = acervo.perguntaAnterior();
  if (respondendo || !pergunta) return;
  const noFim = !perguntaAberta;
  await comTrava([$('duvida-desfazer'), $('duvida-fim-desfazer'), ...botoesDe('corrigir')], async () => {
    const { placar } = acervo.ultimaMudanca();
    await acervo.desfazer();
    ({ respondidas, encerradas } = placar);
    perguntas = null;
    perguntaMantida = pergunta;
    avisoDaDuvida = 'Desfeito.';
    desenhar();
    atualizarNaFoto();
    await fecharRecado();
  });
  acertarDesfazer();
  entrarNoPar($('duvida-par'));
  if (noFim) tituloDaDuvida().focus({ preventScroll: true });
}

function nomearNaDuvida(id) {
  if (respondendo || salvando || !perguntaAberta) return;
  const { a, b } = perguntaAberta;
  nomeando = { pessoa: id, outra: id === a ? b : a };
  abrirNome();
}

async function desenharRostoDoNome(rosto) {
  const tela = $('quem-rosto');
  const pincel = tela.getContext('2d');
  pincel.clearRect(0, 0, tela.width, tela.height);
  if (!rosto) return;
  const recorte = await createImageBitmap(await acervo.recorteDe(rosto));
  if (nomeando && acervo.acharPessoa(nomeando.pessoa)?.capa?.rosto === rosto) pincel.drawImage(recorte, 0, 0, tela.width, tela.height);
  recorte.close();
}

async function salvarNomeNaDuvida(nome) {
  const alvo = nomeando;
  const pessoa = acervo.acharPessoa(alvo.pessoa);
  const outra = acervo.acharPessoa(alvo.outra);
  const igual = pessoaDeMesmoNome();
  await fecharDialogo($('quem'));
  if (!pessoa || !outra) {
    perguntas = null;
    desenhar();
    return;
  }
  if (igual && !(await podeJuntar(igual, [pessoa]))) {
    if (!pronta || location.hash !== ROTA_DAS_DUVIDAS) return;
    nomeando = alvo;
    abrirDialogo($('quem'));
    return;
  }
  if (igual === outra) {
    await responder('mesma', null, {});
    return;
  }
  const antes = nomeDe(pessoa);
  await responder('diferentes', null, igual
    ? { junto: [parDe(igual, pessoa)], entrou: igual.id, aviso: `${antes} entrou em ${igual.nome}. ${nomeDe(outra)} é outra pessoa.` }
    : { junto: [{ tipo: 'nomear', pessoa: pessoa.id, rosto: pessoa.capa?.rosto, nome, nascimento: pessoa.nascimento ?? null }], batizada: pessoa.id, aviso: `${antes} agora é ${nome}. ${nomeDe(outra)} é outra pessoa.` });
}

function teclaNaDuvida(evento) {
  if (!pronta || location.hash !== ROTA_DAS_DUVIDAS) return;
  if (evento.target !== document.body && !$('pessoas-duvidas').contains(evento.target)) return;
  if (evento.target.closest('input, textarea') || document.querySelector('dialog[open]')) return;
  if (evento.repeat && evento.key === 'Enter' && $('duvida-botoes').contains(evento.target)) {
    evento.preventDefault();
    return;
  }
  if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'z') {
    evento.preventDefault();
    evento.stopPropagation();
    return evento.repeat ? undefined : desfazerNaDuvida();
  }
  const resposta = TECLAS_DA_DUVIDA[evento.key];
  if (!resposta || evento.ctrlKey || evento.metaKey || evento.altKey || evento.shiftKey) return;
  evento.preventDefault();
  evento.stopPropagation();
  return evento.repeat ? undefined : responder(resposta);
}

let nomeAoAbrir = '';

const celular = matchMedia('(max-width: 560px)');
const abreEmFolha = (dialogo) => celular.matches && dialogo.classList.contains('dialogo--folha');

const FOLGA_NA_FOLHA = 8;
const MENOR_TECLADO = 120;
let telaSemTeclado = { largura: 0, altura: 0 };

function mostrarCampoEmFoco(dialogo) {
  const campo = document.activeElement;
  if (!campo?.matches('input') || !dialogo.contains(campo)) return;
  const doCampo = campo.getBoundingClientRect();
  const topo = (campo.labels?.[0] ?? campo).getBoundingClientRect().top - dialogo.getBoundingClientRect().top - FOLGA_NA_FOLHA;
  const base = doCampo.bottom + FOLGA_NA_FOLHA - dialogo.querySelector('.dialogo__acoes').getBoundingClientRect().top;
  if (topo < 0) dialogo.scrollTop += topo;
  else if (base > 0) dialogo.scrollTop += Math.min(base, topo);
}

function acompanharTeclado() {
  if (!window.visualViewport) return;
  const { width, height, offsetTop, scale } = visualViewport;
  const ampliada = scale > 1.01;
  if (!ampliada) {
    const largura = Math.round(width);
    telaSemTeclado = { largura, altura: largura === telaSemTeclado.largura ? Math.max(telaSemTeclado.altura, height) : height };
  }
  const comTeclado = !ampliada && telaSemTeclado.altura - height > MENOR_TECLADO;
  for (const id of ['quem', 'escolha']) {
    const dialogo = $(id);
    dialogo.classList.toggle('dialogo--com-teclado', comTeclado);
    if (ampliada) {
      dialogo.style.removeProperty('--folha-base');
      dialogo.style.removeProperty('--folha-altura');
    } else {
      dialogo.style.setProperty('--folha-base', `${offsetTop + height}px`);
      dialogo.style.setProperty('--folha-altura', `${height}px`);
    }
    if (comTeclado && dialogo.open && abreEmFolha(dialogo)) mostrarCampoEmFoco(dialogo);
  }
}

const comVoltar = (dialogo) => dialogo.id === 'corrigir' || (dialogo.id === 'quem' && nomeando !== null);

function sairDoHistorico() {
  if (!history.state?.folha) return Promise.resolve();
  return new Promise((pronto) => {
    const limite = setTimeout(pronto, ESPERA_DO_VOLTAR);
    addEventListener('popstate', () => {
      clearTimeout(limite);
      pronto();
    }, { once: true });
    history.back();
  });
}

function abrirDialogo(dialogo) {
  acompanharTeclado();
  if (comVoltar(dialogo)) history.pushState({ folha: true }, '');
  dialogo.showModal();
  if (abreEmFolha(dialogo)) {
    animar(dialogo, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 400);
    return;
  }
  animar(dialogo, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260);
}

async function fecharDialogo(dialogo, { mantem = false, de = 0 } = {}) {
  if (!dialogo.open || dialogo.dataset.fechando) return;
  if (dialogo.id === 'marcar' && !mantem) marcando = null;
  dialogo.dataset.fechando = 'sim';
  const saida = abreEmFolha(dialogo) ? [{ transform: `translateY(${de}px)` }, { transform: 'translateY(100%)' }] : [{ opacity: 1 }, { opacity: 0, transform: 'translateY(16px)' }];
  await animar(dialogo, saida, abreEmFolha(dialogo) ? 240 : 160, 'ease-in');
  delete dialogo.dataset.fechando;
  dialogo.style.transform = '';
  dialogo.close();
  await sairDoHistorico();
  if (dialogo.id === 'marcar') marcador.limpar();
}

const pessoaDoNome = () => (marcando ? null : nomeando ? acervo.acharPessoa(nomeando.pessoa) : pessoaAberta());
const outrasComNome = () => acervo.estado().pessoas.filter((pessoa) => pessoa.nome && pessoa !== pessoaDoNome());

function pessoaDeMesmoNome() {
  const nome = $('quem-nome').value;
  if (!nome.trim()) return null;
  const candidatas = marcando ? acervo.estado().pessoas.filter((pessoa) => pessoa.nome || pessoa.numero) : outrasComNome();
  return candidatas.find((pessoa) => logica.mesmoNome(nomeDe(pessoa), nome)) ?? null;
}

let sugeridas = [];

const podeSugerir = () => outrasComNome().filter((pessoa) => (!marcando || !jaNaFoto(pessoa)) && pessoa.id !== nomeando?.outra);

function sugestoesPara(busca) {
  const procurado = logica.semAcento(busca);
  const comeca = (pessoa) => logica.semAcento(pessoa.nome).startsWith(procurado);
  const combina = (pessoa) => comeca(pessoa) || logica.semAcento(pessoa.nome).includes(` ${procurado}`);
  return podeSugerir()
    .filter(combina)
    .sort((a, b) => comeca(b) - comeca(a) || fotosDe(b) - fotosDe(a) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

function sugestao(pessoa) {
  const item = criar('li', 'quem__opcao');
  item.id = `quem-opcao-${pessoa.id}`;
  item.dataset.sugerida = pessoa.id;
  item.setAttribute('role', 'option');
  const texto = criar('span', 'quem__texto');
  texto.append(criar('span', 'quem__nome', pessoa.nome), criar('span', 'texto-suave texto-pequeno', contar(fotosDe(pessoa), 'foto', 'fotos')));
  item.append(texto, imagemDa(pessoa));
  return item;
}

function desenharSugestoes(busca) {
  const antes = new Set(sugeridas.map(({ id }) => id));
  sugeridas = sugestoesPara(busca);
  $('quem-lista').replaceChildren(...sugeridas.map(sugestao));
  $('quem-lista').hidden = sugeridas.length === 0;
  $('quem-lista').scrollTop = 0;
  $('quem-ninguem').hidden = sugeridas.length > 0 || Boolean(pessoaDeMesmoNome());
  $('quem-nome').setAttribute('aria-expanded', String(sugeridas.length > 0));
  if (antes.size > 0) for (const item of $('quem-lista').children) if (!antes.has(item.dataset.sugerida)) animar(item, [{ opacity: 0 }, { opacity: 1 }], 180, 'ease');
  marcarSugestao();
  $('quem-sugestoes').hidden = sugeridas.length === 0 && ($('quem-ninguem').hidden || podeSugerir().length === 0);
  $('quem-sugestoes').style.setProperty('--linhas', Math.min(sugeridas.length, 3));
  $('quem-sugestoes').classList.toggle('quem__sugestoes--vazia', sugeridas.length === 0);
}

function prenderNoAlto(dialogo) {
  dialogo.style.marginTop = '';
  if (abreEmFolha(dialogo)) return;
  dialogo.style.marginTop = `${dialogo.offsetTop}px`;
}

function marcarSugestao() {
  const igual = pessoaDeMesmoNome();
  let marcada = null;
  for (const item of $('quem-lista').children) {
    const esta = item.dataset.sugerida === igual?.id;
    item.setAttribute('aria-selected', String(esta));
    if (esta) marcada = item;
  }
  if (marcada) $('quem-nome').setAttribute('aria-activedescendant', marcada.id);
  else $('quem-nome').removeAttribute('aria-activedescendant');
  return marcada;
}

function escolherSugestao(pessoa) {
  const campo = $('quem-nome');
  campo.value = pessoa.nome;
  campo.setSelectionRange(pessoa.nome.length, pessoa.nome.length);
  conferirNome();
  marcarSugestao()?.scrollIntoView({ block: 'nearest' });
}

function andarNasSugestoes(evento) {
  const passo = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
  if (!passo || evento.isComposing || sugeridas.length === 0) return;
  evento.preventDefault();
  const atual = sugeridas.indexOf(pessoaDeMesmoNome());
  const proxima = atual < 0 ? (passo > 0 ? 0 : sugeridas.length - 1) : (atual + passo + sugeridas.length) % sugeridas.length;
  escolherSugestao(sugeridas[proxima]);
}

function digitouNome(evento) {
  const campo = $('quem-nome');
  const digitado = campo.value;
  const completa = evento.inputType === 'insertText' && !evento.isComposing && digitado.trim() && campo.selectionEnd === digitado.length;
  const achada = completa && sugestoesPara(digitado.trim()).find((pessoa) => pessoa.nome.length > digitado.length && logica.mesmoNome(pessoa.nome.slice(0, digitado.length), digitado));
  if (achada) {
    campo.value = achada.nome;
    campo.setSelectionRange(digitado.length, achada.nome.length);
  }
  conferirNome();
  desenharSugestoes(digitado.trim());
}

function erroNoCampo(campo, texto) {
  $(`${campo}-erro`).textContent = texto;
  $(`${campo}-erro`).hidden = !texto;
  if (texto) $(campo).setAttribute('aria-invalid', 'true');
  else $(campo).removeAttribute('aria-invalid');
}

function conferirNome() {
  const igual = pessoaDeMesmoNome();
  if (marcando) {
    $('quem-igual').textContent = igual ? `Entra em ${nomeDe(igual)}, com ${contar(fotosDe(igual), 'foto', 'fotos')}.` : '';
    $('quem-salvar').textContent = 'Adicionar';
    if ($('quem-nome').value.trim()) erroNoCampo('quem-nome', '');
    return;
  }
  if (nomeando && (!igual || igual.id === nomeando.outra)) {
    $('quem-igual').textContent = igual ? `${igual.nome} é a pessoa ao lado. As duas viram uma pessoa só.` : `Ao salvar, ${nomeDe(acervo.acharPessoa(nomeando.outra))} fica como outra pessoa.`;
    $('quem-salvar').textContent = igual ? `Juntar com ${igual.nome}` : 'Salvar';
    if ($('quem-nome').value.trim()) erroNoCampo('quem-nome', '');
    return;
  }
  $('quem-igual').textContent = igual ? `Já existe ${igual.nome}, com ${contar(fotosDe(igual), 'foto', 'fotos')}. As duas viram uma pessoa só.` : '';
  $('quem-salvar').textContent = igual ? `Juntar com ${igual.nome}` : 'Salvar';
  if ($('quem-nome').value.trim()) erroNoCampo('quem-nome', '');
}

function abrirNome() {
  const pessoa = pessoaDoNome();
  $('quem-titulo').textContent = pessoa?.nome ? 'Editar nome' : 'Quem é?';
  $('quem-rosto').hidden = !marcando && !nomeando;
  $('quem-do-ano').hidden = Boolean(marcando || nomeando);
  if (nomeando) desenharRostoDoNome(pessoa?.capa?.rosto).catch((erro) => console.error(erro));
  $('quem-nome').value = pessoa?.nome ?? '';
  $('quem-ano').value = pessoa?.nascimento ?? '';
  nomeAoAbrir = $('quem-nome').value;
  erroNoCampo('quem-nome', '');
  erroNoCampo('quem-ano', '');
  conferirNome();
  sugeridas = [];
  desenharSugestoes('');
  $('quem').style.marginTop = '';
  abrirDialogo($('quem'));
  prenderNoAlto($('quem'));
}

const parDe = (fica, sai) => ({ tipo: 'juntar', a: fica.id, b: sai.id, rosto_a: fica.capa?.rosto, rosto_b: sai.capa?.rosto });

function retratoDa(pessoa) {
  const lado = criar('div', 'alerta__pessoa');
  const capa = imagemDa(pessoa, '');
  capa.classList.add('alerta__rosto');
  lado.append(capa, criar('p', 'alerta__nome', nomeDe(pessoa)));
  return lado;
}

function textoDosDiferentes(fica, diferentes) {
  if (diferentes.length > 1) return `Não se parecem com ${nomeDe(fica)}. Confira antes de juntar.`;
  const juntas = logica.fotosJuntas(logica.perfilDe(fica, acervo.rostos()), logica.perfilDe(diferentes[0], acervo.rostos()));
  if (juntas > 0) return `Aparecem juntos em ${contar(juntas, 'foto', 'fotos')}. Devem ser duas pessoas.`;
  return 'Só junte se for a mesma pessoa em outra idade.';
}

async function podeJuntar(fica, saem) {
  const diferentes = logica.muitoDiferentes(fica, saem, acervo.rostos());
  if (diferentes.length === 0) return true;
  const varias = diferentes.length > 1;
  const resto = diferentes.length - ROSTOS_NO_AVISO;
  $('diferentes-titulo').textContent = varias ? `${diferentes.length} pessoas são bem diferentes` : 'Os rostos são bem diferentes';
  $('diferentes-texto').textContent = textoDosDiferentes(fica, diferentes);
  $('diferentes-rostos').classList.toggle('alerta__rostos--varios', varias);
  $('diferentes-rostos').replaceChildren(...(varias ? diferentes.slice(0, ROSTOS_NO_AVISO) : [diferentes[0], fica]).map(retratoDa));
  if (resto > 0) $('diferentes-rostos').append(criar('p', 'alerta__resto texto-suave', `E mais ${resto}`));
  const resposta = new Promise((resolver) => (aoConferirDiferentes = resolver));
  abrirDialogo($('diferentes'));
  $('diferentes-voltar').focus({ preventScroll: true });
  return resposta;
}

function voltarParaALista(id) {
  if (abertaPelaLista === id) history.back();
  else location.replace(ROTA);
  abertaPelaLista = null;
}

async function juntarEm(fica, saem, { antes = [], voltarPara } = {}) {
  if (saem.length === 0) return;
  const rota = location.hash;
  const naTela = pessoaAberta();
  const voltaParaALista = Boolean(naTela) && !naTela.nome;
  if (!(await podeJuntar(fica, saem))) {
    if (pronta && location.hash === rota) abrirDialogo(voltarPara);
    return;
  }
  await mudar([...antes, ...saem.map((sai) => parDe(fica, sai))], `Tudo junto em ${nomeDe(fica)}.`);
  if (location.hash !== rota) return;
  if (voltaParaALista) voltarParaALista(naTela.id);
  else if (saem.some(({ id }) => id === idDaRota())) location.replace(`${ROTA}/${fica.id}`);
}

async function salvarNome() {
  const nome = $('quem-nome').value.trim();
  const texto = $('quem-ano').value.trim();
  const ano = Number(texto);
  const anoRuim = texto !== '' && !(/^\d{4}$/.test(texto) && ano >= 1900 && ano <= new Date().getFullYear());
  erroNoCampo('quem-nome', nome ? '' : 'Escreva um nome ou apelido.');
  erroNoCampo('quem-ano', anoRuim ? 'Escreva o ano com 4 números, como 1998.' : '');
  if (!nome || anoRuim) {
    $(nome ? 'quem-ano' : 'quem-nome').focus();
    return;
  }
  if (marcando) {
    await salvarMarcado(nome);
    return;
  }
  if (nomeando) {
    await salvarNomeNaDuvida(nome);
    return;
  }
  const pessoa = pessoaAberta();
  const igual = pessoaDeMesmoNome();
  await fecharDialogo($('quem'));
  if (igual) {
    const comAno = texto && !igual.nascimento ? [{ tipo: 'nomear', pessoa: igual.id, rosto: igual.capa?.rosto, nome: igual.nome, nascimento: ano }] : [];
    parteAtual = null;
    await juntarEm(igual, [pessoa], { antes: comAno, voltarPara: $('quem') });
    return;
  }
  await mudar([{ tipo: 'nomear', pessoa: pessoa.id, rosto: pessoa.capa?.rosto, nome, nascimento: texto ? ano : null }], 'Nome salvo.');
  if (document.activeElement === document.body || document.activeElement?.hidden) $('pessoa-lapis').focus({ preventScroll: true });
}

const semOpcoes = () => ({ itens: [], elementos: new Map(), criar: null, aoMarcar: () => {} });
let opcoes = semOpcoes();

const marcadosNaEscolha = () => [...opcoes.elementos].filter(([, item]) => item.querySelector('input').checked).map(([valor]) => valor);

function criarOpcao({ valor, rosto, foto, posicao, nome, detalhe }, { varios, marcado }) {
  const item = criar('li');
  const rotulo = criar('label', 'opcao');
  const campo = criar('input', 'so-leitor');
  Object.assign(campo, { type: varios ? 'checkbox' : 'radio', name: 'opcao', value: valor, checked: valor === marcado });
  const imagem = foto ? imagemDaFoto(foto) : imagemDo(rosto);
  if (foto) {
    imagem.alt = `Foto de ${dataDe(foto)}`;
    imagem.style.objectPosition = `50% ${posicao}%`;
  }
  rotulo.append(campo, imagem);
  if (nome) rotulo.append(criar('span', 'opcao__nome', nome));
  if (detalhe) rotulo.append(criar('span', 'texto-suave texto-pequeno', detalhe));
  item.append(rotulo);
  return item;
}

function elementoDaOpcao(item) {
  if (!opcoes.elementos.has(item.valor)) opcoes.elementos.set(item.valor, opcoes.criar(item));
  return opcoes.elementos.get(item.valor);
}

function desenharOpcoes(itens) {
  $('escolha-lista').replaceChildren(...itens.map(elementoDaOpcao));
  $('escolha-lista').scrollTop = 0;
}

function marcarOpcao(valor, marcada) {
  const campo = opcoes.elementos.get(valor)?.querySelector('input');
  if (campo) campo.checked = marcada;
}

function marcarPrimeira(primeira) {
  if (marcadaSozinha) marcarOpcao(marcadaSozinha, false);
  marcadaSozinha = null;
  if (primeira && !elementoDaOpcao(primeira).querySelector('input').checked) {
    marcadaSozinha = primeira.valor;
    marcarOpcao(marcadaSozinha, true);
  }
  $('escolha-erro').textContent = '';
  opcoes.aoMarcar(marcadosNaEscolha());
}

function procurarOpcoes() {
  const procurado = logica.semAcento($('escolha-procurar').value);
  const comeca = ({ nome }) => logica.semAcento(nome).startsWith(procurado);
  const achados = opcoes.itens.filter((item) => comeca(item) || logica.semAcento(item.nome).includes(` ${procurado}`));
  if (procurado) achados.sort((a, b) => comeca(b) - comeca(a));
  const lista = $('escolha-lista');
  const antes = new Map([...lista.children].map((item) => [item, item.getBoundingClientRect()]));
  desenharOpcoes(achados.slice(0, ITENS_NA_ESCOLHA));
  marcarPrimeira(procurado ? achados[0] : null);
  $('escolha-ninguem').textContent = achados.length > 0 ? '' : 'Nenhuma pessoa com esse nome.';
  if (semMovimento.matches) return;
  const area = lista.getBoundingClientRect();
  const posicoesNovas = [...lista.children].map((item) => [item, item.getBoundingClientRect()]).filter(([, caixa]) => caixa.top < area.bottom);
  for (const [item, para] of posicoesNovas) {
    const de = antes.get(item);
    if (!de) animar(item, [{ opacity: 0 }, { opacity: 1 }], 180, 'ease');
    else if (de.top < area.bottom && de.bottom > area.top) animar(item, [{ transform: `translate(${de.left - para.left}px, ${de.top - para.top}px)` }, { transform: 'none' }], 260);
  }
}

function abrirEscolha({ titulo, ajuda, acao, varios = false, fotos = false, busca = false, itens, marcado = null, vazio, aoMarcar = () => {}, aoConfirmar }) {
  $('escolha-titulo').textContent = titulo;
  $('escolha-ajuda').textContent = ajuda;
  $('escolha-salvar').textContent = acao;
  $('escolha-erro').textContent = '';
  $('escolha-ninguem').textContent = '';
  $('escolha-resumo').textContent = '';
  $('escolha-busca').hidden = !busca;
  $('escolha-procurar').value = '';
  marcadaSozinha = null;
  opcoes = { itens, elementos: new Map(), criar: (item) => criarOpcao(item, { varios, marcado }), aoMarcar };
  $('escolha').classList.toggle('dialogo--busca', busca);
  $('escolha-lista').classList.toggle('opcoes--fotos', fotos);
  aoEscolher = (valores) => (valores.length === 0 ? vazio : aoConfirmar(valores));
  abrirDialogo($('escolha'));
  desenharOpcoes(busca ? itens.slice(0, ITENS_NA_ESCOLHA) : itens);
  $(busca ? 'escolha-procurar' : 'escolha-titulo').focus({ preventScroll: true });
}

const opcaoDoRosto = (rosto) => ({ valor: rosto.id, rosto: rosto.id, detalhe: rosto.foto.dia.slice(0, 4) });

function rostosParaEscolher(pessoa) {
  const umPorFoto = new Map(rostosDe(pessoa).map((rosto) => [rosto.foto.sha, rosto]));
  return [...umPorFoto.values()];
}

function escolherCapa() {
  const pessoa = pessoaAberta();
  abrirEscolha({
    titulo: 'Escolha o rosto',
    ajuda: 'O rosto escolhido não muda quando entrarem fotos novas.',
    acao: 'Usar este rosto',
    itens: rostosEmOrdem(pessoa).map(opcaoDoRosto),
    marcado: pessoa.capa?.rosto,
    vazio: 'Escolha um rosto.',
    aoConfirmar: ([rosto]) => () => mudar([{ tipo: 'capa', pessoa: pessoa.id, rosto }], 'Rosto trocado.'),
  });
}

function escolherSeparados() {
  const pessoa = pessoaAberta();
  const rostos = rostosEmOrdem(pessoa);
  abrirEscolha({
    titulo: 'Separar rostos',
    ajuda: `Marque os rostos que não são de ${nomeDe(pessoa)}. Eles viram outra pessoa, sem nome.`,
    acao: 'Separar',
    varios: true,
    itens: rostos.map(opcaoDoRosto),
    vazio: 'Marque ao menos um rosto.',
    aoConfirmar: (ids) => {
      if (ids.length === rostos.length) return 'Deixe ao menos um rosto sem marcar.';
      return () => mudar([{ tipo: 'separar', pessoa: pessoa.id, rostos: ids, nova: logica.novoId() }], `${contar(ids.length, 'rosto separado', 'rostos separados')}.`);
    },
  });
}

const emLista = (nomes) => new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(nomes);

function quemFica(pessoa, outras) {
  if (pessoa.nome) return pessoa;
  return outras.filter((outra) => outra.nome).sort((a, b) => fotosDe(b) - fotosDe(a))[0] ?? pessoa;
}

function resumoDaJuncao(pessoa, outras) {
  if (outras.length === 0) return '';
  const fica = quemFica(pessoa, outras);
  const saem = [pessoa, ...outras].filter((outra) => outra !== fica);
  const nomes = saem.slice(0, NOMES_NO_RESUMO).map(nomeDe);
  if (saem.length > nomes.length) nomes.push(`mais ${saem.length - nomes.length}`);
  const perdeNome = saem.some((outra) => outra.nome && !logica.mesmoNome(outra.nome, nomeDe(fica)));
  return `${emLista(nomes)} ${saem.length === 1 ? 'entra' : 'entram'} em ${nomeDe(fica)}.${perdeNome ? ` Só o nome ${nomeDe(fica)} continua.` : ''}`;
}

function escolherPessoa() {
  const pessoa = pessoaAberta();
  const perfil = logica.perfilDe(pessoa, acervo.rostos());
  const outras = acervo.estado().pessoas
    .filter((outra) => outra !== pessoa && fotosDe(outra) > 0)
    .map((outra) => ({ outra, dela: logica.perfilDe(outra, acervo.rostos()) }))
    .map((item) => ({ ...item, nota: logica.comparar(perfil.periodos, item.dela.periodos).nota }))
    .sort((a, b) => Boolean(b.outra.nome) - Boolean(a.outra.nome) || b.nota - a.nota);
  const achar = (ids) => ids.map(acervo.acharPessoa).filter(Boolean);
  abrirEscolha({
    titulo: 'Juntar com outras pessoas',
    ajuda: 'Marque uma ou mais. Vale para idades diferentes, como a criança e o adulto. Quem já tem nome vem primeiro.',
    acao: 'Juntar',
    varios: true,
    busca: true,
    itens: outras.map(({ outra, dela }) => ({
      valor: outra.id,
      rosto: outra.capa?.rosto,
      nome: nomeDe(outra),
      detalhe: logica.mesmaFoto(perfil, dela) ? 'aparecem juntas em uma foto' : resumoDe(outra),
    })),
    vazio: 'Marque ao menos uma pessoa.',
    aoMarcar: (ids) => {
      $('escolha-salvar').textContent = ids.length > 1 ? `Juntar ${ids.length}` : 'Juntar';
      $('escolha-resumo').textContent = resumoDaJuncao(pessoa, achar(ids));
    },
    aoConfirmar: (ids) => () => {
      const marcadas = achar(ids);
      const fica = quemFica(pessoa, marcadas);
      return juntarEm(fica, [pessoa, ...marcadas].filter((outra) => outra !== fica), { voltarPara: $('escolha') });
    },
  });
}

async function comTrava(botoes, tarefa) {
  if (salvando) return;
  salvando = true;
  for (const botao of botoes) botao.disabled = true;
  try {
    await tarefa();
  } finally {
    salvando = false;
    for (const botao of botoes) botao.disabled = false;
  }
}

const botoesDe = (id) => [...$(id).querySelectorAll('button')];

const FRACAO_QUE_FECHA = 0.25;
const VELOCIDADE_QUE_FECHA = 0.45;

function ligarPuxar(dialogo, topo) {
  let arraste = null;
  topo.addEventListener('pointerdown', protegido((evento) => {
    if (arraste || salvando || dialogo.dataset.fechando || !abreEmFolha(dialogo)) return;
    arraste = { id: evento.pointerId, y: evento.clientY, dy: 0, antes: evento.clientY, quando: evento.timeStamp, velocidade: 0 };
    topo.setPointerCapture(evento.pointerId);
  }));
  topo.addEventListener('pointermove', protegido((evento) => {
    if (arraste?.id !== evento.pointerId) return;
    arraste.dy = Math.max(0, evento.clientY - arraste.y);
    arraste.velocidade = (evento.clientY - arraste.antes) / Math.max(1, evento.timeStamp - arraste.quando);
    arraste.antes = evento.clientY;
    arraste.quando = evento.timeStamp;
    dialogo.style.transform = `translateY(${arraste.dy}px)`;
  }));
  const soltar = (cancelado) => protegido(async (evento) => {
    if (arraste?.id !== evento.pointerId) return;
    const { dy, velocidade } = arraste;
    arraste = null;
    if (!cancelado && (dy > dialogo.offsetHeight * FRACAO_QUE_FECHA || (dy > 8 && velocidade > VELOCIDADE_QUE_FECHA))) {
      await fecharDialogo(dialogo, { de: dy });
      return;
    }
    dialogo.style.transform = '';
    if (dy > 0) await animar(dialogo, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], 260);
  });
  topo.addEventListener('pointerup', soltar(false));
  topo.addEventListener('pointercancel', soltar(true));
}

function ligarTela() {
  document.addEventListener('visibilitychange', protegido(async () => {
    if (document.visibilityState !== 'visible' || !pronta || !naRota()) return;
    await conferirRepositorio();
    await retomarAnalise();
  }));
  addEventListener('online', protegido(retomarAnalise));
  $('pessoas-analise-botao').addEventListener('click', protegido(alternarAnalise));
  $('analise-giradas').addEventListener('click', protegido((evento) => {
    const id = evento.target.closest('[data-abrir]')?.dataset.abrir;
    if (id) deps.abrirFoto(id);
  }));
  $('pessoas-de-novo').addEventListener('click', protegido(abrir));
  $('carrega-de-novo').addEventListener('click', protegido(async () => {
    $('carrega-titulo').focus({ preventScroll: true });
    await abrir();
  }));
  $('pessoas-avulsas').addEventListener('toggle', protegido(alternouAvulsas));
  $('pessoas-avulsas').querySelector('summary').addEventListener('click', protegido(async (evento) => {
    if (!$('pessoas-avulsas').open) return;
    evento.preventDefault();
    await fecharAvulsas();
  }));
  $('duvida-par').addEventListener('click', protegido((evento) => {
    const id = evento.target.closest('[data-nomear]')?.dataset.nomear;
    if (id) nomearNaDuvida(id);
  }));
  $('duvida-botoes').addEventListener('click', protegido(async (evento) => {
    const resposta = evento.target.closest('button')?.dataset.resposta;
    if (resposta) await responder(resposta);
  }));
  $('duvida-fim-desfazer').addEventListener('click', protegido(desfazerNaDuvida));
  $('duvida-corrigir').addEventListener('click', protegido(abrirCorrecao));
  $('corrigir-lista').addEventListener('click', protegido(async (evento) => {
    const botao = evento.target.closest('.duvida__tirar');
    if (botao) await tirarDaDuvida(botao);
  }));
  $('corrigir-desfazer').addEventListener('click', protegido(desfazerNaFolha));
  ligarPuxar($('corrigir'), $('corrigir-topo'));
  addEventListener('popstate', protegido(async () => {
    if (history.state?.folha) return;
    for (const id of ['corrigir', 'quem']) if ($(id).open && comVoltar($(id))) await fecharDialogo($(id));
  }));
  $('duvida-desfazer').addEventListener('click', protegido(desfazerNaDuvida));
  document.addEventListener('keydown', protegido(teclaNaDuvida), true);
  ligarDeslize($('duvida-par'), {
    podeComecar: () => (respondendo || salvando ? null : perguntaAberta),
    responder: protegido(responder),
  });
  $('recado-manter').addEventListener('click', protegido(() => comTrava([$('recado-manter'), $('recado-desfazer')], async () => {
    aoManter?.();
    await fecharRecado();
    if ($('visor').open) $('visor-girar').focus({ preventScroll: true });
  })));
  $('recado-desfazer').addEventListener('click', protegido(() => comTrava([$('recado-manter'), $('recado-desfazer')], async () => {
    if (aoDesfazer) {
      const volta = aoDesfazer;
      await fecharRecado();
      await volta();
      ($('visor').open ? $('visor-girar') : $('pessoa-papel')).focus({ preventScroll: true });
      return;
    }
    if (!mudancaDoRecado || acervo.ultimaMudanca() !== mudancaDoRecado) {
      avisar('Não dá mais para desfazer isso por aqui.', { desfazer: false });
      return;
    }
    await acervo.desfazer();
    perguntas = null;
    desenhar();
    atualizarNaFoto();
    await fecharRecado();
  })));
  for (const nome of ['pointerenter', 'focusin']) $('recado-corpo').addEventListener(nome, protegido(() => clearTimeout(relogio)));
  for (const nome of ['pointerleave', 'focusout']) $('recado-corpo').addEventListener(nome, protegido(contarTempo));
  $('pessoa-editar').addEventListener('click', protegido(abrirNome));
  $('pessoa-lapis').addEventListener('click', protegido(abrirNome));
  $('pessoa-trocar-capa').addEventListener('click', protegido(escolherCapa));
  $('pessoa-separar').addEventListener('click', protegido(escolherSeparados));
  for (const id of ['pessoa-principal', 'pessoa-convite']) {
    $(id).addEventListener('click', protegido(async () => {
      await comTrava([$('pessoa-principal'), $('pessoa-convite')], alternarPrincipal);
      $('pessoa-outras').focus({ preventScroll: true });
    }));
  }
  $('pessoa-juntar').addEventListener('click', protegido(escolherPessoa));
  $('pessoa-esconder').addEventListener('click', protegido(() => comTrava([$('pessoa-esconder')], async () => {
    const rostos = Object.keys(pessoaAberta().rostos);
    location.replace(ROTA);
    await mudar([{ tipo: 'ocultar', rostos }], 'Rosto escondido.');
  })));
  $('quem-nome').addEventListener('input', protegido(digitouNome));
  addEventListener('resize', protegido(() => ($('quem').style.marginTop = '')));
  for (const evento of ['resize', 'scroll']) window.visualViewport?.addEventListener(evento, protegido(acompanharTeclado));
  for (const id of ['quem', 'escolha']) {
    $(id).addEventListener('focusin', protegido(() => {
      acompanharTeclado();
      setTimeout(protegido(acompanharTeclado), 400);
    }));
  }
  acompanharTeclado();
  $('quem-nome').addEventListener('keydown', protegido(andarNasSugestoes));
  $('quem-lista').addEventListener('mousedown', protegido((evento) => evento.preventDefault()));
  $('quem-lista').addEventListener('click', protegido((evento) => {
    const pessoa = sugeridas.find(({ id }) => id === evento.target.closest('[data-sugerida]')?.dataset.sugerida);
    if (pessoa) escolherSugestao(pessoa);
  }));
  $('quem-ano').addEventListener('input', protegido(() => erroNoCampo('quem-ano', '')));
  $('quem-form').addEventListener('submit', protegido(async (evento) => {
    evento.preventDefault();
    await comTrava(botoesDe('quem-form'), salvarNome);
  }));
  $('escolha-form').addEventListener('submit', protegido(async (evento) => {
    evento.preventDefault();
    const resultado = aoEscolher(marcadosNaEscolha());
    if (typeof resultado === 'string') {
      $('escolha-erro').textContent = resultado;
      return;
    }
    await comTrava(botoesDe('escolha-form'), async () => {
      await fecharDialogo($('escolha'));
      await resultado();
    });
  }));
  $('diferentes-form').addEventListener('submit', protegido(async (evento) => {
    evento.preventDefault();
    const responder = aoConferirDiferentes;
    aoConferirDiferentes = null;
    await fecharDialogo($('diferentes'));
    responder?.(true);
  }));
  addEventListener('hashchange', protegido(() => $('diferentes').close()));
  $('diferentes').addEventListener('close', protegido(() => {
    if (!$('diferentes').open) aoConferirDiferentes?.(false);
    aoConferirDiferentes = null;
  }));
  $('escolha-lista').addEventListener('change', protegido((evento) => {
    if (marcadaSozinha && evento.target.value !== marcadaSozinha) marcarOpcao(marcadaSozinha, false);
    marcadaSozinha = null;
    $('escolha-erro').textContent = '';
    opcoes.aoMarcar(marcadosNaEscolha());
  }));
  $('escolha-procurar').addEventListener('input', protegido(procurarOpcoes));
  $('escolha-procurar').addEventListener('keydown', protegido((evento) => {
    if (evento.key !== 'Enter' || evento.isComposing) return;
    evento.preventDefault();
    if (!evento.repeat) $('escolha-form').requestSubmit($('escolha-salvar'));
  }));
  $('pessoa-anos').addEventListener('click', protegido((evento) => {
    const botao = evento.target.closest('[data-abrir]');
    if (botao) deps.abrirFoto(botao.dataset.abrir);
  }));
  for (const id of ['painel-pessoas', 'visor-pessoas']) {
    $(id).addEventListener('click', protegido((evento) => {
      const botao = evento.target.closest('[data-pessoa]');
      if (evento.target.closest('[data-adicionar]')) return abrirMarcacao();
      if (botao) abertaPelaLista = null;
      if (botao) return deps.sairDaFotoPara(`${ROTA}/${botao.dataset.pessoa}`, botao.querySelector('img'), semMovimento.matches ? null : rostoGrandeDe(botao.dataset.pessoa).catch(() => null));
    }));
  }
  marcador.ligar((erro) => {
    console.error(erro);
    $('marcar-erro').textContent = 'Não deu para mover o quadro. Tente de novo.';
  });
  $('marcar-palco').addEventListener('pointerdown', protegido(() => ($('marcar-erro').textContent = '')));
  $('marcar-tamanho').addEventListener('input', protegido(() => ($('marcar-erro').textContent = '')));
  $('marcar-continuar').addEventListener('click', protegido(() => comTrava(botoesDe('marcar'), continuarMarcacao)));
  $('quem').addEventListener('close', protegido(() => {
    marcando = null;
    nomeando = null;
  }));
  for (const id of ['quem', 'escolha', 'marcar', 'diferentes', 'corrigir']) {
    const dialogo = $(id);
    const preso = () => salvando && id !== 'diferentes';
    dialogo.addEventListener('cancel', protegido(async (evento) => {
      evento.preventDefault();
      if (!preso()) await fecharDialogo(dialogo);
    }));
    dialogo.addEventListener('click', protegido(async (evento) => {
      const fora = evento.target === dialogo && evento.clientY < dialogo.getBoundingClientRect().top;
      const perdeTexto = (id === 'quem' && $('quem-nome').value !== nomeAoAbrir) || (id === 'escolha' && !$('escolha-busca').hidden && marcadosNaEscolha().length > 0);
      if (evento.target.closest('[data-fechar]') || (fora && abreEmFolha(dialogo) && !preso() && !perdeTexto)) await fecharDialogo(dialogo);
    }));
  }
  $('pessoas-lista').addEventListener('click', protegido((evento) => {
    if (evento.target.closest('.pessoa-cartao, #pessoas-ver-duvidas')) rolagemDaLista = scrollY;
    abertaPelaLista = evento.target.closest('.pessoa-cartao')?.getAttribute('href')?.split('/').pop() ?? null;
  }));
}

export function ligar(dependencias) {
  deps = dependencias;
  const lista = rostinhos.ligar({
    casa: $('pessoa-anos'),
    regua: $('pessoa-corpo'),
    criarItem: rostoNaPessoa,
    aoSoltar: (item) => soltarDaLista(item.querySelector('img')),
    aproveitar: aproveitarNaLista,
    marcosDo: mesesDoAno,
    aoTrocarDeFaixa: (noInicio) => $('pessoas-uma').classList.toggle('longe-do-inicio', !noInicio),
  });
  barraDeAnos = ligarBarraDeAnos({ telas: [$('tela-pessoas'), $('pessoas-uma')], lista });
  acervo.ligar({ ...dependencias, aoTrocarRostos: esquecerRecortes });
  papel.ligar({ protegido, comTrava, animar, avisar, fecharRecado, abrirEscolha, nomeDe, rostosParaEscolher, enderecoDaMiniatura: deps.enderecoDaMiniatura, enderecoDoOriginal: deps.enderecoDoOriginal });
  ligarTela();
}

export function atualizarFotos(fotos) {
  if (!acervo.atualizarFotos(fotos)) return;
  perguntas = null;
  conferidaEm = 0;
  if (pronta) retomarAnalise().catch((erro) => console.error(erro));
}

export async function receberRespostas(quantas) {
  await acervo.preparar();
  await acervo.aplicarRespostas();
  if (!pronta) semBase = !temPessoas();
  pronta = true;
  perguntas = null;
  if (carregada() && !naLista()) adiantarDuvidas();
  if (naRota()) desenhar();
  avisar(quantas === 1 ? 'Resposta guardada.' : 'Respostas guardadas.');
}

export async function tirarFotos(shas) {
  await acervo.tirarFotos(shas);
  perguntas = null;
  if (naRota()) desenhar();
}

export const guardarTudo = acervo.guardarTudo;

export async function sair() {
  visita++;
  pronta = false;
  semBase = true;
  buscaFalhou = false;
  roda.esconder();
  mostrarAtualizando(false);
  falhou = false;
  conferidaEm = 0;
  clearTimeout(desenhoAdiado);
  clearTimeout(relogioDaAnalise);
  perguntas = null;
  perguntaAberta = null;
  perguntaMantida = null;
  parteAtual = null;
  papel.fechar();
  rolagemDaLista = 0;
  abertaPelaLista = null;
  avulsas = [];
  emLotes.clear();
  $('pessoas-avulsas').open = false;
  clearTimeout(relogio);
  $('recado-corpo').hidden = true;
  for (const id of ['quem', 'escolha', 'diferentes', 'corrigir']) if ($(id).open) $(id).close();
  respondidas = [];
  encerradas = false;
  rostosDoFim = '';
  for (const id of ['pessoas-grade', 'pessoas-sem-nome', 'pessoas-avulsas-grade', 'painel-pessoas-lista', 'visor-pessoas-lista', 'pessoa-capa', 'duvida-par', 'duvida-fim-rostos', 'corrigir-lista', 'escolha-lista', 'quem-lista']) $(id).replaceChildren();
  rostinhos.limpar();
  for (const endereco of enderecos.values()) endereco.then(URL.revokeObjectURL, () => {});
  enderecos.clear();
  opcoes = semOpcoes();
  fotosMostradas.clear();
  await acervo.limpar();
  await analise.pausar();
  await acervo.limpar();
  analise.situacao.erro = null;
  await analise.carregar();
}
