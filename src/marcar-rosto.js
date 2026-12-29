const $ = (id) => document.getElementById(id);
const MENOR = 0.03;
const MAIOR = 1;
const INICIAL = 0.25;
const PASSO = 0.02;
const LADO_DA_LUPA = 88;
const FOLGA_DO_TOQUE = 8;

let quadro = null;
let arraste = null;
let aoErro = () => {};

const imagem = () => $('marcar-imagem');
const entre = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

function medidas() {
  const { naturalWidth: largura, naturalHeight: altura } = imagem();
  return { largura, altura, menorLado: Math.min(largura, altura) };
}

function pintar() {
  const { largura, altura, menorLado } = medidas();
  if (!largura) return;
  const lado = quadro.lado * menorLado;
  quadro.x = entre(quadro.x, lado / 2, largura - lado / 2);
  quadro.y = entre(quadro.y, lado / 2, altura - lado / 2);
  Object.assign($('marcar-quadro').style, {
    left: `${((quadro.x - lado / 2) / largura) * 100}%`,
    top: `${((quadro.y - lado / 2) / altura) * 100}%`,
    width: `${(lado / largura) * 100}%`,
    height: `${(lado / altura) * 100}%`,
  });
  $('marcar-tamanho').value = Math.sqrt(quadro.lado);
  const lupa = $('marcar-lupa').getContext('2d');
  lupa.imageSmoothingQuality = 'high';
  lupa.drawImage(imagem(), quadro.x - lado / 2, quadro.y - lado / 2, lado, lado, 0, 0, LADO_DA_LUPA * 2, LADO_DA_LUPA * 2);
}

function pontoNaFoto(evento) {
  const caixa = imagem().getBoundingClientRect();
  const { largura, altura } = medidas();
  return { x: ((evento.clientX - caixa.left) / caixa.width) * largura, y: ((evento.clientY - caixa.top) / caixa.height) * altura };
}

function comecar(evento) {
  if (!quadro || arraste || evento.button > 0) return;
  const ponto = pontoNaFoto(evento);
  const metade = (quadro.lado * medidas().menorLado) / 2;
  const dentro = Math.abs(ponto.x - quadro.x) <= metade && Math.abs(ponto.y - quadro.y) <= metade;
  arraste = { id: evento.pointerId, inicio: [evento.clientX, evento.clientY], andou: false, antes: { ...quadro }, dx: dentro ? quadro.x - ponto.x : 0, dy: dentro ? quadro.y - ponto.y : 0 };
  $('marcar-palco').setPointerCapture(evento.pointerId);
  mover(evento);
}

function mover(evento) {
  if (arraste?.id !== evento.pointerId) return;
  if (Math.hypot(evento.clientX - arraste.inicio[0], evento.clientY - arraste.inicio[1]) > FOLGA_DO_TOQUE) arraste.andou = true;
  const ponto = pontoNaFoto(evento);
  quadro.x = ponto.x + arraste.dx;
  quadro.y = ponto.y + arraste.dy;
  pintar();
}

function soltar(evento, cancelado) {
  if (arraste?.id !== evento.pointerId) return;
  if (cancelado) quadro = arraste.antes;
  else if (!arraste.andou) Object.assign(quadro, pontoNaFoto(evento));
  arraste = null;
  pintar();
}

function tecla(evento) {
  const passo = medidas().menorLado * PASSO * (evento.shiftKey ? 4 : 1);
  const acoes = {
    ArrowLeft: () => (quadro.x -= passo),
    ArrowRight: () => (quadro.x += passo),
    ArrowUp: () => (quadro.y -= passo),
    ArrowDown: () => (quadro.y += passo),
    '+': () => (quadro.lado = entre(quadro.lado * 1.1, MENOR, MAIOR)),
    '-': () => (quadro.lado = entre(quadro.lado / 1.1, MENOR, MAIOR)),
  };
  const acao = acoes[evento.key];
  if (!acao || !quadro) return;
  evento.preventDefault();
  acao();
  pintar();
}

const seguro = (tarefa) => (evento) => {
  try {
    tarefa(evento);
  } catch (erro) {
    aoErro(erro);
  }
};

export function ligar(tratarErro) {
  aoErro = tratarErro;
  const palco = $('marcar-palco');
  palco.addEventListener('pointerdown', seguro(comecar));
  palco.addEventListener('pointermove', seguro(mover));
  palco.addEventListener('pointerup', seguro((evento) => soltar(evento, false)));
  for (const nome of ['pointercancel', 'lostpointercapture']) palco.addEventListener(nome, seguro((evento) => soltar(evento, true)));
  $('marcar-quadro').addEventListener('keydown', seguro(tecla));
  $('marcar-tamanho').addEventListener('input', seguro(() => {
    if (!quadro) return;
    quadro.lado = entre(Number($('marcar-tamanho').value) ** 2, MENOR, MAIOR);
    pintar();
  }));
}

async function mostrar(endereco) {
  const nova = new Image();
  nova.src = endereco;
  await nova.decode();
  return nova;
}

export async function carregar(previa, original, aindaVale) {
  quadro = null;
  arraste = null;
  $('marcar-palco').hidden = true;
  $('marcar-lendo').hidden = false;
  let mostrou = false;
  const usar = (pronta) => {
    if (!aindaVale()) return;
    const antes = medidas();
    imagem().src = pronta.src;
    const { naturalWidth: largura, naturalHeight: altura } = pronta;
    return imagem().decode().then(() => {
      if (!aindaVale()) return;
      quadro = quadro ? { ...quadro, x: (quadro.x / antes.largura) * largura, y: (quadro.y / antes.altura) * altura } : { x: largura / 2, y: altura / 2, lado: INICIAL };
      $('marcar-palco').style.setProperty('--proporcao', largura / altura);
      $('marcar-lendo').hidden = true;
      $('marcar-palco').hidden = false;
      mostrou = true;
      pintar();
    });
  };
  if (previa) await previa.then(mostrar).then(usar).catch(() => {});
  try {
    await usar(await mostrar(await original));
  } catch (erro) {
    if (!mostrou) throw erro;
  }
}

export function marca() {
  if (!quadro) return null;
  const { largura, altura, menorLado } = medidas();
  const lado = quadro.lado * menorLado;
  const caixa = [(quadro.x - lado / 2) / largura, (quadro.y - lado / 2) / altura, lado / largura, lado / altura].map((valor) => Math.round(valor * 10000) / 10000);
  const escala = 400 / menorLado;
  return { caixa, tamanho: [Math.round(largura * escala), Math.round(altura * escala)] };
}

export const lupa = () => $('marcar-lupa');

export function limpar() {
  quadro = null;
  arraste = null;
  imagem().removeAttribute('src');
}
