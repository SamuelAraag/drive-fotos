import { entrarNoPar, esperarNoPar, ligarDeslize, sairDoPar, vestirPar } from '../../../src/deslize-de-duvida.js';

const $ = (id) => document.getElementById(id);
const CHAVE_DA_VERSAO = 'drive-fotos.versao-da-duvida';
const VERSOES = ['cartas', 'arrastar'];
const TONS = ['--azul', '--sucesso', '--atencao', '--erro', '--foco'];
const DICAS = {
  cartas: 'Deslize a carta para a direita se for a mesma pessoa, para a esquerda se não for e para cima se não souber.',
  arrastar: 'Arraste o rosto de baixo até o de cima se for a mesma pessoa. Jogue para o lado se não for.',
};
const TEXTOS = { mesma: 'Tudo junto em', diferentes: 'Marcadas como pessoas diferentes.', pular: 'O app não pergunta mais sobre essas duas.' };
const TECLAS = { ArrowRight: 'mesma', ArrowLeft: 'diferentes', ArrowUp: 'pular' };
const USUARIO = '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />';
const FECHAR = '<path d="M18 6 6 18M6 6l12 12" />';
const NOMES = ['Marina', 'Lucas', 'Dona Lúcia', 'Rafa', 'Bia', 'Tio Zé', 'Carol', 'Pedro'];

let numero = 900;
const pessoa = (nome, tom) => ({ nome, tom, fotos: 2 + ((numero * 7) % 40), rostos: [0, 1, 2, 3].map((i) => ({ id: `${numero}-${i}`, tom: TONS[(tom + i) % TONS.length] })), id: numero++ });
const fila = NOMES.map((nome, i) => ({ a: pessoa(nome, i % TONS.length), b: pessoa(null, (i + 2) % TONS.length) }));
const respondidas = [];
let respondendo = false;
let relogio = null;

let escolhida = null;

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

function lado(alguem, comOutros) {
  const elemento = criar('div', 'duvida__lado');
  elemento.append(rosto(TONS[alguem.tom], 'duvida__capa'));
  if (comOutros) elemento.append(outros(alguem));
  elemento.append(criar('p', 'duvida__nome', nomeDe(alguem)), criar('p', 'texto-suave texto-pequeno', `${alguem.fotos} fotos, 2014 a 2026`));
  return elemento;
}

function desenhar() {
  const atual = versao();
  const pergunta = fila[0];
  const par = $('duvida-par');
  for (const nome of ['cartas', 'arrastar']) $('duvida').classList.toggle(`duvida--${nome}`, atual === nome);
  for (const botao of $('duvida-versoes').querySelectorAll('button')) botao.setAttribute('aria-pressed', String(botao.dataset.versao === atual));
  par.dataset.versao = '';
  $('duvida-titulo').textContent = pergunta ? 'É a mesma pessoa?' : 'Sem dúvidas por enquanto';
  $('duvida-conta').textContent = pergunta ? `${fila.length} ${fila.length === 1 ? 'pergunta' : 'perguntas'}` : '';
  $('duvida-desfazer').hidden = false;
  $('duvida-desfazer').disabled = respondidas.length === 0;
  $('duvida-botoes').hidden = !pergunta;
  $('duvida-dica').textContent = pergunta ? DICAS[atual] ?? '' : '';
  $('duvida-corrigir').hidden = true;
  $('duvida-ajuda').textContent = '';
  $('duvida-nota').textContent = '';
  $('duvida-versoes').querySelector('[data-versao="atual"]').hidden = true;
  par.hidden = !pergunta;
  if (!pergunta) return;
  const pessoas = [pergunta.a, pergunta.b];
  if (atual === 'arrastar') {
    par.replaceChildren(...pessoas.map((alguem) => lado(alguem, false)));
    $('duvida-corrigir-lista').replaceChildren(...pessoas.map((alguem) => {
      const grupo = criar('div', 'duvida__correcao');
      grupo.append(criar('p', 'duvida__nome', nomeDe(alguem)), outros(alguem));
      return grupo;
    }));
    $('duvida-corrigir').hidden = false;
  } else {
    par.replaceChildren(...pessoas.map((alguem) => lado(alguem, true)));
    $('duvida-ajuda').textContent = 'Algum rosto pequeno é de outra pessoa? Toque nele para tirar do grupo.';
  }
  vestirPar(par, atual);
}

function avisar(texto) {
  clearTimeout(relogio);
  $('recado-texto').textContent = texto;
  $('recado-corpo').hidden = false;
  relogio = setTimeout(() => {
    $('recado-corpo').hidden = true;
  }, 8000);
}

function registrar() {
  $('registro').replaceChildren(...respondidas.map(({ pergunta, resposta }) => criar('li', '', `${nomeDe(pergunta.a)} e ${nomeDe(pergunta.b)}: ${{ mesma: 'mesma pessoa', diferentes: 'pessoas diferentes', pular: 'não sei' }[resposta]}`)));
}

async function responder(resposta, saida) {
  const pergunta = fila[0];
  if (respondendo || !pergunta) return;
  respondendo = true;
  const par = $('duvida-par');
  let espera = null;
  await (saida ?? sairDoPar(par, resposta));
  espera = setTimeout(() => esperarNoPar(par), 350);
  await new Promise((pronto) => setTimeout(pronto, 120));
  clearTimeout(espera);
  respondidas.push({ pergunta: fila.shift(), resposta });
  registrar();
  desenhar();
  entrarNoPar(par);
  avisar(resposta === 'mesma' ? `${TEXTOS.mesma} ${nomeDe(pergunta.a)}.` : TEXTOS[resposta]);
  respondendo = false;
}

function desfazer() {
  const ultima = respondidas.pop();
  if (!ultima || respondendo) return;
  fila.unshift(ultima.pergunta);
  registrar();
  desenhar();
  entrarNoPar($('duvida-par'));
  $('recado-corpo').hidden = true;
}

function tirar(botao) {
  const alguem = [fila[0].a, fila[0].b].find(({ id }) => String(id) === botao.dataset.pessoa);
  alguem.rostos = alguem.rostos.filter(({ id }) => id !== botao.dataset.chave);
  desenhar();
  avisar(`Rosto tirado de ${nomeDe(alguem)}. Ele virou outra pessoa, sem nome.`);
}

$('duvida-versoes').addEventListener('click', (evento) => {
  const nova = evento.target.closest('button')?.dataset.versao;
  if (!nova || respondendo) return;
  escolhida = nova;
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
for (const id of ['duvida-par', 'duvida-corrigir-lista']) {
  $(id).addEventListener('click', (evento) => {
    const botao = evento.target.closest('.duvida__tirar');
    if (botao) tirar(botao);
  });
}
$('duvida-desfazer').addEventListener('click', desfazer);
$('recado-desfazer').addEventListener('click', desfazer);
document.addEventListener('keydown', (evento) => {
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
