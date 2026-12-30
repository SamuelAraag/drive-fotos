import * as acervo from './acervo-de-pessoas.js';
import { giroDe } from './giros.js';

const PASSO = 5;
const PROPORCAO_DA_FAIXA = 3;
const MAIOR_LARGURA_GIRADA = 2560;
const $ = (id) => document.getElementById(id);

let deps = null;
let pessoaNaTela = null;
let papel = null;
let ajuste = null;
let arraste = null;
let vez = 0;

const mesmo = (a, b) => a?.foto.sha === b?.foto.sha && a?.giro === b?.giro;
const deLado = (giro) => giro % 180 !== 0;
const limitar = (valor) => Math.min(100, Math.max(0, valor));

export const ajustando = () => Boolean(ajuste);

function alturaDoMeio({ x, y, largura, altura, foto }, giro) {
  const [aoLado, abaixo] = [(x + largura / 2) / foto.largura, (y + altura / 2) / foto.altura];
  return { 90: aoLado, 180: 1 - abaixo, 270: 1 - aoLado }[giro] ?? abaixo;
}

export function posicaoDoRosto(rosto) {
  const { foto } = rosto;
  const giro = giroDe(foto);
  const proporcao = foto.altura / foto.largura;
  const sobra = (deLado(giro) ? 1 / proporcao : proporcao) * PROPORCAO_DA_FAIXA;
  if (!(sobra > 1)) return 50;
  return limitar(((alturaDoMeio(rosto, giro) * sobra - 0.5) / (sobra - 1)) * 100);
}

function comGiroAtual(pessoa, escolhido) {
  const giro = giroDe(escolhido.foto);
  if (escolhido.giro === giro) return escolhido;
  const rosto = acervo.rostoDaPessoaNaFoto(pessoa, escolhido.foto);
  return { ...escolhido, giro, posicao: rosto ? posicaoDoRosto(rosto) : 50 };
}

function papelNaPagina(pessoa) {
  const escolhido = acervo.papelDe(pessoa);
  if (escolhido) return comGiroAtual(pessoa, escolhido);
  const rosto = acervo.rostoPrincipal(pessoa);
  return rosto ? { foto: rosto.foto, giro: giroDe(rosto.foto), posicao: posicaoDoRosto(rosto), padrao: true } : null;
}

function situar(situacao) {
  const com = situacao !== 'sem';
  const botao = $('pessoa-papel');
  $('faixa').classList.toggle('faixa--com', com);
  $('faixa').classList.toggle('faixa--carregando', situacao === 'carregando');
  $('faixa').setAttribute('aria-busy', String(situacao === 'carregando'));
  $('faixa-fundo').hidden = !com;
  $('faixa-falha').hidden = situacao !== 'erro';
  $('pessoa-papel-comeco').hidden = com;
  $('papel-ajustar').hidden = situacao !== 'com';
  $('papel-remover').hidden = Boolean(papel?.padrao);
  botao.setAttribute('aria-label', com ? 'Papel de parede' : 'Adicionar papel de parede');
  botao.setAttribute('aria-haspopup', com ? 'menu' : 'dialog');
  if (com) {
    botao.setAttribute('popovertarget', 'papel-menu');
    if (!botao.hasAttribute('aria-expanded')) botao.setAttribute('aria-expanded', 'false');
  } else {
    botao.removeAttribute('popovertarget');
    botao.removeAttribute('aria-expanded');
  }
}

function comDeslize(desliza, mudanca) {
  const antes = $('pessoa-corpo').getBoundingClientRect().top;
  mudanca();
  const distancia = antes - $('pessoa-corpo').getBoundingClientRect().top;
  if (desliza && Math.abs(distancia) >= 1) deps.animar($('pessoa-corpo'), [{ transform: `translateY(${distancia}px)` }, { transform: 'none' }], 360);
}

function emPe(imagem, giro) {
  const [largura, altura] = deLado(giro) ? [imagem.naturalHeight, imagem.naturalWidth] : [imagem.naturalWidth, imagem.naturalHeight];
  const escala = Math.min(1, MAIOR_LARGURA_GIRADA / largura);
  const quadro = document.createElement('canvas');
  Object.assign(quadro, { width: Math.round(largura * escala), height: Math.round(altura * escala) });
  const pincel = quadro.getContext('2d');
  pincel.translate(quadro.width / 2, quadro.height / 2);
  pincel.rotate((giro * Math.PI) / 180);
  pincel.scale(escala, escala);
  pincel.drawImage(imagem, -imagem.naturalWidth / 2, -imagem.naturalHeight / 2);
  return quadro;
}

async function abrirImagem(endereco, giro) {
  const imagem = new Image();
  imagem.alt = '';
  imagem.draggable = false;
  imagem.src = await endereco;
  await imagem.decode();
  return giro ? emPe(imagem, giro) : imagem;
}

async function trocarImagem(imagem) {
  const antigas = [...$('faixa-fundo').children];
  imagem.style.objectPosition = `50% ${ajuste?.posicao ?? papel.posicao}%`;
  $('faixa-fundo').append(imagem);
  await deps.animar(imagem, [{ opacity: 0 }, { opacity: 1 }], 300, 'ease');
  for (const antiga of antigas) antiga.remove();
}

