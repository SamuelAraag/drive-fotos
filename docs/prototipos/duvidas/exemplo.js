import { ligarFolha } from './folha.js';
import { ligarNomear } from './nomear.js';
import { entrarNoPar, ligarDeslize, sairDoPar, vestirPar } from '../../../src/deslize-de-duvida.js';

const $ = (id) => document.getElementById(id);
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const CHAVE_DA_VERSAO = 'drive-fotos.versao-da-duvida';
const VERSOES = ['cartas', 'arrastar'];
const TONS = ['--azul', '--sucesso', '--atencao', '--erro', '--foco'];
const DICAS = {
  cartas: 'Deslize a carta ou toque na resposta.',
  arrastar: 'Arraste o rosto da esquerda ou toque na resposta.',
};
const TEXTOS = { mesma: 'mesma pessoa', diferentes: 'pessoas diferentes', pular: 'não sei' };
const TECLAS = { ArrowRight: 'mesma', ArrowLeft: 'diferentes', ArrowUp: 'pular' };
const USUARIO = '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />';
const FECHAR = '<path d="M18 6 6 18M6 6l12 12" />';
const LAPIS = '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />';
const NOMES = ['Marina', 'Lucas', 'Dona Lúcia', 'Rafa', 'Bia', 'Tio Zé', 'Carol', 'Pedro'];

let numero = 900;
const pessoa = (nome, tom) => ({ nome, tom, fotos: 2 + ((numero * 7) % 40), rostos: [0, 1, 2, 3].map((i) => ({ id: `${numero}-${i}`, tom: TONS[(tom + i) % TONS.length] })), id: numero++ });
const criarFila = () => NOMES.map((nome, i) => ({ a: pessoa(nome, i % TONS.length), b: pessoa(null, (i + 2) % TONS.length) }));
let fila = criarFila();
let conhecidas = fila.map(({ a }) => a);
let feitos = [];
let respondendo = false;
let escolhida = null;
let ultimoAviso = '';
let feitosAoAbrir = 0;

function versao() {
  try {
    escolhida ??= localStorage.getItem(CHAVE_DA_VERSAO);
  } catch {
  }
  return VERSOES.includes(escolhida) ? escolhida : 'cartas';
}

const nomeDe = (alguem) => alguem.nome ?? `Pessoa ${alguem.id}`;

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function rosto(tom, classe = '') {
  const elemento = criar('div', `exemplo__rosto ${classe}`);
  elemento.style.setProperty('--tom', `var(${tom})`);
  elemento.innerHTML = `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${USUARIO}</svg>`;
  return elemento;
}

function outros(alguem) {
  const lista = criar('div', 'duvida__outros');
  lista.append(...alguem.rostos.map((miniatura) => {
    const botao = criar('button', 'duvida__tirar');
    botao.type = 'button';
    botao.dataset.pessoa = alguem.id;
    botao.dataset.chave = miniatura.id;
    botao.setAttribute('aria-label', `Tirar este rosto de ${nomeDe(alguem)}`);
    botao.append(rosto(miniatura.tom));
    botao.insertAdjacentHTML('beforeend', `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${FECHAR}</svg>`);
    return botao;
  }));
  return lista;
}

function amostras(alguem) {
  const lista = criar('div', 'duvida__amostras');
  lista.append(...alguem.rostos.map((miniatura) => rosto(miniatura.tom)));
  return lista;
}

function botaoDeNomear(alguem) {
  const botao = criar('button', 'duvida__nome duvida__nomear', nomeDe(alguem));
  botao.type = 'button';
  botao.dataset.nomear = alguem.id;
  botao.title = 'Dar nome';
  botao.setAttribute('aria-label', `Dar nome a ${nomeDe(alguem)}`);
  botao.insertAdjacentHTML('beforeend', `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${LAPIS}</svg>`);
  return botao;
}

function lado(alguem, comAmostras) {
  const elemento = criar('div', 'duvida__lado');
  elemento.append(rosto(TONS[alguem.tom], 'duvida__capa'));
  if (comAmostras) elemento.append(amostras(alguem));
  elemento.append(alguem.nome ? criar('p', 'duvida__nome', alguem.nome) : botaoDeNomear(alguem), criar('p', 'texto-suave texto-pequeno', `${alguem.fotos} fotos, 2014 a 2026`));
  return elemento;
}

