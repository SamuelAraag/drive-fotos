import * as acervo from './acervo-de-pessoas.js';
import { nomeDe } from './pessoas.js';
import { trocarPar } from './troca-de-duvida.js';

const POR_VEZ = 3;
const DURACAO_DA_FOLHA = 400;
const $ = (id) => document.getElementById(id);
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

let deps = null;
let fila = [];
let feitas = 0;
let ocupada = false;
let origem = null;
let enderecos = [];

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  elemento.className = classe;
  if (texto) elemento.textContent = texto;
  return elemento;
}

async function lado({ pessoa, resumo }) {
  const casa = criar('div', 'duvida__lado');
  const capa = criar('img', 'duvida__capa');
  Object.assign(capa, { alt: `Rosto de ${nomeDe(pessoa)}`, width: 192, height: 192 });
  const endereco = URL.createObjectURL(await acervo.recorteDe(pessoa.capa?.rosto));
  enderecos.push(endereco);
  capa.src = endereco;
  await capa.decode().catch(() => {});
  casa.append(capa, criar('p', 'duvida__nome', nomeDe(pessoa)), criar('p', 'texto-suave texto-pequeno', resumo));
  return casa;
}

function soltarEnderecos() {
  for (const endereco of enderecos) URL.revokeObjectURL(endereco);
  enderecos = [];
}

async function proximaPronta() {
  while (fila.length > 0) {
    try {
      return await Promise.all([lado(fila[0].a), lado(fila[0].b)]);
    } catch (erro) {
      console.error(erro);
      fila.shift();
    }
  }
  return null;
}

function pintar(lados) {
  $('folha-par').replaceChildren(...lados);
  $('folha-conta').textContent = fila.length + feitas > 1 ? `${feitas + 1} de ${fila.length + feitas}` : '';
  $('folha-nota').textContent = fila[0].idades ? 'As fotos são de épocas distantes. Pode ser a mesma pessoa em outra idade.' : '';
}

export async function abrir(dependencias) {
  deps = dependencias;
  feitas = 0;
  fila = (await acervo.filaDaFolha(deps.arvore())).slice(0, POR_VEZ);
  const lados = await proximaPronta();
  if (!lados || !deps.podeMostrar()) {
    soltarEnderecos();
    return false;
  }
  pintar(lados);
  origem = document.activeElement;
  $('folha').showModal();
  $('folha-titulo').focus({ preventScroll: true });
  requestAnimationFrame(() => $('folha').classList.add('folha--visivel'));
  return true;
}

export async function fechar() {
  if (!$('folha').open || !$('folha').classList.contains('folha--visivel')) return;
  $('folha').classList.remove('folha--visivel');
  await new Promise((resolver) => setTimeout(resolver, semMovimento.matches ? 0 : DURACAO_DA_FOLHA));
  $('folha').close();
  $('folha-par').replaceChildren();
  soltarEnderecos();
  if (origem?.isConnected) origem.focus({ preventScroll: true });
  origem = null;
  if (feitas > 0) await deps.aoResponder(feitas);
}

export async function responder(resposta) {
  if (ocupada || fila.length === 0) return;
  ocupada = true;
  const botoes = [...$('folha').querySelectorAll('button')];
  for (const botao of botoes) botao.disabled = true;
  try {
    const [atual] = fila;
    acervo.anotarResposta(atual.a.pessoa, atual.b.pessoa, resposta);
    fila.shift();
    feitas++;
    const trocou = await trocarPar($('folha-par'), resposta, async () => {
      const lados = await proximaPronta();
      return lados && (() => pintar(lados));
    });
    if (!trocou) {
      await fechar();
      return;
    }
    $('folha-titulo').focus({ preventScroll: true });
  } finally {
    ocupada = false;
    for (const botao of botoes) botao.disabled = false;
  }
}