async function mostrar(novo, { desliza = false } = {}) {
  const minha = ++vez;
  const vale = () => minha === vez;
  if (!novo) {
    if (papel && desliza) await deps.animar($('faixa-fundo'), [{ opacity: 1 }, { opacity: 0 }], 160, 'ease-in');
    if (!vale()) return;
    papel = null;
    comDeslize(desliza, () => {
      $('faixa-fundo').replaceChildren();
      situar('sem');
    });
    return;
  }
  papel = novo;
  comDeslize(desliza, () => situar($('faixa-fundo').childElementCount > 0 ? 'com' : 'carregando'));
  const { foto, giro } = novo;
  let mostrou = false;
  const usar = async (endereco) => {
    const imagem = await abrirImagem(endereco, giro);
    if (!vale()) return;
    mostrou = true;
    situar('com');
    await trocarImagem(imagem);
  };
  if (foto.miniatura) await usar(deps.enderecoDaMiniatura(foto.miniatura)).catch((erro) => console.error(erro));
  if (!vale()) return;
  try {
    await usar(deps.enderecoDoOriginal(foto));
  } catch (erro) {
    console.error(erro);
    if (mostrou || !vale()) return;
    $('faixa-fundo').replaceChildren();
    situar('erro');
  }
}

export function desenhar(pessoa) {
  const outra = pessoaNaTela !== pessoa.id;
  if (ajuste && !outra) return;
  if (outra) {
    fechar();
    pessoaNaTela = pessoa.id;
  }
  const novo = papelNaPagina(pessoa);
  if (!outra && mesmo(novo, papel)) {
    if (novo) {
      papel = novo;
      $('papel-remover').hidden = Boolean(novo.padrao);
      for (const imagem of $('faixa-fundo').children) imagem.style.objectPosition = `50% ${novo.posicao}%`;
    }
    return;
  }
  mostrar(novo).catch((erro) => console.error(erro));
}

export function fechar() {
  vez++;
  if (ajuste) modoDeAjuste(false);
  ajuste = null;
  arraste = null;
  papel = null;
  pessoaNaTela = null;
  $('faixa-fundo').replaceChildren();
  situar('sem');
}

async function definir(id, novo) {
  const pessoa = acervo.acharPessoa(id);
  if (!pessoa) return;
  acervo.definirPapel(pessoa, novo);
  if (pessoaNaTela !== id) return;
  const atual = papelNaPagina(pessoa);
  if (atual && mesmo(atual, papel)) desenhar(pessoa);
  else await mostrar(atual, { desliza: true });
}

async function mudar(novo, texto) {
  const id = pessoaNaTela;
  const anterior = acervo.papelDe(acervo.acharPessoa(id));
  const pronto = definir(id, novo);
  deps.avisar(texto, { desfazer: () => definir(id, anterior) });
  focarBotao();
  await pronto;
}

const focarBotao = () => $('pessoa-papel').focus({ preventScroll: true });

function escolher() {
  const pessoa = acervo.acharPessoa(pessoaNaTela);
  if (!pessoa) return;
  const rostos = deps.rostosParaEscolher(pessoa);
  const deitada = ({ foto }) => Number(deLado(giroDe(foto)) ? foto.altura > foto.largura : foto.largura > foto.altura);
  rostos.sort((a, b) => deitada(b) - deitada(a) || (a.foto.id < b.foto.id ? 1 : -1));
  const escolhido = papel && !papel.padrao;
  const marcado = escolhido && rostos.find((rosto) => rosto.foto.sha === papel.foto.sha);
  deps.abrirEscolha({
    titulo: 'Papel de parede',
    ajuda: `Escolha uma foto de ${deps.nomeDe(pessoa)}. As deitadas aparecem primeiro porque cabem melhor na faixa.`,
    acao: 'Usar esta foto',
    fotos: true,
    itens: rostos.map((rosto) => ({ valor: rosto.id, foto: rosto.foto, posicao: posicaoDoRosto(rosto) })),
    marcado: marcado ? marcado.id : undefined,
    vazio: 'Toque em uma foto para usar.',
    aoConfirmar: ([id]) => async () => {
      const rosto = rostos.find((opcao) => opcao.id === id);
      if (rosto === marcado) focarBotao();
      else await mudar({ foto: rosto.foto, giro: giroDe(rosto.foto), posicao: posicaoDoRosto(rosto) }, escolhido ? 'Papel de parede trocado.' : 'Papel de parede adicionado.');
    },
  });
}

function posicionar(valor) {
  ajuste.posicao = limitar(valor);
  for (const imagem of $('faixa-fundo').children) imagem.style.objectPosition = `50% ${ajuste.posicao}%`;
  $('faixa-fundo').setAttribute('aria-valuenow', String(Math.round(ajuste.posicao)));
  $('faixa-subir').setAttribute('aria-disabled', String(ajuste.posicao === 100));
  $('faixa-descer').setAttribute('aria-disabled', String(ajuste.posicao === 0));
}