function correcao(alguem) {
  const grupo = criar('div', 'duvida__correcao');
  grupo.append(criar('p', 'duvida__nome', nomeDe(alguem)), alguem.rostos.length ? outros(alguem) : criar('p', 'texto-suave texto-pequeno', 'Só ficou o rosto principal.'));
  return grupo;
}

function desenhar() {
  const atual = versao();
  const pergunta = fila[0];
  const par = $('duvida-par');
  for (const nome of VERSOES) $('duvida').classList.toggle(`duvida--${nome}`, atual === nome);
  for (const botao of $('duvida-versoes').querySelectorAll('button')) botao.setAttribute('aria-pressed', String(botao.dataset.versao === atual));
  $('duvida-titulo').textContent = pergunta ? 'É a mesma pessoa?' : 'Sem dúvidas por enquanto';
  $('duvida-conta').textContent = pergunta ? `${fila.length} ${fila.length === 1 ? 'pergunta' : 'perguntas'}` : 'Você respondeu todas as perguntas.';
  $('duvida-dica').textContent = ultimoAviso || (pergunta ? DICAS[atual] : '');
  $('duvida-desfazer').hidden = false;
  $('duvida-botoes').hidden = !pergunta;
  $('recomecar').hidden = Boolean(pergunta);
  par.hidden = !pergunta;
  $('duvida-corrigir').hidden = !pergunta;
  if (!pergunta) {
    travar(respondendo);
    return;
  }
  const pessoas = [pergunta.a, pergunta.b];
  par.replaceChildren(...pessoas.map((alguem) => lado(alguem, atual === 'cartas')));
  $('corrigir-lista').replaceChildren(...(atual === 'arrastar' ? [...pessoas].reverse() : pessoas).map(correcao));
  vestirPar(par, atual);
  travar(respondendo);
}

function travar(travado) {
  for (const botao of document.querySelectorAll('#duvida-botoes button, #duvida-versoes button, #duvida-par button, #corrigir-lista button, #duvida-corrigir')) botao.disabled = travado;
  $('duvida-desfazer').disabled = travado || feitos.length === 0;
  $('corrigir-desfazer').disabled = feitos.length <= feitosAoAbrir;
}

async function responder(resposta, saida, nomeacao) {
  const pergunta = fila[0];
  if (respondendo || !pergunta) return;
  const focado = document.activeElement;
  respondendo = true;
  travar(true);
  const par = $('duvida-par');
  try {
    await (saida ?? sairDoPar(par, resposta));
    fila.shift();
    const voltarNome = nomeacao?.aplicar();
    feitos.push(() => {
      voltarNome?.();
      fila.unshift(pergunta);
    });
    ultimoAviso = nomeacao?.aviso ?? `${nomeDe(pergunta.a)} e ${nomeDe(pergunta.b)}: ${TEXTOS[resposta]}.`;
  } finally {
    respondendo = false;
    desenhar();
    entrarNoPar(par);
    if (!fila.length || nomeacao) $('duvida-titulo').focus({ preventScroll: true });
    else if (focado?.closest('#duvida-botoes')) focado.focus({ preventScroll: true });
  }
}

function desfazer() {
  if (respondendo || !feitos.length) return;
  feitos.pop()();
  ultimoAviso = 'Desfeito.';
  desenhar();
  entrarNoPar($('duvida-par'));
}

async function tirar(botao) {
  if (respondendo) return;
  respondendo = true;
  travar(true);
  const alguem = [fila[0].a, fila[0].b].find(({ id }) => String(id) === botao.dataset.pessoa);
  const antes = alguem.rostos;
  const lugar = antes.findIndex(({ id }) => id === botao.dataset.chave);
  try {
    if (!semMovimento.matches) await botao.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.6)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' }).finished;
    alguem.rostos = antes.filter((_, i) => i !== lugar);
    feitos.push(() => {
      alguem.rostos = antes;
    });
    ultimoAviso = `Rosto tirado de ${nomeDe(alguem)}.`;
    $('corrigir-aviso').textContent = ultimoAviso;
  } finally {
    respondendo = false;
    desenhar();
    const vizinho = alguem.rostos[Math.min(lugar, alguem.rostos.length - 1)];
    const proximo = vizinho && $('corrigir-lista').querySelector(`[data-chave="${vizinho.id}"]`);
    (proximo ?? $('corrigir-titulo')).focus({ preventScroll: true });
  }
}