function modoDeAjuste(ligado) {
  $('faixa').classList.toggle('faixa--ajuste', ligado);
  $('faixa-barra').hidden = ligado;
  $('faixa-decidir').hidden = !ligado;
  $('faixa-rodape').hidden = !ligado;
  $('pessoa-corpo').inert = ligado;
  const atributos = { role: 'slider', tabindex: '0', 'aria-label': 'Posição da foto', 'aria-orientation': 'vertical', 'aria-valuemin': '0', 'aria-valuemax': '100' };
  for (const [chave, valor] of Object.entries(atributos)) {
    if (ligado) $('faixa-fundo').setAttribute(chave, valor);
    else $('faixa-fundo').removeAttribute(chave);
  }
  if (!ligado) $('faixa-fundo').removeAttribute('aria-valuenow');
}

function abrirAjuste() {
  if (!papel) return;
  deps.fecharRecado().catch((erro) => console.error(erro));
  ajuste = { posicao: papel.posicao };
  modoDeAjuste(true);
  posicionar(papel.posicao);
  $('faixa').scrollIntoView({ block: 'nearest', behavior: 'auto' });
  $('faixa-fundo').focus({ preventScroll: true });
  for (const parte of ['faixa-decidir', 'faixa-rodape']) deps.animar($(parte), [{ opacity: 0 }, { opacity: 1 }], 200, 'ease');
  $('faixa-fala').textContent = 'Arraste a foto ou use as setas para cima e para baixo.';
}

async function fecharAjuste(salvar) {
  if (!ajuste) return;
  const { posicao } = ajuste;
  const mudou = Math.abs(posicao - papel.posicao) >= 0.5;
  if (!salvar || !mudou) posicionar(papel.posicao);
  ajuste = null;
  arraste = null;
  modoDeAjuste(false);
  deps.animar($('faixa-barra'), [{ opacity: 0 }, { opacity: 1 }], 200, 'ease');
  $('faixa-fala').textContent = '';
  focarBotao();
  if (salvar && mudou) await mudar({ ...papel, posicao }, 'Posição salva.');
}

function sobraDaFoto() {
  const imagem = $('faixa-fundo').lastElementChild;
  const { clientWidth: largura, clientHeight: altura } = $('faixa-fundo');
  const [larguraDaFoto, alturaDaFoto] = [imagem.naturalWidth ?? imagem.width, imagem.naturalHeight ?? imagem.height];
  return alturaDaFoto * Math.max(largura / larguraDaFoto, altura / alturaDaFoto) - altura;
}

function andar(evento) {
  if (!ajuste) return undefined;
  const passos = { ArrowUp: PASSO, ArrowDown: -PASSO };
  if (evento.key !== 'Enter' && !(evento.key in passos)) return undefined;
  evento.preventDefault();
  evento.stopPropagation();
  if (evento.key === 'Enter') return fecharAjuste(true);
  posicionar(ajuste.posicao + passos[evento.key]);
  return undefined;
}

export function ligar(dependencias) {
  deps = dependencias;
  const { protegido, comTrava } = deps;
  const fundo = $('faixa-fundo');
  $('pessoa-papel').addEventListener('click', protegido(() => {
    if (!$('pessoa-papel').hasAttribute('popovertarget')) escolher();
  }));
  $('papel-trocar').addEventListener('click', protegido(escolher));
  $('papel-ajustar').addEventListener('click', protegido(abrirAjuste));
  $('papel-remover').addEventListener('click', protegido(() => comTrava([$('papel-remover')], () => mudar(null, 'Papel de parede removido.'))));
  $('faixa-salvar').addEventListener('click', protegido(() => fecharAjuste(true)));
  $('faixa-cancelar').addEventListener('click', protegido(() => fecharAjuste(false)));
  $('faixa-subir').addEventListener('click', protegido(() => posicionar(ajuste.posicao + PASSO)));
  $('faixa-descer').addEventListener('click', protegido(() => posicionar(ajuste.posicao - PASSO)));
  $('faixa-de-novo').addEventListener('click', protegido(async () => {
    focarBotao();
    await mostrar(papel);
  }));
  fundo.addEventListener('keydown', protegido(andar));
  document.addEventListener('keydown', protegido((evento) => {
    if (evento.key === 'Escape') return fecharAjuste(false);
    return undefined;
  }));
  fundo.addEventListener('pointerdown', protegido((evento) => {
    if (!ajuste || evento.button !== 0) return;
    fundo.setPointerCapture(evento.pointerId);
    arraste = { ponteiro: evento.pointerId, y: evento.clientY, posicao: ajuste.posicao, sobra: sobraDaFoto() };
  }));
  fundo.addEventListener('pointermove', protegido((evento) => {
    if (!ajuste || arraste?.ponteiro !== evento.pointerId || arraste.sobra <= 0) return;
    posicionar(arraste.posicao - ((evento.clientY - arraste.y) / arraste.sobra) * 100);
  }));
  fundo.addEventListener('pointerup', protegido(() => {
    arraste = null;
  }));
  fundo.addEventListener('pointercancel', protegido(() => {
    if (ajuste && arraste) posicionar(arraste.posicao);
    arraste = null;
  }));
}