function abrirCorrecao() {
  if (respondendo || !fila.length) return;
  feitosAoAbrir = feitos.length;
  $('corrigir-aviso').textContent = '';
  travar(false);
  corrigir.abrir($('corrigir-titulo'));
}

function desfazerNaFolha() {
  if (feitos.length <= feitosAoAbrir) return;
  desfazer();
  $('corrigir-aviso').textContent = ultimoAviso;
  if ($('corrigir-desfazer').disabled) $('corrigir-titulo').focus({ preventScroll: true });
}

const corrigir = ligarFolha($('corrigir'), { topo: $('corrigir-topo') });

function salvarNome(alguem, outra, { nome, igual }) {
  const antes = nomeDe(alguem);
  if (igual === outra) return responder('mesma');
  if (igual) {
    return responder('diferentes', null, {
      aviso: `${antes} entrou em ${igual.nome}. ${nomeDe(outra)} é outra pessoa.`,
      aplicar: () => {
        igual.fotos += alguem.fotos;
        return () => {
          igual.fotos -= alguem.fotos;
        };
      },
    });
  }
  return responder('diferentes', null, {
    aviso: `${antes} agora é ${nome}. ${nomeDe(outra)} é outra pessoa.`,
    aplicar: () => {
      alguem.nome = nome;
      conhecidas.push(alguem);
      return () => {
        alguem.nome = null;
        conhecidas = conhecidas.filter((pessoaComNome) => pessoaComNome !== alguem);
      };
    },
  });
}

const abrirNomear = ligarNomear({ criar, rosto, nomeDe, tomDe: (alguem) => TONS[alguem.tom], conhecidas: () => conhecidas, salvar: salvarNome });

function recomecar() {
  fila = criarFila();
  conhecidas = fila.map(({ a }) => a);
  feitos = [];
  ultimoAviso = '';
  desenhar();
  entrarNoPar($('duvida-par'));
  $('duvida-titulo').focus({ preventScroll: true });
}

$('duvida-versoes').addEventListener('click', (evento) => {
  const nova = evento.target.closest('button')?.dataset.versao;
  if (!nova || respondendo) return;
  escolhida = nova;
  ultimoAviso = '';
  try {
    localStorage.setItem(CHAVE_DA_VERSAO, nova);
  } catch {
  }
  desenhar();
  entrarNoPar($('duvida-par'));
});
$('duvida-botoes').addEventListener('click', (evento) => {
  const resposta = evento.target.closest('button')?.dataset.resposta;
  if (resposta) responder(resposta);
});
$('duvida-par').addEventListener('click', (evento) => {
  const id = evento.target.closest('[data-nomear]')?.dataset.nomear;
  if (!id || respondendo) return;
  const { a, b } = fila[0];
  if (String(a.id) === id) abrirNomear(a, b);
  else abrirNomear(b, a);
});
$('corrigir-lista').addEventListener('click', (evento) => {
  const botao = evento.target.closest('.duvida__tirar');
  if (botao) tirar(botao);
});
$('duvida-corrigir').addEventListener('click', abrirCorrecao);
$('corrigir-desfazer').addEventListener('click', desfazerNaFolha);
$('recomecar').addEventListener('click', recomecar);
$('duvida-desfazer').addEventListener('click', desfazer);
document.addEventListener('keydown', (evento) => {
  if (document.querySelector('dialog[open]')) return;
  if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'z') {
    evento.preventDefault();
    desfazer();
    return;
  }
  const resposta = TECLAS[evento.key];
  if (!resposta || evento.target.closest('summary')) return;
  evento.preventDefault();
  responder(resposta);
});
ligarDeslize($('duvida-par'), { podeComecar: () => !respondendo && fila.length > 0, responder });
desenhar();
