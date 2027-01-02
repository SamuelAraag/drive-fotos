import { analisar, diaEmTexto, fmtTamanho } from './foto.js';
import { abrirAjuda, agendarTutorial, avisarTutorial, ehMac, garantirParadaNaGrade, ligarAtalhos, seguirFoco, temTeclado } from './atalhos.js';
import { ligarGestos } from './gestos.js';
import { arrumarFilhos, criarJanela } from './janela-da-grade.js';
import * as rostinhos from './janela-de-rostinhos.js';
import { ligarBarraDeAnos } from './barra-de-anos.js';
import { animarOQueAparece, avisarSalto, estaTocando, voltarAoInicio } from './volta-ao-inicio.js';
import { BASE_DE_TESTES, REPO_DADOS, lerToken } from './github.js';
import { giroDe, marcarGiro } from './giros.js';
import { abrirImagem, marcarEspera, marcarFalha, mostrarQuandoAbrir } from './imagem.js';
import { VERSAO_ATUAL } from './novidades.dados.js';

const $ = (id) => document.getElementById(id);

const TELAS = ['carregando', 'erro', 'principal', 'sem-data', 'pessoas'];
const FIM_PUXAR = 64;
const TELAS_ATE_O_BOTAO_DE_INICIO = 2;
const TELAS_COM_ROLAGEM_SUAVE = 5;
let atualizacaoOcupada = false;

$('login-repo').textContent = REPO_DADOS;
$('base-de-testes').hidden = !BASE_DE_TESTES;
$('versao').textContent = VERSAO_ATUAL;
if ($('mais-versao')) $('mais-versao').textContent = VERSAO_ATUAL;

const ENTRADA_DA_TELA = { duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };
let telaNaFrente = null;

function entrarNaTela(nome) {
  const chave = nome === 'principal' ? `${nome} ${location.hash === '#favoritas'}` : nome;
  if (chave === telaNaFrente) return;
  telaNaFrente = chave;
  if (!nome || nome === 'carregando' || nome === 'pessoas' || !podeAnimar()) return;
  animarOQueAparece($(`tela-${nome}`), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], ENTRADA_DA_TELA);
}

export function mostrarTela(nome) {
  if (nome && nome !== 'carregando' && !$('tela-carregando').hidden) voarLogoParaOTopo();
  for (const tela of TELAS) $(`tela-${tela}`).hidden = tela !== nome;
  $('atualizar').hidden = !lerToken();
  if ($('mais-abrir')) $('mais-abrir').hidden = !lerToken();
  else $('sair').hidden = !lerToken();
  for (const id of ['buscar', 'buscar-celular']) $(id).hidden = !lerToken() || !nome || nome === 'carregando' || nome === 'erro';

  entrarNaTela(nome);
  if (nome !== 'principal') $('uso').hidden = true;
  seguirFoco();
}

export function atualizarOcupado(ocupado) {
  atualizacaoOcupada = ocupado;
  $('atualizar').disabled = ocupado || document.body.classList.contains('modo-selecao');
  $('atualizar').classList.toggle('botao--girando', ocupado);
  $('atualizar').setAttribute('aria-label', ocupado ? 'Atualizando' : 'Atualizar');
  $('atualizar-texto').textContent = ocupado ? 'Atualizando...' : 'Atualizar';
}

export function mostrarSincronia(texto) {
  $('sincronia').textContent = texto;
}

export function erroAoAtualizar(mensagem) {
  const aviso = $('atualizar-erro');
  const estavaEscondido = aviso.hidden;
  if (estavaEscondido === !mensagem && $('atualizar-erro-texto').textContent === (mensagem ?? '')) return;
  mantendoOLugar(() => {
    aviso.hidden = !mensagem;
    $('atualizar-erro-texto').textContent = mensagem ?? '';
  });
  if (mensagem && estavaEscondido && podeAnimar()) animar(aviso, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
}

export function principalNaTela() {
  return !$('tela-principal').hidden;
}

function ligarPuxar(aoSoltar, podePuxarAgora) {
  const raiz = document.documentElement;
  let inicio = null;
  let distancia = 0;
  let recarregando = false;

  let fimDaSoltura = null;

  const definir = (px) => {
    distancia = px;
    raiz.classList.toggle('puxando', px > 0);
    raiz.style.setProperty('--puxar', `${px}px`);
    const progresso = Math.min(1, px / FIM_PUXAR);
    raiz.style.setProperty('--puxar-progresso', progresso);
    $('puxar-arco').style.strokeDashoffset = 100 - progresso * 100;
    $('puxar').classList.toggle('puxar--cheio', px >= FIM_PUXAR);
  };

  const soltar = () => {
    raiz.classList.add('puxar-soltando');
    clearTimeout(fimDaSoltura);
    fimDaSoltura = setTimeout(() => raiz.classList.remove('puxar-soltando'), 400);
  };

  const aoMover = (evento) => {
    if (inicio == null) return;
    const arrasto = evento.touches[0].clientY - inicio;
    if (arrasto <= 0 || scrollY > 0) {
      if (distancia) definir(0);
      return;
    }

    if (evento.cancelable) evento.preventDefault();

    definir(arrasto / 2);
  };

  addEventListener(
    'touchstart',
    (evento) => {
      const podePuxar =
        !recarregando && evento.touches.length === 1 && scrollY <= 0 && !document.querySelector('dialog[open]') && podePuxarAgora();
      inicio = podePuxar ? evento.touches[0].clientY : null;
      clearTimeout(fimDaSoltura);
      raiz.classList.remove('puxar-soltando');
      removeEventListener('touchmove', aoMover);
      if (podePuxar) addEventListener('touchmove', aoMover, { passive: false });
    },
    { passive: true },
  );

  const aoTerminar = () => {
    removeEventListener('touchmove', aoMover);
    if (inicio == null) return;
    inicio = null;
    soltar();
    if (distancia < FIM_PUXAR) {
      definir(0);
      return;
    }
    recarregando = true;
    definir(FIM_PUXAR);
    $('puxar-arco').style.strokeDashoffset = 25;
    $('puxar').classList.add('puxar--recarregando');
    Promise.resolve(aoSoltar()).finally(() => {
      recarregando = false;
      $('puxar').classList.remove('puxar--recarregando');
      soltar();
      definir(0);
    });
  };

  addEventListener('touchend', aoTerminar);

  addEventListener('touchcancel', () => {
    removeEventListener('touchmove', aoMover);
    inicio = null;
    if (!recarregando) definir(0);
  });
}

export function usarMiniaturas(baixar) {
  baixarAtual = baixar;
}

export function focarTela(nome) {
  $(`tela-${nome}`).querySelector('h2').focus();
}

export function renderErro(mensagem) {
  $('erro-mensagem').textContent = mensagem;
}

function el(tag, classe, texto) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto != null) no.textContent = texto;
  return no;
}

function dataDoDia(dia) {
  return new Date(Number(dia.slice(0, 4)), Number(dia.slice(4, 6)) - 1, Number(dia.slice(6, 8)));
}

const DIA_DESTE_ANO = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
const MES_COM_ANO = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const DIA_COM_ANO = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

function tituloDoDia(dia) {
  const data = dataDoDia(dia);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const distancia = Math.round((hoje - data) / 86400000);
  if (distancia === 0) return 'Hoje';
  if (distancia === 1) return 'Ontem';

  const texto = (data.getFullYear() === hoje.getFullYear() ? DIA_DESTE_ANO : DIA_COM_ANO).format(data);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function mesDoDia(dia) {
  const texto = MES_COM_ANO.format(dataDoDia(dia));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function descricaoDaFoto(foto) {
  const dia = dataDoDia(foto.dia).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `Foto de ${dia}, ${foto.hora.slice(0, 2)}:${foto.hora.slice(2, 4)}`;
}

const MINIATURAS_NA_GRADE = 1000;
let observador = null;
let quadrosComMiniatura = [];
const baixarDoQuadro = new WeakMap();
const fotoDoQuadro = new WeakMap();
const jaMostradas = new Set();

function carregarQuadro(quadro) {
  const pedido = baixarDoQuadro.get(quadro);
  const { foto, baixar } = pedido;
  pedido.pedida = true;
  quadro.classList.add('brilho');
  baixar(foto.miniatura).then(abrirImagem).then(
    (imagem) => {
      if (!quadro.isConnected) return;
      imagem.className = jaMostradas.has(foto.miniatura) ? 'grade__imagem' : 'grade__imagem grade__imagem--nova';
      imagem.addEventListener('animationend', () => imagem.classList.remove('grade__imagem--nova'), { once: true });
      jaMostradas.add(foto.miniatura);
      imagem.alt = '';
      marcarGiro(imagem, giroDe(foto));
      quadro.classList.remove('brilho');
      quadro.querySelector('.grade__botao').append(imagem);
      pedido.carregada = true;
      quadrosComMiniatura.push(quadro);
      aliviarGrade();
    },
    (falha) => {
      if (falha?.name !== 'AbortError') {
        observador?.unobserve(quadro);
        pedido.falhou = true;
        marcarSemMiniatura(quadro, foto);
        return;
      }

      pedido.pedida = false;
      quadro.classList.remove('brilho');
      if (observador && quadro.isConnected) {
        observador.unobserve(quadro);
        observador.observe(quadro);
      }
    },
  );
}

export function repetirMiniaturas() {
  for (const quadro of $('grade').querySelectorAll('.grade__quadro--vazio')) {
    const pedido = baixarDoQuadro.get(quadro);
    if (!pedido?.falhou) continue;
    pedido.falhou = false;
    pedido.pedida = false;
    quadro.classList.remove('grade__quadro--vazio');
    marcarFavoritaNoQuadro(quadro, pedido.foto, ehFavoritaNaGrade(pedido.foto));
    observador?.observe(quadro);
  }
  for (const item of $('favoritas-faixa')?.querySelectorAll('[data-falhou]') ?? []) carregarItemDaFaixa(item);
}

function aliviarGrade() {
  let sobra = quadrosComMiniatura.length - MINIATURAS_NA_GRADE;
  if (sobra <= 0) return;
  const ficam = [];
  for (const quadro of quadrosComMiniatura) {
    const pedido = baixarDoQuadro.get(quadro);
    if (!quadro.isConnected || !pedido) continue;
    if (sobra > 0 && !pedido.perto) {
      quadro.querySelector('.grade__imagem')?.remove();
      pedido.carregada = false;
      pedido.pedida = false;
      pedido.baixar.soltar?.(pedido.foto.miniatura);
      sobra--;
    } else {
      ficam.push(quadro);
    }
  }
  quadrosComMiniatura = ficam;
}

function marcarSemMiniatura(quadro, foto) {
  quadro.classList.remove('brilho');
  quadro.classList.add('grade__quadro--vazio');
  quadro.querySelector('.grade__botao').setAttribute('aria-label', `${descricaoDaFoto(foto)}, sem miniatura`);
}

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const SUAVE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const TEMPO_DO_HOLOFOTE = 900;
const ESPERA_PARA_TRAZER = 450;

let destaqueId = null;
let distantes = [];
let atalhoDeRepetidas = false;
let voo = null;
let fotosPorId = new Map();
let idsDoDia = new Map();
let baixarAtual = null;

const quadroDe = (id) => {
  const seletor = `[data-id="${id}"]`;
  const quadro = $('grade').querySelector(seletor);
  if (!fotosPorId.has(id)) return quadro;
  janela.usarFoto(fotosPorId.get(id));
  return $('grade').querySelector(seletor);
};

const naTelaPessoas = () => !$('tela-pessoas').hidden;

function centralizar(id) {
  for (let vez = 0; vez < 2; vez++) {
    const daPessoa = naTelaPessoas();
    (daPessoa ? rostinhos.rostinhoDaFoto(id) : quadroDe(id))?.scrollIntoView({ block: 'center', behavior: 'instant' });
    (daPessoa ? rostinhos : janela).ajustar();
  }
  avisarSalto();
}

function trazerParaALista(id) {
  const estavaFora = naTelaPessoas() ? rostinhos.trazerRostinho(id) : !$('tela-principal').hidden && fotosPorId.has(id) && janela.trazerFoto(fotosPorId.get(id));
  if (!estavaFora) return false;
  centralizar(id);
  return true;
}

export function lugarNaLista() {
  const quadro = [...$('grade').querySelectorAll('.grade__quadro')].find((cada) => cada.getBoundingClientRect().bottom > 0);
  return { y: scrollY, id: quadro?.dataset.id ?? null, topo: quadro?.getBoundingClientRect().top ?? 0, noInicio: janela.noInicio() };
}

export function irAoLugar(lugar) {
  rolarAoLugar(lugar);
  avisarSalto();
}

function maisPertoDe(id) {
  if (!id || fotosPorId.has(id)) return id;
  let perto = null;
  for (const outro of fotosPorId.keys()) if (outro < id && (perto === null || outro > perto)) perto = outro;
  return perto;
}

function rolarAoLugar({ y, id: idDeAntes, topo, noInicio }) {
  const id = maisPertoDe(idDeAntes);
  if ((noInicio && y < innerHeight * 2) || !fotosPorId.has(id)) {
    janela.irAoInicio();
    scrollTo({ top: y, behavior: 'instant' });
    janela.ajustar();
    return;
  }
  janela.trazerFoto(fotosPorId.get(id));
  for (let vez = 0; vez < 2; vez++) {
    scrollBy({ top: (quadroDe(id)?.getBoundingClientRect().top ?? topo) - topo, behavior: 'instant' });
    janela.ajustar();
  }
}

export function irAoInicio() {
  voltarAoInicio().then(
    (voltou) => !voltou && scrollTo({ top: 0, behavior: 'instant' }),
    (erro) => {
      console.error(erro);
      scrollTo({ top: 0, behavior: 'instant' });
    },
  );
}

export function mostrarComecoDaLista() {
  janela.irAoInicio();
  scrollTo({ top: 0, behavior: 'instant' });
  janela.ajustar();
  avisarSalto();
}

const podeAnimar = () => !semMovimento.matches && !document.hidden;

function animar(no, quadros, opcoes) {
  return no.animate(quadros, { easing: SUAVE, ...opcoes });
}

function voarLogoParaOTopo() {
  const logo = $('carregando-logo');
  if (!podeAnimar() || Number(getComputedStyle(logo).opacity) < 0.5) return;
  const destino = $('logo-topo');
  const de = logo.getBoundingClientRect();
  const para = destino.getBoundingClientRect();
  const [a, b] = new DOMMatrix(getComputedStyle(logo.firstElementChild).transform).toFloat64Array();
  const giro = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  const voando = logo.cloneNode(true);
  voando.removeAttribute('id');
  voando.classList.add('carregando__logo--voando');
  voando.style.left = `${de.left}px`;
  voando.style.top = `${de.top}px`;
  document.body.append(voando);
  destino.classList.add('logo--esperando');
  const dx = para.left + para.width / 2 - (de.left + de.width / 2);
  const dy = para.top + para.height / 2 - (de.top + de.height / 2);
  animar(voando.firstElementChild, [{ transform: `rotate(${giro}deg)` }, { transform: 'rotate(360deg)' }], { duration: 520 });
  animar(voando, [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${para.width / de.width})` }], { duration: 520 })
    .finished.catch(() => {})
    .finally(() => {
      destino.classList.remove('logo--esperando');
      voando.remove();
    });
}

function marcarDestaque(quadro, chegando) {
  quadro.classList.add('grade__quadro--destaque');
  quadro.classList.toggle('grade__quadro--pousou', chegando);
  if (!quadro.querySelector('.grade__selo')) quadro.append(el('span', 'grade__selo', 'Enviada agora'));
}

function destacar(id, { comFoco }) {
  const antigo = destaqueId == null ? null : quadroDe(destaqueId);
  if (antigo && destaqueId !== id) {
    antigo.classList.remove('grade__quadro--destaque', 'grade__quadro--pousou');
    antigo.querySelector('.grade__selo')?.remove();
  }
  destaqueId = id;
  const quadro = quadroDe(id);
  if (!quadro) return;
  marcarDestaque(quadro, true);
  if (!comFoco) return;

  quadro.querySelector('.grade__botao').focus({ preventScroll: true });
  if (!podeAnimar()) return;
  $('grade').classList.add('dias--holofote');
  setTimeout(() => $('grade').classList.remove('dias--holofote'), TEMPO_DO_HOLOFOTE);
}

function estaNaTela(quadro) {
  const caixa = quadro.getBoundingClientRect();
  const visivel = Math.min(caixa.bottom, innerHeight) - Math.max(caixa.top, 0);
  return visivel >= caixa.height / 2;
}

function encerrarVoo() {
  voo?.encerrar();
}

function pendulo(id, aoPousar) {
  const quadro = quadroDe(id);
  const destino = quadro.getBoundingClientRect();
  const zona = $('zona').getBoundingClientRect();

  const origemX = zona.left + zona.width / 2 - destino.width / 2;
  const origemY = Math.max(zona.top + zona.height / 2 - destino.height / 2, -destino.height);

  const fantasma = el('div', 'voo');
  fantasma.style.width = `${destino.width}px`;
  fantasma.style.height = `${destino.height}px`;
  const foto = fotosPorId.get(id);
  if (foto?.miniatura) {
    baixarAtual(foto.miniatura).then(
      (url) => {
        const imagem = el('img', 'grade__imagem');
        imagem.alt = '';
        imagem.src = url;
        fantasma.append(imagem);
      },
      () => {},
    );
  }
  document.body.append(fantasma);
  quadro.style.visibility = 'hidden';

  const distancia = Math.hypot(destino.left - origemX, destino.top - origemY);
  const em = (fracao) =>
    `translate(${origemX + (destino.left - origemX) * fracao}px, ${origemY + (destino.top - origemY) * fracao}px)`;

  const animacao = animar(
    fantasma,
    [
      { transform: `${em(0)} rotate(0deg) scale(0.5)`, opacity: 0 },
      { transform: `${em(0.18)} rotate(-16deg) scale(0.7)`, opacity: 1, offset: 0.18 },
      { transform: `${em(0.45)} rotate(11deg) scale(0.85)`, offset: 0.45 },
      { transform: `${em(0.7)} rotate(-6deg) scale(0.95)`, offset: 0.7 },
      { transform: `${em(0.88)} rotate(3deg) scale(1)`, offset: 0.88 },
      { transform: `${em(1)} rotate(0deg) scale(1)` },
    ],
    { duration: Math.min(1100, Math.max(650, distancia * 1.1)), easing: 'ease-in-out' },
  );

  const esteVoo = {
    encerrar() {
      if (voo !== esteVoo) return;
      voo = null;
      animacao.cancel();
      fantasma.remove();
      const pouso = quadroDe(id);
      if (pouso) pouso.style.visibility = '';
      aoPousar();
    },
  };
  voo = esteVoo;
  animacao.finished.then(esteVoo.encerrar, () => {});
}

export function fotoChegou(id, { ultimaDaLeva }) {
  encerrarVoo();
  const quadro = quadroDe(id);
  if (!quadro && !fotosPorId.has(id)) return;
  if (!quadro || !estaNaTela(quadro)) {
    if (atalhoDeRepetidas) distantes = [];
    atalhoDeRepetidas = false;
    distantes.push(id);
    renderAtalho();
    return;
  }

  const pousar = () => destacar(id, { comFoco: ultimaDaLeva });
  if (podeAnimar()) pendulo(id, pousar);
  else pousar();
}

async function rolarAte(id) {
  avisarSalto(1500);
  trazerParaALista(id);
  const alvo = quadroDe(id);
  const longe = Math.abs(alvo?.getBoundingClientRect().top ?? 0) > innerHeight * TELAS_COM_ROLAGEM_SUAVE;
  alvo?.scrollIntoView({ block: 'center', behavior: semMovimento.matches || longe ? 'instant' : 'smooth' });
  let ultimo = null;
  let parado = 0;
  for (let voltas = 0; parado < 4 && voltas < 60; voltas++) {
    await new Promise((resolver) => setTimeout(resolver, 40));
    const topo = quadroDe(id)?.getBoundingClientRect().top ?? null;
    parado = topo === ultimo ? parado + 1 : 0;
    ultimo = topo;
  }
  const quadro = quadroDe(id);
  if (quadro && !estaNaTela(quadro)) quadro.scrollIntoView({ block: 'center', behavior: 'instant' });
}

function renderAtalho() {
  const barra = $('atalho');
  barra.hidden = distantes.length === 0;
  if (distantes.length === 0) return;
  const varias = distantes.length > 1;
  if (atalhoDeRepetidas) {
    $('atalho-texto').textContent = varias ? `${distantes.length} não enviadas` : 'Não enviada';
    $('atalho-ver').textContent = varias ? 'Ver a última' : 'Ver a guardada';
  } else {
    $('atalho-texto').textContent = varias ? `${distantes.length} fotos enviadas` : 'Foto enviada';
    $('atalho-ver').textContent = varias ? 'Ver a última' : 'Ver foto';
  }
  const foto = fotosPorId.get(distantes.at(-1));
  const moldura = $('atalho-foto');
  moldura.replaceChildren();
  if (foto?.miniatura) {
    baixarAtual(foto.miniatura).then(
      (url) => {
        const imagem = el('img', 'grade__imagem');
        imagem.alt = '';
        imagem.src = url;
        moldura.replaceChildren(imagem);
      },
      () => {},
    );
  }
}

async function verPeloAtalho() {
  const id = distantes.at(-1);
  const repetida = atalhoDeRepetidas;
  fecharAtalho();
  if (id == null) return;
  await rolarAte(id);

  if (repetida) quadroDe(id)?.querySelector('.grade__botao')?.focus({ preventScroll: true });
  else destacar(id, { comFoco: true });
}

function fecharAtalho() {
  distantes = [];
  atalhoDeRepetidas = false;
  renderAtalho();
}

export function repetidasNaoEnviadas(ids) {
  if (ids.length === 0) return;
  distantes = ids;
  atalhoDeRepetidas = true;
  renderAtalho();
}

export function esquecerEnvio() {
  encerrarVoo();
  destaqueId = null;
  distantes = [];
  renderAtalho();
  $('grade').classList.remove('dias--holofote');
}

const CORACAO = 'M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z';
const MAXIMO_NA_FAIXA = 24;

let ehFavoritaNaGrade = () => false;

function coracao(cheio) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cheio ? 'coracao coracao--cheio' : 'coracao');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const caminho = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  caminho.setAttribute('d', CORACAO);
  svg.append(caminho);
  return svg;
}

function marcarFavoritaNoQuadro(quadro, foto, favorita) {
  quadro.classList.toggle('grade__quadro--favorita', favorita);
  const botao = quadro.querySelector('.grade__favoritar');
  if (botao) {
    botao.setAttribute('aria-pressed', String(favorita));
    botao.setAttribute('aria-label', favorita ? 'Tirar das favoritas' : 'Favoritar');
    botao.title = favorita ? 'Tirar das favoritas (Shift+F)' : 'Favoritar (Shift+F)';
    botao.replaceChildren(coracao(favorita));
  }
  quadro.querySelector('.grade__botao').setAttribute('aria-label', `${descricaoDaFoto(foto)}${favorita ? ', favorita' : ''}`);
}

let selecaoNaGrade = { ativa: false, ids: new Set() };

function novaSecao(grupo) {
  const secao = el('section', 'dia');
  const titulo = el('h3', 'dia__titulo', tituloDoDia(grupo.dia));
  const cabeca = el('div', 'dia__cabeca');
  cabeca.dataset.dia = grupo.dia;
  const rotuloDia = el('label', 'dia__selecao');
  const caixaDia = el('input');
  caixaDia.type = 'checkbox';
  caixaDia.setAttribute('aria-label', `Selecionar todas as fotos de ${titulo.textContent}`);
  rotuloDia.append(caixaDia);
  cabeca.append(titulo, rotuloDia);
  secao.append(cabeca, el('ul', 'grade'));
  return secao;
}

function novoQuadro(foto) {
  const quadro = el('li', 'grade__quadro');
  quadro.dataset.id = foto.id;
  const botao = el('button', 'grade__botao');
  botao.type = 'button';
  botao.tabIndex = -1;
  const favoritar = el('button', 'grade__favoritar');
  favoritar.type = 'button';
  favoritar.tabIndex = -1;
  quadro.append(botao, favoritar);
  marcarFavoritaNoQuadro(quadro, foto, ehFavoritaNaGrade(foto));
  if (foto.id === destaqueId) marcarDestaque(quadro, false);
  if (foto.id === foraDaGrade) {
    quadro.style.visibility = 'hidden';
    quadroEscondido = quadro;
  }
  if (foto.miniatura) {
    baixarDoQuadro.set(quadro, { foto, baixar: baixarAtual });
    observador.observe(quadro);
  } else {
    marcarSemMiniatura(quadro, foto);
  }
  return quadro;
}

function serveParaAFoto(quadro, foto) {
  const antes = quadro && fotoDoQuadro.get(quadro);
  return Boolean(antes) && antes.sha === foto.sha && antes.miniatura === foto.miniatura;
}

function atualizarQuadro(quadro, foto) {
  const pedido = baixarDoQuadro.get(quadro);
  if (pedido) pedido.foto = foto;
  const favorita = ehFavoritaNaGrade(foto);
  if (quadro.classList.contains('grade__quadro--favorita') !== favorita) {
    marcarFavoritaNoQuadro(quadro, foto, favorita);
    if (quadro.classList.contains('grade__quadro--vazio')) marcarSemMiniatura(quadro, foto);
  }
  const imagem = quadro.querySelector('.grade__imagem');
  if (imagem) marcarGiro(imagem, giroDe(foto));
}

function marcarCaixaDoDia(caixa, dia, ids) {
  const doDia = idsDoDia.get(dia) ?? [];
  const marcadas = doDia.filter((id) => ids.has(id)).length;
  caixa.checked = doDia.length > 0 && marcadas === doDia.length;
  caixa.indeterminate = marcadas > 0 && marcadas < doDia.length;
}

function desenharGrupo(grupo, { secoes = new Map(), quadros = new Map() } = {}) {
  const selecao = selecaoNaGrade;
  const secao = secoes.get(grupo.chave) ?? novaSecao(grupo);
  const titulo = secao.querySelector('.dia__titulo');
  const caixaDia = secao.querySelector('.dia__selecao input');
  if (titulo.textContent !== tituloDoDia(grupo.dia)) {
    titulo.textContent = tituloDoDia(grupo.dia);
    caixaDia.setAttribute('aria-label', `Selecionar todas as fotos de ${titulo.textContent}`);
  }
  const doGrupo = grupo.fotos.map((foto) => {
    let quadro = quadros.get(foto.id);
    if (serveParaAFoto(quadro, foto)) atualizarQuadro(quadro, foto);
    else quadro = novoQuadro(foto);
    fotoDoQuadro.set(quadro, foto);
    const selecionada = selecao.ids.has(foto.id);
    quadro.classList.toggle('grade__quadro--selecionado', selecionada);
    const botao = quadro.querySelector('.grade__botao');
    if (selecao.ativa) botao.setAttribute('aria-pressed', String(selecionada));
    else botao.removeAttribute('aria-pressed');
    return quadro;
  });
  arrumarFilhos(secao.querySelector('.grade'), doGrupo);
  marcarCaixaDoDia(caixaDia, grupo.dia, selecao.ids);
  return secao;
}

function soltarQuadros(quadros) {
  const saem = new Set(quadros);
  for (const quadro of quadros) {
    observador?.unobserve(quadro);
    const pedido = baixarDoQuadro.get(quadro);
    if (pedido?.carregada) pedido.baixar.soltar?.(pedido.foto.miniatura);
    else if (pedido?.pedida) {
      pedido.baixar.cancelar?.(pedido.foto.miniatura);
      pedido.baixar.soltar?.(pedido.foto.miniatura);
    }
  }
  quadrosComMiniatura = quadrosComMiniatura.filter((quadro) => !saem.has(quadro));
}

const pincel = document.createElement('canvas').getContext('2d');

function amostraDeDia() {
  const amostra = document.createElement('div');
  amostra.className = 'dia';
  amostra.innerHTML = '<div class="dia__cabeca"><h3 class="dia__titulo">Hoje</h3><label class="dia__selecao"><input type="checkbox"></label></div><ul class="grade"></ul>';
  return amostra;
}

function medirGrade() {
  const grade = $('grade');
  const largura = grade.getBoundingClientRect().width;
  if (largura === 0) return null;
  const montado = grade.querySelector('.dia');
  const dia = montado ?? amostraDeDia();
  if (!montado) grade.append(dia);
  const estilo = getComputedStyle(grade);
  const cabeca = dia.querySelector('.dia__cabeca');
  const letra = getComputedStyle(dia.querySelector('.dia__titulo'));
  const selecionando = grade.classList.contains('grade--selecao');
  const extra = selecionando ? dia.querySelector('.dia__selecao').getBoundingClientRect().width + parseFloat(getComputedStyle(cabeca).columnGap) : 0;
  pincel.font = `${letra.fontWeight} ${letra.fontSize} ${letra.fontFamily}`;
  const medida = {
    largura,
    colunas: Number(estilo.getPropertyValue('--colunas')),
    vao: parseFloat(getComputedStyle(dia.querySelector('.grade')).columnGap),
    vaoDaLinha: parseFloat(estilo.rowGap),
    vaoDoDia: parseFloat(estilo.columnGap),
    umPorLinha: !matchMedia('(min-width: 900px)').matches,
    alturaDoTitulo: cabeca.getBoundingClientRect().height,
    larguraDoTitulo: (qual) => pincel.measureText(tituloDoDia(qual)).width + extra,
  };
  if (!montado) dia.remove();
  return medida;
}

const janela = criarJanela({
  grade: $('grade'),
  regua: document.querySelector('.cabeca-da-grade'),
  quadros: '.grade__quadro',
  chaveDoQuadro: (quadro) => quadro.dataset.id,
  medir: medirGrade,
  desenharGrupo,
  soltarQuadros,
  marcosDo: ({ dia }) => [{ parte: 0, texto: mesDoDia(dia) }],
  emUso: (no) => no.contains(document.activeElement) || (quadroEscondido !== null && no.contains(quadroEscondido)),
  aoMudar: garantirParadaNaGrade,
  aoTrocarDeFaixa: (noInicio) => $('tela-principal').classList.toggle('longe-do-inicio', !noInicio),
});

const barraDeAnos = ligarBarraDeAnos({ telas: [$('tela-principal')], lista: janela });

function redesenharGrade(grupos) {
  janela.redesenhar(grupos);
  garantirParadaNaGrade();
}

let entradasAdiadas = [];
let saidaDaFaixa = null;

function itemDaFaixa(foto) {
  const item = el('li', 'favoritas__item');
  item.dataset.id = foto.id;
  const botao = el('button');
  botao.type = 'button';
  botao.dataset.abrir = foto.id;
  botao.setAttribute('aria-label', `Abrir favorita, ${descricaoDaFoto(foto)}`);
  botao.append(el('span', 'favoritas__data', tituloDoDia(foto.dia)));
  item.append(botao);
  fotoDoQuadro.set(item, foto);
  if (foto.miniatura && baixarAtual) carregarItemDaFaixa(item);
  return item;
}

function carregarItemDaFaixa(item) {
  const foto = fotoDoQuadro.get(item);
  delete item.dataset.falhou;
  item.classList.add('brilho');
  baixarAtual.ateChegar(foto.miniatura).then(abrirImagem).then(
    (imagem) => {
      item.classList.remove('brilho');
      imagem.className = 'grade__imagem--nova';
      imagem.addEventListener('animationend', () => imagem.classList.remove('grade__imagem--nova'), { once: true });
      imagem.alt = '';
      marcarGiro(imagem, giroDe(foto));
      item.querySelector('button').prepend(imagem);
    },
    () => {
      item.classList.remove('brilho');
      item.dataset.falhou = '';
    },
  );
}

function corDaFavorita() {
  return getComputedStyle(document.documentElement).getPropertyValue('--favorita').trim();
}

function entrarNaFaixa(item, atraso = 0) {
  const cor = corDaFavorita();
  animar(item, [{ opacity: 0, transform: 'scale(0.6) translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: atraso, fill: 'backwards' });
  item.animate(
    [
      { boxShadow: '0 0 0 0 transparent' },
      { boxShadow: `0 0 0 3px ${cor}, 0 0 28px 4px ${cor}73`, offset: 0.3 },
      { boxShadow: '0 0 0 0 transparent' },
    ],
    { duration: 1400, delay: atraso, easing: 'ease-out' },
  );
}

function pulsarContagemDeFavoritas() {
  animar($('favoritas-quantas'), [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', color: corDaFavorita() }, { transform: 'scale(1)' }], { duration: 420 });
}

function animarEntradas(ids) {
  if (!podeAnimar() || $('favoritas-destaque').hidden) return;
  const faixa = $('favoritas-faixa');
  if (faixa.scrollLeft > 0) faixa.scrollTo({ left: 0, behavior: 'smooth' });
  ids.forEach((id, posicao) => {
    const item = faixa.querySelector(`[data-id="${id}"]`);
    if (item) entrarNaFaixa(item, posicao * 90);
  });
  if (ids.length) pulsarContagemDeFavoritas();
}

async function sairDaFaixa(ids) {
  const itens = ids.map((id) => $('favoritas-faixa').querySelector(`[data-id="${id}"]`)).filter(Boolean);
  if (!podeAnimar() || itens.length === 0) return;
  await Promise.all(itens.map((item) => animar(item, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.7)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {})));
}

export async function renderFavoritas({ lista, filtro, entrando = [] }) {
  const secao = $('favoritas-destaque');
  if (!secao) return;
  const faixa = $('favoritas-faixa');
  const telaJaAberta = !$('tela-principal').hidden;
  const visiveis = lista.slice(0, MAXIMO_NA_FAIXA);
  const novosIds = new Set(visiveis.map((foto) => foto.id));
  const saindo = [...faixa.querySelectorAll('[data-id]')].map((item) => item.dataset.id).filter((id) => !novosIds.has(id));
  const espera = saidaDaFaixa;
  saidaDaFaixa = (async () => {
    await espera;
    if (!filtro && !secao.hidden) await sairDaFaixa(saindo);
  })();
  await saidaDaFaixa;

  const quantas = lista.length === 1 ? '· 1 foto' : `· ${lista.length.toLocaleString('pt-BR')} fotos`;
  const estavaEscondida = secao.hidden;
  secao.hidden = filtro || lista.length === 0;
  $('favoritas-filtro').hidden = !filtro;
  $('favoritas-vazia').hidden = !filtro || lista.length > 0;
  $('favoritas-quantas').textContent = quantas;
  $('favoritas-filtro-quantas').textContent = quantas;
  if (secao.hidden) {
    faixa.replaceChildren();
    return;
  }

  const antes = new Map([...faixa.querySelectorAll('[data-id]')].map((item) => [item.dataset.id, item]));
  const posicoes = new Map([...antes].map(([id, item]) => [id, item.getBoundingClientRect()]));
  arrumarFilhos(faixa, visiveis.map((foto) => {
    const item = antes.get(foto.id);
    if (!serveParaAFoto(item, foto)) return itemDaFaixa(foto);
    fotoDoQuadro.set(item, foto);
    const imagem = item.querySelector('img');
    if (imagem) marcarGiro(imagem, giroDe(foto));
    return item;
  }));
  for (const item of faixa.children) item.getAnimations().forEach((animacao) => animacao.cancel());

  if (!podeAnimar()) return;
  if (estavaEscondida && telaJaAberta) animar(secao, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 360 });
  for (const item of faixa.querySelectorAll('[data-id]')) {
    const de = posicoes.get(item.dataset.id);
    if (!de) continue;
    const x = de.left - item.getBoundingClientRect().left;
    if (Math.abs(x) > 1) animar(item, [{ transform: `translateX(${x}px)` }, { transform: 'none' }], { duration: 520 });
  }
  const chegando = entrando.filter((id) => novosIds.has(id));
  if (chegando.length === 0) return;
  if ($('visor').open) entradasAdiadas.push(...chegando);
  else animarEntradas(chegando);
}

export function marcarFavorita(id, foto, favorita) {
  const quadro = $('grade').querySelector(`[data-id="${id}"]`);
  if (quadro) {
    marcarFavoritaNoQuadro(quadro, foto, favorita);
    if (!podeAnimar()) return;
    const icone = quadro.querySelector('.grade__favoritar .coracao');
    if (icone) animar(icone, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.5 }, { transform: 'none' }], { duration: 420 });
  }
}

export function marcarFavoritaNoVisor(favorita, { avisar = false } = {}) {
  const botao = $('visor-favoritar');
  if (!botao) return;
  botao.setAttribute('aria-pressed', String(favorita));
  botao.title = favorita ? 'Tirar das favoritas (Shift+F)' : 'Favoritar (Shift+F)';
  botao.querySelector('.visor__rotulo').textContent = favorita ? 'Tirar das favoritas' : 'Favoritar';
  if (!avisar) return;
  avisarTutorial('favoritar');
  const icone = botao.querySelector('.coracao');
  icone.classList.remove('pulsa');
  void icone.getBoundingClientRect();
  if (podeAnimar()) icone.classList.add('pulsa');
  confirmarNoVisor(favorita ? 'Adicionada às favoritas' : 'Saiu das favoritas');
}

export function limparPrincipal() {
  observador?.disconnect();
  observador = null;
  quadrosComMiniatura = [];
  janela.limpar();
}

function mantendoOLugar(mudar) {
  const naTela = [];
  if (scrollY > 0 && !$('tela-principal').hidden) {
    for (const quadro of $('grade').querySelectorAll('.grade__quadro')) {
      const { top, bottom } = quadro.getBoundingClientRect();
      if (bottom <= 0) continue;
      if (top >= innerHeight) break;
      naTela.push({ quadro, top });
    }
  }
  mudar();
  const ancora = naTela.find(({ quadro }) => quadro.isConnected);
  const andou = ancora ? ancora.quadro.getBoundingClientRect().top - ancora.top : 0;
  if (andou) scrollBy({ top: andou, behavior: 'instant' });
  avisarSalto();
}

function posicoesVisiveis() {
  const posicoes = new Map();
  if (!podeAnimar()) return posicoes;
  for (const no of $('grade').querySelectorAll('[data-id], [data-dia]')) {
    const caixa = no.getBoundingClientRect();
    if (caixa.height === 0 || caixa.bottom < -innerHeight || caixa.top > innerHeight * 2) continue;
    posicoes.set(no.dataset.id ?? `dia:${no.dataset.dia}`, caixa);
  }
  return posicoes;
}

function deslizarDe(posicoes) {
  for (const no of $('grade').querySelectorAll('[data-id], [data-dia]')) {
    const de = posicoes.get(no.dataset.id ?? `dia:${no.dataset.dia}`);
    if (!de) continue;
    const para = no.getBoundingClientRect();
    if (para.height === 0) continue;
    const dx = de.left - para.left;
    const dy = de.top - para.top;
    if (dx || dy) animar(no, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 300 });
  }
}

export function prepararSaida(ids) {
  if (!podeAnimar()) return () => {};
  const saem = new Set(ids);
  const copias = [];
  for (const quadro of $('grade').querySelectorAll('[data-id]')) {
    if (!saem.has(quadro.dataset.id)) continue;
    const caixa = quadro.getBoundingClientRect();
    if (caixa.bottom < 0 || caixa.top > innerHeight) continue;
    const copia = quadro.cloneNode(true);
    delete copia.dataset.id;
    copia.inert = true;
    copia.classList.add('grade__quadro--saindo');
    Object.assign(copia.style, { left: `${caixa.left}px`, top: `${caixa.top}px`, width: `${caixa.width}px`, height: `${caixa.height}px` });
    copias.push(copia);
  }
  return () => {
    document.body.append(...copias);
    for (const copia of copias) {
      const saida = animar(copia, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.6)' }], { duration: 260, fill: 'forwards' });
      saida.finished.catch(() => {}).then(() => copia.remove());
    }
  };
}

export function renderPrincipal(grupos, { total, espaco }, baixar, selecao = { ativa: false, ids: new Set() }, { ehFavorita = () => false } = {}) {
  ehFavoritaNaGrade = ehFavorita;
  encerrarVoo();
  const posicoes = posicoesVisiveis();
  baixarAtual = baixar;
  fotosPorId = new Map(grupos.flatMap((grupo) => grupo.fotos).map((foto) => [foto.id, foto]));
  idsDoDia = new Map(grupos.map(({ dia, fotos }) => [dia, fotos.map(({ id }) => id)]));
  $('principal-vazia').hidden = total > 0;

  $('uso').hidden = total === 0;
  $('uso-valor').textContent = `${fmtTamanho(espaco)} usados`;
  $('uso-detalhe').textContent = total === 1 ? '1 foto' : `${total.toLocaleString('pt-BR')} fotos`;
  atualizarSelecao(selecao.ativa, selecao.ids, total);

  observador ??= new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        const quadro = entrada.target;
        const pedido = baixarDoQuadro.get(quadro);
        if (!pedido) continue;
        pedido.perto = entrada.isIntersecting;
        if (pedido.perto && !pedido.pedida) carregarQuadro(quadro);
        else if (!pedido.perto && pedido.pedida && !pedido.carregada) pedido.baixar.cancelar?.(pedido.foto.miniatura);
      }
    },
    { rootMargin: '400px 0px' },
  );

  selecaoNaGrade = selecao;
  mantendoOLugar(() => redesenharGrade(grupos));
  janela.ajustar();
  barraDeAnos.atualizar();
  deslizarDe(posicoes);
  if (total > 0) agendarTutorial();
}

export function atualizarSelecao(ativa, ids, total, todasFavoritas = false) {
  selecaoNaGrade = { ativa, ids };
  const favoritar = $('favoritar-selecionadas');
  if (favoritar) {
    favoritar.disabled = ids.size === 0;
    $('favoritar-selecionadas-texto').textContent = todasFavoritas ? 'Tirar das favoritas' : 'Favoritar';
  }
  const mudouOModo = $('grade').classList.contains('grade--selecao') !== ativa;
  const trocarModo = () => {
    document.body.classList.toggle('modo-selecao', ativa);
    $('grade').classList.toggle('grade--selecao', ativa);
    if (mudouOModo) janela.remedir();
  };
  if (mudouOModo) mantendoOLugar(trocarModo);
  else trocarModo();
  $('selecao-topo').hidden = total === 0 || ativa;
  $('barra-selecao').hidden = !ativa;
  $('zona').disabled = ativa;
  $('zona-entrada').disabled = ativa;
  $('atualizar').disabled = atualizacaoOcupada || ativa;
  $('buscar').disabled = ativa;
  $('selecao-contagem').textContent = `${ids.size} ${ids.size === 1 ? 'foto selecionada' : 'fotos selecionadas'}`;
  $('apagar-selecionadas').disabled = ids.size === 0;

  for (const quadro of $('grade').querySelectorAll('.grade__quadro')) {
    const selecionada = ids.has(quadro.dataset.id);
    quadro.classList.toggle('grade__quadro--selecionado', selecionada);
    const botao = quadro.querySelector('.grade__botao');
    if (ativa) botao.setAttribute('aria-pressed', String(selecionada));
    else botao.removeAttribute('aria-pressed');
  }
  for (const cabeca of $('grade').querySelectorAll('.dia__cabeca')) {
    marcarCaixaDoDia(cabeca.querySelector('input'), cabeca.dataset.dia, ids);
  }
}

const CHAVE_PAINEL = 'drive-fotos.painel';
const telaLarga = matchMedia('(min-width: 900px)');

let noVisor = null;
let prontaNoVisor = null;
let proporcaoNoVisor = null;
let ficha = null;
let foraDaGrade = null;
let quadroEscondido = null;
let camadaDoAmbiente = 0;
let fechando = false;
const analises = new Map();

const ZOOM_DO_DUPLO_TOQUE = 2.5;
const ZOOM_MAXIMO = 4;
const FOLGA_DA_PINCA = 0.3;
const PASSA_COM = 48;
const FECHA_COM = 0.22;
const VELOCIDADE_QUE_CONFIRMA = 0.45;
const ENCOLHE_ATE = 0.85;

let zoom = { escala: 1, x: 0, y: 0 };
let zoomDeAntes = null;
let fimDoAssento = null;
let sentidoDaPassagem = 0;
let tocouEm = 0;

const entre = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

function zoomMaximo() {
  const largura = $('visor-foto').offsetWidth;
  const original = $('visor-original');
  return Math.max(ZOOM_MAXIMO, largura ? (estaDeLado() ? original.naturalHeight : original.naturalWidth) / largura : 0);
}

function pintarZoom() {
  const { escala, x, y } = zoom;
  $('visor-foto').style.transform = escala === 1 && x === 0 && y === 0 ? '' : `translate(${x}px, ${y}px) scale(${escala})`;
  const ampliada = escala > 1;
  $('visor').classList.toggle('visor--ampliada', ampliada);
  const botao = $('visor-zoom');
  if (!botao) return;
  botao.textContent = ampliada ? 'Reduzir' : 'Ampliar';
  botao.setAttribute('aria-pressed', String(ampliada));
}

function assentar() {
  if (semMovimento.matches) return;
  $('visor').classList.add('visor--assentando');
  clearTimeout(fimDoAssento);
  fimDoAssento = setTimeout(() => $('visor').classList.remove('visor--assentando'), 320);
}

function soltarAssento() {
  clearTimeout(fimDoAssento);
  $('visor').classList.remove('visor--assentando');
}

function definirZoom(escala, x, y, suave = false) {
  const nova = entre(escala, 1, zoomMaximo());
  const sobraX = Math.max(0, ($('visor-foto').offsetWidth * nova - $('visor-palco').clientWidth) / 2);
  const sobraY = Math.max(0, ($('visor-foto').offsetHeight * nova - $('visor-palco').clientHeight) / 2);
  zoom = { escala: nova, x: entre(x, -sobraX, sobraX), y: entre(y, -sobraY, sobraY) };
  if (suave) assentar();
  pintarZoom();
}

function zoomEmTorno(ponto, escala, de = zoom, destino = ponto) {
  const palco = $('visor-palco').getBoundingClientRect();
  const centroX = palco.left + palco.width / 2;
  const centroY = palco.top + palco.height / 2;
  return {
    escala,
    x: destino.x - centroX - (escala * (ponto.x - centroX - de.x)) / de.escala,
    y: destino.y - centroY - (escala * (ponto.y - centroY - de.y)) / de.escala,
  };
}

function alternarZoom(ponto) {
  if (zoom.escala > 1) {
    definirZoom(1, 0, 0, true);
    return;
  }
  const alvo = zoomEmTorno(ponto, ZOOM_DO_DUPLO_TOQUE);
  definirZoom(alvo.escala, alvo.x, alvo.y, true);
}

function limparGestos() {
  soltarAssento();
  zoom = { escala: 1, x: 0, y: 0 };
  pintarZoom();
  $('visor-ambiente').style.opacity = '';
  $('visor').classList.remove('visor--limpo', 'visor--arrastando');
}

const cromo = () => [$('visor-topo'), $('visor-anterior'), $('visor-proxima'), $('visor-painel'), $('visor-rodape')];

export function visorAberto() {
  return $('visor').open;
}

function painelPreferido() {
  try {
    return localStorage.getItem(CHAVE_PAINEL) !== '0';
  } catch {
    return true;
  }
}

function aplicarPainel() {
  const aberto = telaLarga.matches && painelPreferido();
  $('visor-painel').hidden = !aberto;
  $('visor-info').setAttribute('aria-pressed', String(aberto));
  ajustarFoto();
}

function alternarPainel() {
  if (!telaLarga.matches) return;
  try {
    localStorage.setItem(CHAVE_PAINEL, painelPreferido() ? '0' : '1');
  } catch {
    return;
  }
  aplicarPainel();
}

const giroNoVisor = () => (ficha ? giroDe(ficha.foto) : 0);
const estaDeLado = () => giroNoVisor() % 180 === 90;

function ajustarFoto() {
  const caixa = $('visor-foto');
  for (const imagem of [$('visor-previa'), $('visor-original')]) marcarGiro(imagem, giroNoVisor());
  if (!proporcaoNoVisor) {
    caixa.style.width = '';
    caixa.style.height = '';
    return;
  }
  const palco = $('visor-palco');
  const [largura, altura] = estaDeLado() ? [...proporcaoNoVisor].reverse() : proporcaoNoVisor;
  const escala = Math.min(palco.clientWidth / largura, palco.clientHeight / altura);
  caixa.style.width = `${Math.round(largura * escala)}px`;
  caixa.style.height = `${Math.round(altura * escala)}px`;
  caixa.style.setProperty('--largura-da-foto', caixa.style.width);
  caixa.style.setProperty('--altura-da-foto', caixa.style.height);
}

let giroAnimado = null;

export function renderGiroNoVisor() {
  if (!$('visor').open || !ficha) return;
  ajustarFoto();
  definirZoom(1, 0, 0);
  renderFicha();
}

export function marcarGiroNasListas(foto) {
  for (const imagem of document.querySelectorAll(`[data-id="${foto.id}"] img, [data-foto="${foto.id}"] img`)) marcarGiro(imagem, giroDe(foto));
}

export function girarNoVisor(foto, giro = 90) {
  const volta = giro > 180 ? giro - 360 : giro < -180 ? giro + 360 : giro;
  const caixa = $('visor-foto');
  soltarAssento();
  zoom = { escala: 1, x: 0, y: 0 };
  pintarZoom();
  const antes = giroAnimado ? new DOMMatrix(getComputedStyle(caixa).transform) : new DOMMatrix();
  const angulo = (Math.atan2(antes.b, antes.a) * 180) / Math.PI;
  const larguraAntes = caixa.offsetWidth * Math.hypot(antes.a, antes.b);
  giroAnimado?.cancel();
  giroAnimado = null;
  ajustarFoto();
  renderFicha();
  marcarGiroNasListas(foto);
  if (!podeAnimar() || !proporcaoNoVisor) return;
  const animacao = animar(caixa, [{ transform: `rotate(${angulo - volta}deg) scale(${larguraAntes / (volta % 180 === 0 ? caixa.offsetWidth : caixa.offsetHeight)})` }, { transform: 'rotate(0deg) scale(1)' }], { duration: 360 });
  giroAnimado = animacao;
  animacao.finished.catch(() => {}).finally(() => {
    if (giroAnimado === animacao) giroAnimado = null;
  });
}

let esconderSituacao = null;

export function situacaoDoGiro(situacao) {
  clearTimeout(esconderSituacao);
  avisoNoVisor(situacao === 'falhou' ? 'O giro ainda não foi salvo. O app tenta de novo em 1 minuto.' : null);
  $('visor-situacao').textContent = { salvando: 'Salvando...', salvo: 'Salvo' }[situacao] ?? '';
  $('visor-girar').setAttribute('aria-busy', String(situacao === 'salvando'));
  if (situacao === 'salvo') esconderSituacao = setTimeout(() => ($('visor-situacao').textContent = ''), 2500);
}

function trocarAmbiente(url) {
  const camadas = $('visor-ambiente').querySelectorAll('.visor__desfoque');
  camadas[camadaDoAmbiente].classList.remove('visor__desfoque--visivel');
  if (!url) return;
  camadaDoAmbiente = 1 - camadaDoAmbiente;
  camadas[camadaDoAmbiente].src = url;
  camadas[camadaDoAmbiente].classList.add('visor__desfoque--visivel');
}

let abertoPelaFaixa = false;

const quadroDoVisor = (id) => {
  if (!$('tela-pessoas').hidden) return rostinhos.rostinhoDaFoto(id) ?? $('tela-pessoas').querySelector(`[data-foto="${id}"]`);
  return (abertoPelaFaixa && $('favoritas-faixa')?.querySelector(`[data-id="${id}"]`)) || quadroDe(id);
};

let trazendo = null;

const estaNaFaixaDeFavoritas = (id) => abertoPelaFaixa && Boolean($('favoritas-faixa')?.querySelector(`[data-id="${id}"]`));

function trazerAberta(id) {
  if (estaNaFaixaDeFavoritas(id)) return;
  if (trazerParaALista(id)) tirarDaGrade(id);
}

function trazerPorTras(id, espera = ESPERA_PARA_TRAZER) {
  clearTimeout(trazendo);
  trazendo = setTimeout(() => {
    try {
      if (noVisor !== id || !$('visor').open || fechando) return;
      if (estaTocando()) trazerPorTras(id, 200);
      else trazerAberta(id);
    } catch (erro) {
      console.error(erro);
    }
  }, espera);
}

function tirarDaGrade(id) {
  devolverParaAGrade();
  quadroEscondido = quadroDoVisor(id);
  if (quadroEscondido) quadroEscondido.style.visibility = 'hidden';
  foraDaGrade = id;
}

function devolverParaAGrade() {
  const quadros = foraDaGrade == null ? [] : [quadroEscondido, quadroDe(foraDaGrade), quadroDoVisor(foraDaGrade)];
  for (const quadro of quadros) if (quadro) quadro.style.visibility = '';
  quadroEscondido = null;
  foraDaGrade = null;
}

function medirPartida(quadro) {
  const origem = quadro.getBoundingClientRect();
  const destino = $('visor-foto').getBoundingClientRect();
  const escala = origem.width / Math.min(destino.width, destino.height);
  const sobraX = Math.max(0, (destino.width - destino.height) / 2);
  const sobraY = Math.max(0, (destino.height - destino.width) / 2);
  const dx = origem.left + origem.width / 2 - (destino.left + destino.width / 2);
  const dy = origem.top + origem.height / 2 - (destino.top + destino.height / 2);
  return {
    quadro: { transform: `translate(${dx}px, ${dy}px) scale(${escala})`, clipPath: `inset(${sobraY}px ${sobraX}px)` },
    inteira: { transform: 'none', clipPath: 'inset(0px 0px)' },
  };
}

function proporcaoEmTexto(largura, altura) {
  const mdc = (a, b) => (b ? mdc(b, a % b) : a);
  const divisor = mdc(largura, altura);
  const [a, b] = [largura / divisor, altura / divisor];
  if (a <= 32 && b <= 32) return `${a}:${b}`;
  return `${(largura / altura).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}:1`;
}

const ORIGEM_DA_DATA = { nome: 'pelo nome do arquivo', informada: 'informada no envio', envio: 'data do envio' };

function renderFicha() {
  const { foto, posicao, total, nome, temNome, origem, enviadaEm } = ficha;
  const [largura, altura] = estaDeLado() ? [ficha.altura, ficha.largura] : [ficha.largura, ficha.altura];
  $('painel-tipo').textContent = `${(foto.ext ?? 'foto').toUpperCase()} · ${posicao} de ${total}`;

  $('painel-nome').textContent = nome ?? (temNome ? foto.id : 'Carregando o nome...');
  const linhas = [];
  if (largura && altura) {
    linhas.push(['Dimensões', `${largura.toLocaleString('pt-BR')} × ${altura.toLocaleString('pt-BR')} px`]);
    linhas.push(['Proporção', proporcaoEmTexto(largura, altura)]);
    linhas.push(['Megapixels', `${((largura * altura) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MP`]);
  }
  if (foto.tamanho) linhas.push(['Tamanho', fmtTamanho(foto.tamanho)]);

  const tirada = descricaoDaFoto(foto).replace('Foto de ', '');
  linhas.push(['Tirada em', ORIGEM_DA_DATA[origem] ? `${tirada} (${ORIGEM_DA_DATA[origem]})` : tirada]);
  if (enviadaEm) linhas.push(['Enviada em', enviadaEm]);
  $('painel-dados').replaceChildren(...linhas.flatMap(([termo, valor]) => [el('dt', null, termo), el('dd', null, valor)]));
}

export function dadosDoRegistro(id, registro) {
  if (noVisor !== id || !ficha) return;
  ficha.temNome = true;
  ficha.nome = registro?.nome ?? null;
  if (registro?.largura && registro?.altura) {
    ficha.largura = registro.largura;
    ficha.altura = registro.altura;
  }
  ficha.origem = registro?.origem_da_data ?? null;
  const enviada = registro?.enviada_em ? new Date(registro.enviada_em) : null;
  ficha.enviadaEm =
    enviada && !Number.isNaN(enviada.getTime())
      ? enviada.toLocaleString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : null;
  renderFicha();
}

async function mostrarAnalise(foto, url) {
  if (!analises.has(foto.miniatura)) analises.set(foto.miniatura, await analisar(url));
  const analise = analises.get(foto.miniatura);
  if (noVisor !== foto.id || !analise) return;
  const cores = analise.paleta.map(([r, g, b]) => {
    const cor = el('li');
    cor.style.background = `rgb(${r} ${g} ${b})`;
    return cor;
  });
  $('painel-paleta').replaceChildren(...cores);
  $('painel-luminancia').textContent = `${Math.round(analise.luminancia * 100)}%`;
  $('painel-analise').hidden = false;
}

export function situarNoVisor({ posicao, total, temAnterior, temProxima }) {
  $('visor-posicao').textContent = `${posicao} de ${total}`;
  $('visor-anterior').disabled = !temAnterior;
  $('visor-proxima').disabled = !temProxima;
  Object.assign(ficha, { posicao, total });
  renderFicha();
}

export function renderVisor(foto, { posicao, total, temAnterior, temProxima }) {
  noVisor = foto.id;
  trazerPorTras(foto.id);
  prontaNoVisor = null;
  proporcaoNoVisor = null;
  soltarAssento();
  zoom = { escala: 1, x: 0, y: 0 };
  pintarZoom();
  const previa = $('visor-previa');
  const original = $('visor-original');
  for (const animacao of original.getAnimations()) animacao.cancel();
  for (const imagem of [previa, original]) {
    imagem.hidden = true;
    imagem.removeAttribute('src');
  }
  original.alt = descricaoDaFoto(foto);
  $('visor-legenda').textContent = descricaoDaFoto(foto).replace('Foto de ', '');
  $('visor-erro').hidden = true;
  $('visor-carregando').hidden = false;
  $('painel-analise').hidden = true;
  situacaoDoGiro(null);
  giroAnimado?.cancel();
  estadoDoLink(null);
  confirmarNoVisor(null);
  ficha = { foto, posicao, total, nome: null, temNome: false, largura: null, altura: null, origem: null, enviadaEm: null };
  situarNoVisor({ posicao, total, temAnterior, temProxima });
  ajustarFoto();

  if (!foto.miniatura) {
    trocarAmbiente(null);
    return Promise.resolve(false);
  }
  return baixarAtual.ateChegar(foto.miniatura).then(
    async (url) => {
      if (noVisor !== foto.id) return false;
      previa.src = url;
      await previa.decode().catch(() => {});
      if (noVisor !== foto.id) return false;
      if (!proporcaoNoVisor && previa.naturalWidth) {
        proporcaoNoVisor = [previa.naturalWidth, previa.naturalHeight];
        ajustarFoto();
      }
      previa.hidden = false;
      trocarAmbiente(url);
      mostrarAnalise(foto, url);
      return true;
    },
    () => false,
  );
}

const ESPERA_DA_PREVIA = 250;

export async function abrirVisor(foto, dados) {
  const visor = $('visor');
  if (!visor.open) {
    visor.showModal();
    aplicarPainel();
    avisarTutorial('abrir');
  }
  const previaPronta = renderVisor(foto, dados);
  const partes = [$('visor-foto'), $('visor-ambiente')];
  if (!podeAnimar()) return;
  for (const parte of cromo()) animar(parte, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
  if (!foto.miniatura || !quadroDoVisor(foto.id)) return;

  for (const parte of partes) parte.style.opacity = '0';
  const pronta = await Promise.race([previaPronta, new Promise((resolver) => setTimeout(resolver, ESPERA_DA_PREVIA, false))]);
  for (const parte of partes) parte.style.opacity = '';
  const quadro = quadroDoVisor(foto.id);
  if (!pronta || noVisor !== foto.id || !visor.open || !quadro) return;

  const partida = medirPartida(quadro);
  tirarDaGrade(foto.id);
  animar($('visor-foto'), [partida.quadro, partida.inteira], { duration: 380 });
  animar($('visor-ambiente'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' });
}

export async function tirarFotoDoVisor({ fechando: fechaDepois }) {
  const caixa = $('visor-foto');
  if (!podeAnimar() || !proporcaoNoVisor) return;
  const saindo = caixa.cloneNode(true);
  for (const no of [saindo, ...saindo.querySelectorAll('[id]')]) no.removeAttribute('id');
  saindo.classList.add('visor__foto--saindo');
  saindo.setAttribute('aria-hidden', 'true');
  saindo.style.left = `${caixa.offsetLeft}px`;
  saindo.style.top = `${caixa.offsetTop}px`;
  caixa.after(saindo);
  const de = caixa.style.transform || 'none';
  const para = `${caixa.style.transform} scale(0.7)`.trim();
  const saida = animar(saindo, [{ opacity: 1, transform: de }, { opacity: 0, transform: para }], { duration: 260, fill: 'forwards' });
  const visor = fechaDepois ? animar($('visor'), [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }) : null;
  if (fechaDepois) caixa.style.visibility = 'hidden';
  await saida.finished.catch(() => {});
  saindo.remove();
  if (!visor) return;
  if ($('visor').open) $('visor').close();
  limparGestos();
  caixa.style.visibility = '';
  visor.cancel();
}

export function passouParaAFoto(id, { sentido = sentidoDaPassagem } = {}) {
  avisarTutorial('passar');
  if (foraDaGrade != null) tirarDaGrade(id);
  const desloca = sentido * 32;
  sentidoDaPassagem = 0;
  if (!podeAnimar()) return;
  animar($('visor-foto'), [{ opacity: 0.3, transform: `translateX(${desloca}px)` }, { opacity: 1, transform: 'none' }], { duration: desloca ? 260 : 200, easing: desloca ? SUAVE : 'ease' });
}

function deixarNaTela(quadro) {
  const { top, bottom } = quadro.getBoundingClientRect();
  quadro.scrollIntoView({ block: bottom <= 0 || top >= innerHeight ? 'center' : 'nearest', behavior: 'instant' });
  avisarSalto();
}

async function fecharComEfeito() {
  const visor = $('visor');
  if (!visor.open || fechando) return;
  clearTimeout(trazendo);
  if (noVisor != null) trazerAberta(noVisor);
  const quadro = noVisor == null ? null : quadroDoVisor(noVisor);
  if (!podeAnimar() || !quadro || !proporcaoNoVisor) {
    visor.close();
    limparGestos();
    return;
  }
  fechando = true;
  soltarAssento();
  const caixa = $('visor-foto');
  const ambiente = $('visor-ambiente');
  const saindoDe = { transform: caixa.style.transform || 'none', clipPath: 'inset(0px 0px)' };
  const opacidade = (no) => getComputedStyle(no).opacity;
  const ambienteEm = opacidade(ambiente);
  caixa.style.transform = '';
  deixarNaTela(quadro);
  tirarDaGrade(noVisor);
  const partida = medirPartida(quadro);
  const saida = [
    animar(caixa, [saindoDe, partida.quadro], { duration: 280, fill: 'forwards' }),
    animar(ambiente, [{ opacity: ambienteEm }, { opacity: 0 }], { duration: 240, easing: 'ease', fill: 'forwards' }),
    ...cromo().map((parte) => animar(parte, [{ opacity: opacidade(parte) }, { opacity: 0 }], { duration: 120, easing: 'ease', fill: 'forwards' })),
  ];
  await saida[0].finished.catch(() => {});
  visor.close();
  limparGestos();
  for (const animacao of saida) animacao.cancel();
  fechando = false;
}

const TEMPOS_DO_ROSTO = { cresce: 480, escurece: 600, para: 180, pousa: 600 };
const DESFOQUE = { backdropFilter: 'blur(28px)', webkitBackdropFilter: 'blur(28px)' };
const NITIDO = { backdropFilter: 'blur(0px)', webkitBackdropFilter: 'blur(0px)' };

async function mostrarRostoNitido(rosto, grande) {
  const endereco = await Promise.resolve(grande).catch(() => null);
  if (!endereco) return;
  const nitida = el('img');
  Object.assign(nitida, { src: endereco, alt: '' });
  await nitida.decode();
  if (!rosto.isConnected) return;
  rosto.append(nitida);
  animar(nitida, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease' });
}

export async function levarRosto(origem, destino, trocar, grande) {
  if (!origem?.naturalWidth || !podeAnimar() || !HTMLElement.prototype.showPopover) return trocar();
  const raiz = document.documentElement;
  const palco = el('div', 'rosto-grande');
  const veu = el('div', 'rosto-grande__veu');
  const sombra = el('div', 'rosto-grande__sombra');
  const rosto = el('div', 'rosto-grande__rosto');
  const imagem = el('img');
  const lado = Math.round(Math.min(innerWidth * 0.9, innerHeight * 0.74));
  const esquerda = (innerWidth - lado) / 2;
  const topo = (innerHeight - lado) / 2;
  const situar = (quadro) => `translate(${quadro.left - esquerda}px, ${quadro.top - topo}px) scale(${quadro.width / lado})`;
  const partida = situar(origem.getBoundingClientRect());
  Object.assign(imagem, { src: origem.src, alt: '' });
  rosto.append(imagem);
  Object.assign(rosto.style, { left: `${esquerda}px`, top: `${topo}px`, width: `${lado}px`, height: `${lado}px` });
  mostrarRostoNitido(rosto, grande).catch((erro) => console.error(erro));
  palco.setAttribute('aria-hidden', 'true');
  palco.popover = 'manual';
  palco.append(veu, sombra, rosto);
  document.body.append(palco);
  raiz.classList.add('levando-rosto');
  const terminou = (animacao) => animacao.finished.catch(() => {});
  try {
    await imagem.decode().catch(() => {});
    palco.showPopover();
    origem.style.visibility = 'hidden';
    animar(veu, [NITIDO, DESFOQUE], { duration: 420, easing: 'ease', fill: 'forwards' });
    const escureceu = terminou(animar(sombra, [{ opacity: 0 }, { opacity: 1 }], { duration: TEMPOS_DO_ROSTO.escurece, easing: 'ease-in-out', fill: 'forwards' }));
    await terminou(animar(rosto, [{ transform: partida, borderRadius: '50%' }, { transform: 'none', borderRadius: '24px' }], { duration: TEMPOS_DO_ROSTO.cresce, fill: 'forwards' }));
    await escureceu;
    veu.remove();
    destino.style.visibility = 'hidden';
    await Promise.all([trocar(), new Promise((pronto) => setTimeout(pronto, TEMPOS_DO_ROSTO.para))]);
    const quadro = destino.getBoundingClientRect();
    const clareou = terminou(animar(sombra, [{ opacity: 1 }, { opacity: 0 }], { duration: TEMPOS_DO_ROSTO.pousa, easing: 'ease-in-out', fill: 'forwards' }));
    if (quadro.width === 0) {
      animar(rosto, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease', fill: 'forwards' });
      await clareou;
      return;
    }
    const raio = parseFloat(getComputedStyle(destino).borderRadius) * (lado / quadro.width);
    await terminou(animar(rosto, [{ transform: 'none', borderRadius: '24px' }, { transform: situar(quadro), borderRadius: `${raio}px` }], { duration: TEMPOS_DO_ROSTO.pousa, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' }));
  } finally {
    origem.style.visibility = '';
    destino.style.visibility = '';
    palco.remove();
    raiz.classList.remove('levando-rosto');
  }
}

export function fecharVisor({ efeito = false } = {}) {
  if (efeito) fecharComEfeito();
  else if ($('visor').open) {
    $('visor').close();
    limparGestos();
  }
}

export function voltarParaAFoto(id) {
  trazerAberta(id);
  const botao = quadroDoVisor(id)?.querySelector('.grade__botao, button');
  if (!botao) return;
  botao.focus({ preventScroll: true });
  deixarNaTela(botao);
}

export async function mostrarOriginal(foto, url) {
  const original = $('visor-original');
  original.src = url;
  await original.decode().catch(() => {});
  if (noVisor !== foto.id) return;
  prontaNoVisor = foto.id;
  $('visor-carregando').hidden = true;
  if (!original.naturalWidth) return;
  if (!proporcaoNoVisor) {
    proporcaoNoVisor = [original.naturalWidth, original.naturalHeight];
    ajustarFoto();
  }
  if (ficha && !ficha.largura) {
    ficha.largura = original.naturalWidth;
    ficha.altura = original.naturalHeight;
    renderFicha();
  }
  original.hidden = false;

  if (podeAnimar() && !$('visor-previa').hidden) animar(original, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' });
}

export function erroNoVisor(mensagem, { podeTentar }) {
  $('visor-carregando').hidden = true;
  $('visor-erro').hidden = false;
  $('visor-erro-texto').textContent = mensagem;
  $('visor-tentar').hidden = !podeTentar;
}

export function avisoNoVisor(mensagem) {
  $('visor-aviso').hidden = !mensagem;
  $('visor-aviso').textContent = mensagem ?? '';
}

function rotularAcao(botao, texto, ocupado = false) {
  (botao.querySelector('.visor__rotulo') ?? botao).textContent = texto;
  botao.setAttribute('aria-busy', String(ocupado));
}

export function baixarOcupado(ocupado) {
  $('visor-baixar').disabled = ocupado;
  rotularAcao($('visor-baixar'), ocupado ? 'Baixando...' : 'Baixar', ocupado);
}

export function baixarArquivo(arquivo) {
  const url = URL.createObjectURL(arquivo);
  const link = el('a');
  link.href = url;
  link.download = arquivo.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function abrirRenomear(base, extensao) {
  $('renomear-nome').value = base;
  $('renomear-extensao').textContent = extensao;
  $('renomear-extensao').hidden = !extensao;
  erroNoRenomear(null);
  renomearOcupado(false);
  $('renomear').showModal();
  $('renomear-nome').select();
}

export function fecharRenomear() {
  if ($('renomear').open) $('renomear').close();
}

export function erroNoRenomear(mensagem) {
  $('renomear-erro').hidden = !mensagem;
  $('renomear-erro').textContent = mensagem ?? '';
  $('renomear-nome').setAttribute('aria-invalid', String(Boolean(mensagem)));
}

export function renomearOcupado(ocupado) {
  $('renomear-salvar').disabled = ocupado;
  $('renomear-salvar').textContent = ocupado ? 'Salvando...' : 'Salvar';
}

export function abrirApagar(foto, nome) {
  $('apagar-nome').textContent = nome;
  $('apagar-data').textContent = descricaoDaFoto(foto).replace('Foto de ', '');
  const miniatura = $('apagar-miniatura');
  miniatura.hidden = true;
  miniatura.removeAttribute('src');
  miniatura.dataset.id = foto.id;
  if (foto.miniatura) {
    baixarAtual(foto.miniatura).then(
      (url) => {
        if (miniatura.dataset.id !== foto.id) return;
        miniatura.src = url;
        marcarGiro(miniatura, giroDe(foto));
        miniatura.hidden = false;
      },
      () => {},
    );
  }
  $('apagar').showModal();
}

export function fecharApagar() {
  if ($('apagar').open) $('apagar').close();
}

export function abrirApagarSelecao(total) {
  $('apagar-selecao-titulo').textContent = `Apagar ${total} ${total === 1 ? 'foto' : 'fotos'}?`;
  $('apagar-selecao-aviso').textContent = `Você selecionou ${total} ${total === 1 ? 'foto' : 'fotos'}.`;
  $('apagar-selecao-confirmar').textContent = `Apagar ${total} ${total === 1 ? 'foto' : 'fotos'}`;
  $('apagar-selecao').showModal();
}

export function fecharApagarSelecao() {
  if ($('apagar-selecao').open) $('apagar-selecao').close();
}

export async function copiarTexto(promessa) {
  if (window.ClipboardItem && navigator.clipboard?.write) {
    try {
      const comoArquivo = promessa.then((texto) => new Blob([texto], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': comoArquivo })]);
      return true;
    } catch {
    }
  }
  try {
    await navigator.clipboard.writeText(await promessa);
    return true;
  } catch {
    return false;
  }
}

let fimDaConfirmacao = null;

export function confirmarNoVisor(texto) {
  clearTimeout(fimDaConfirmacao);
  const confirmacao = $('visor-confirmacao');
  confirmacao.hidden = true;
  if (!texto) return;
  $('visor-confirmacao-texto').textContent = texto;

  void confirmacao.offsetWidth;
  confirmacao.hidden = false;
  fimDaConfirmacao = setTimeout(() => (confirmacao.hidden = true), 2500);
}

let voltaDoLink = null;

export function estadoDoLink(estado) {
  clearTimeout(voltaDoLink);
  const botao = $('visor-link');
  botao.disabled = estado === 'copiando';
  rotularAcao(botao, estado === 'copiando' ? 'Copiando...' : estado === 'copiado' ? 'Link copiado' : 'Copiar link', estado === 'copiando');

  if (estado === 'copiado') {
    confirmarNoVisor('Link copiado');
    voltaDoLink = setTimeout(() => estadoDoLink(null), 2500);
  }
}

function ligarAcoesDaFoto(acoes) {
  $('visor-link').addEventListener('click', acoes.copiarLink);
  $('visor-baixar').addEventListener('click', acoes.baixarFoto);
  $('visor-renomear').addEventListener('click', acoes.pedirRenomear);
  $('visor-girar').addEventListener('click', () => {
    try {
      acoes.girarAberta();
    } catch (erro) {
      console.error(erro);
    }
  });
  $('visor-apagar').addEventListener('click', acoes.pedirApagar);
  $('renomear-form').addEventListener('submit', (evento) => {
    evento.preventDefault();
    acoes.salvarNome($('renomear-nome').value.trim(), $('renomear-extensao').textContent);
  });
  $('renomear-cancelar').addEventListener('click', fecharRenomear);
  $('apagar-form').addEventListener('submit', (evento) => {
    evento.preventDefault();
    acoes.apagarFoto();
  });
  $('apagar-cancelar').addEventListener('click', fecharApagar);

  for (const dialogo of [$('renomear'), $('apagar')]) {
    dialogo.addEventListener('click', (evento) => {
      if (evento.target === dialogo) dialogo.close();
    });
  }
}

const PASSO_DA_FOTO_AMPLIADA = 120;

function centroDoPalco() {
  const palco = $('visor-palco').getBoundingClientRect();
  return { x: palco.left + palco.width / 2, y: palco.top + palco.height / 2 };
}

function passarPeloTeclado(acoes, sentido, ate = false) {
  sentidoDaPassagem = sentido;
  acoes.passarFoto(sentido, { ate });
}

function teclaNoVisor(evento, acoes) {
  if (typeof evento.key !== 'string' || evento.defaultPrevented || evento.metaKey || evento.ctrlKey || evento.altKey) return;
  if (evento.target.closest('input, textarea')) return;
  if (evento.target.closest('button') && (evento.key === 'Enter' || evento.key === ' ')) return;
  const ampliada = zoom.escala > 1;
  const mover = (dx, dy) => definirZoom(zoom.escala, zoom.x + dx, zoom.y + dy, true);
  const letra = evento.key.length === 1 ? evento.key.toLowerCase() : evento.key;
  const comShift = { f: () => $('visor-favoritar')?.click(), d: () => $('visor-baixar').click() };
  if (letra === 'r' && evento.shiftKey) {
    evento.preventDefault();
    if (!evento.repeat) $('visor-girar').click();
    return;
  }
  if (letra in comShift) {
    if (!evento.shiftKey) return;
    evento.preventDefault();
    comShift[letra]();
    return;
  }
  const acoesDaTecla = {
    Escape: () => (ampliada ? alternarZoom(centroDoPalco()) : fecharComEfeito()),
    ArrowLeft: () => (ampliada ? mover(PASSO_DA_FOTO_AMPLIADA, 0) : passarPeloTeclado(acoes, -1)),
    ArrowRight: () => (ampliada ? mover(-PASSO_DA_FOTO_AMPLIADA, 0) : passarPeloTeclado(acoes, 1)),
    ArrowUp: () => ampliada && mover(0, PASSO_DA_FOTO_AMPLIADA),
    ArrowDown: () => ampliada && mover(0, -PASSO_DA_FOTO_AMPLIADA),
    Home: () => passarPeloTeclado(acoes, -1, true),
    End: () => passarPeloTeclado(acoes, 1, true),
    c: () => $('visor-link').click(),
    r: () => $('visor-renomear').click(),
    F2: () => $('visor-renomear').click(),
    Delete: () => $('visor-apagar').click(),
    Backspace: () => $('visor-apagar').click(),
    i: alternarPainel,
    z: () => alternarZoom(centroDoPalco()),
    '?': abrirAjuda,
  };
  if (!(letra in acoesDaTecla)) return;
  evento.preventDefault();
  acoesDaTecla[letra]();
}

function ligarVisor(acoes) {
  ligarAcoesDaFoto(acoes);
  const visor = $('visor');
  let pressao = null;
  let suprimirClique = false;
  let limparSupressao = null;
  const cancelarPressao = () => {
    if (pressao?.temporizador) clearTimeout(pressao.temporizador);
    pressao = null;
  };
  $('grade').addEventListener('pointerdown', (evento) => {
    const botao = evento.target.closest('.grade__botao');
    const quadro = botao?.closest('[data-id]');
    if (evento.pointerType !== 'touch' || !quadro || acoes.estaEmSelecao()) return;
    cancelarPressao();
    pressao = {
      id: quadro.dataset.id,
      pointerId: evento.pointerId,
      x: evento.clientX,
      y: evento.clientY,
      temporizador: setTimeout(() => {
        if (!pressao) return;
        if (acoes.iniciarSelecao(pressao.id)) pressao.disparada = true;
        else cancelarPressao();
      }, 550),
    };
  });
  $('grade').addEventListener('pointermove', (evento) => {
    if (!pressao || evento.pointerId !== pressao.pointerId || pressao.disparada) return;
    if (Math.hypot(evento.clientX - pressao.x, evento.clientY - pressao.y) > 12) cancelarPressao();
  });
  $('grade').addEventListener('pointerup', (evento) => {
    if (!pressao || evento.pointerId !== pressao.pointerId) return;
    const disparada = pressao.disparada;
    cancelarPressao();
    if (!disparada) return;
    suprimirClique = true;
    clearTimeout(limparSupressao);
    limparSupressao = setTimeout(() => (suprimirClique = false), 600);
  });
  $('grade').addEventListener('pointercancel', cancelarPressao);
  $('grade').addEventListener('contextmenu', (evento) => {
    if (evento.target.closest('.grade__botao')) evento.preventDefault();
  });
  $('grade').addEventListener('click', (evento) => {
    const favoritar = evento.target.closest('.grade__favoritar');
    if (favoritar) {
      acoes.alternarFavorita(favoritar.closest('[data-id]').dataset.id);
      return;
    }
    const botao = evento.target.closest('.grade__botao');
    const quadro = botao?.closest('[data-id]');
    if (!quadro) return;
    if (suprimirClique) {
      evento.preventDefault();
      evento.stopPropagation();
      suprimirClique = false;
      clearTimeout(limparSupressao);
      return;
    }
    if (acoes.estaEmSelecao()) acoes.alternarFotoSelecionada(quadro.dataset.id);
    else acoes.abrirFoto(quadro.dataset.id);
  });
  $('grade').addEventListener('change', (evento) => {
    const caixa = evento.target.closest('.dia__selecao input');
    if (!caixa) return;
    acoes.definirSelecaoDoDia(idsDoDia.get(caixa.closest('.dia__cabeca').dataset.dia) ?? [], caixa.checked);
  });
  $('visor-fechar').addEventListener('click', () => fecharComEfeito());
  $('visor-info').addEventListener('click', alternarPainel);
  $('visor-anterior').addEventListener('click', () => acoes.passarFoto(-1));
  $('visor-proxima').addEventListener('click', () => acoes.passarFoto(1));
  $('visor-tentar').addEventListener('click', acoes.recarregarFoto);

  visor.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    fecharComEfeito();
  });
  visor.addEventListener('close', () => {
    const adiadas = entradasAdiadas;
    entradasAdiadas = [];
    if (adiadas.length) setTimeout(() => animarEntradas(adiadas), 320);
    limparGestos();
    devolverParaAGrade();
    noVisor = null;
    acoes.fotoFechada();
    abertoPelaFaixa = false;
    avisarTutorial('fechar');
  });
  visor.addEventListener('keydown', (evento) => {
    try {
      teclaNoVisor(evento, acoes);
    } catch (erro) {
      console.error(erro);
    }
  });

  $('visor-palco').addEventListener('click', (evento) => {
    if (evento.target === $('visor-palco') && performance.now() - tocouEm > 600) fecharComEfeito();
  });
  $('visor-zoom')?.addEventListener('click', () => {
    const palco = $('visor-palco').getBoundingClientRect();
    alternarZoom({ x: palco.left + palco.width / 2, y: palco.top + palco.height / 2 });
  });

  $('visor-original').addEventListener('error', () => {
    if (noVisor == null || !$('visor-original').getAttribute('src')) return;
    $('visor-original').hidden = true;
    erroNoVisor('Este navegador não consegue mostrar o formato desta foto.', { podeTentar: false });
  });
  addEventListener('resize', () => {
    if (!visor.open) return;
    ajustarFoto();
    definirZoom(1, 0, 0);
  });
  telaLarga.addEventListener('change', () => {
    if (visor.open) aplicarPainel();
  });

  const caixa = $('visor-foto');
  const ambiente = $('visor-ambiente');
  const temVizinha = (dx) => !$(dx < 0 ? 'visor-proxima' : 'visor-anterior').disabled;
  const voltarAoLugar = () => {
    assentar();
    visor.classList.remove('visor--arrastando');
    ambiente.style.opacity = '';
    pintarZoom();
  };

  ligarGestos($('visor-palco'), {
    podeComecar: (evento) => !fechando && !evento.target.closest('button'),
    eixoLivre: () => zoom.escala > 1,
    toque() {
      tocouEm = performance.now();
      visor.classList.toggle('visor--limpo');
    },
    duploToque(ponto) {
      tocouEm = performance.now();
      visor.classList.toggle('visor--limpo');
      alternarZoom(ponto);
    },
    arrasteComeca(eixo) {
      soltarAssento();
      zoomDeAntes = { ...zoom };
      if (eixo === 'y') visor.classList.add('visor--arrastando');
    },
    arrasteMove({ eixo, dx, dy }) {
      if (eixo === 'livre') {
        definirZoom(zoomDeAntes.escala, zoomDeAntes.x + dx, zoomDeAntes.y + dy);
      } else if (eixo === 'x') {
        caixa.style.transform = `translateX(${temVizinha(dx) ? dx : dx * 0.3}px)`;
      } else if (dy <= 0) {
        caixa.style.transform = `translateY(${dy * 0.2}px)`;
        ambiente.style.opacity = '';
      } else {
        const avanco = Math.min(1, dy / innerHeight);
        caixa.style.transform = `translate(${dx}px, ${dy}px) scale(${Math.max(ENCOLHE_ATE, 1 - avanco * 0.4)})`;
        ambiente.style.opacity = String(Math.max(0, 1 - avanco * 1.6));
      }
    },
    arrasteTermina({ eixo, dx, dy, vx, vy, cancelado }) {
      if (eixo === 'livre') return;
      if (eixo === 'x') {
        const passa = !cancelado && temVizinha(dx) && (Math.abs(dx) >= PASSA_COM || (Math.abs(vx) > VELOCIDADE_QUE_CONFIRMA && Math.abs(dx) > 16));
        if (!passa) {
          voltarAoLugar();
          return;
        }
        sentidoDaPassagem = dx < 0 ? 1 : -1;
        pintarZoom();
        acoes.passarFoto(sentidoDaPassagem);
        return;
      }
      const fecha = !cancelado && dy > 0 && (dy > innerHeight * FECHA_COM || (vy > VELOCIDADE_QUE_CONFIRMA && dy > 24));
      if (!fecha) {
        voltarAoLugar();
        return;
      }
      fecharComEfeito();
    },
    pincaComeca(centro) {
      soltarAssento();
      zoomDeAntes = { ...zoom, centro };
    },
    pincaMove({ x, y, fator }) {
      const escala = entre(zoomDeAntes.escala * fator, 1 - FOLGA_DA_PINCA, zoomMaximo() * (1 + FOLGA_DA_PINCA));
      zoom = zoomEmTorno(zoomDeAntes.centro, escala, zoomDeAntes, { x, y });
      pintarZoom();
    },
    pincaTermina() {
      definirZoom(zoom.escala, zoom.x, zoom.y, true);
    },
  });
}

export function erroNaZona(mensagem) {
  $('zona-erro').hidden = !mensagem;
  $('zona-erro').textContent = mensagem ?? '';
}

function resumoDaFila(itens, { enviando, pausadaAte }) {
  const concluidos = itens.filter((item) => item.estado === 'concluido' || item.estado === 'gravando').length;
  const comErro = itens.filter((item) => item.estado === 'erro').length;
  if (pausadaAte) {
    const hora = pausadaAte.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `O GitHub limitou o ritmo. O envio continua sozinho às ${hora}.`;
  }
  if (enviando) {
    return `Enviando ${Math.min(itens.length, concluidos + comErro + 1)} de ${itens.length}`;
  }
  return '';
}

const TITULO_DA_ZONA = $('zona-titulo').textContent;
const DETALHE_DA_ZONA = temTeclado
  ? 'Clique para escolher, arraste ou cole'
  : $('zona-detalhe').textContent;
$('zona-detalhe').textContent = DETALHE_DA_ZONA;

const ehWindows = /Win/.test(navigator.platform);
const JANELA = 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z';
const COMANDO = 'M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3';

function simboloDaTecla(desenho, { cheio = false } = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cheio ? 'tecla__simbolo tecla__simbolo--cheio' : 'tecla__simbolo');
  svg.setAttribute('viewBox', '0 0 24 24');
  const caminho = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  caminho.setAttribute('d', desenho);
  svg.append(caminho);
  return svg;
}

export function desenharModificadora(tecla, { comNome = true } = {}) {
  if (ehMac) tecla.append(simboloDaTecla(COMANDO));
  else if (ehWindows && comNome) tecla.append(simboloDaTecla(JANELA, { cheio: true }));
  if (comNome) tecla.append(el('span', null, ehMac ? 'command' : 'ctrl'));
  else if (!ehMac) tecla.append('Ctrl');
}

function mostrarTeclasDeColar(visiveis) {
  const teclas = $('zona-teclas');
  if (teclas.hidden === !visiveis) return;
  teclas.hidden = !visiveis;
  if (visiveis && podeAnimar()) animar(teclas, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
}

function ligarTeclasDeColar() {
  if (!temTeclado) return;
  const modificadora = $('zona-tecla-modificadora');
  $('zona-teclas-nome').textContent = ehMac ? 'com Command V' : 'com Ctrl V';
  desenharModificadora(modificadora);
  $('zona').classList.add('zona--com-teclas');
  mostrarTeclasDeColar(true);
}

ligarTeclasDeColar();

let posicaoNaFila = '';

export function renderProgresso(fracao) {
  const percentual = Math.round(fracao * 100);

  const fase = fracao <= 0 ? 'Preparando...' : fracao >= 1 ? 'Concluindo...' : `${percentual}%`;
  $('zona-barra-cheia').style.setProperty('--progresso', fracao);
  $('zona-barra').setAttribute('aria-valuenow', percentual);
  $('zona-detalhe').textContent = `${posicaoNaFila} · ${fase}`;
  $('zona').classList.toggle('zona--varrendo', fase.endsWith('...'));
}

export function renderFila(itens, situacao) {
  const atual = itens.find((item) => item.estado === 'enviando');
  const ocupada = Boolean(atual || situacao.pausadaAte);

  const gravando = ocupada ? 0 : itens.filter((item) => item.estado === 'gravando').length;

  const conferindo = !ocupada && !gravando && situacao.conferindo;

  $('zona-titulo').textContent = atual
    ? atual.nome
    : situacao.pausadaAte
      ? 'Envio em pausa'
      : gravando
        ? gravando === 1
          ? 'Guardando a foto'
          : `Guardando ${gravando} fotos`
        : conferindo
          ? 'Conferindo as fotos'
          : TITULO_DA_ZONA;
  posicaoNaFila = atual ? resumoDaFila(itens, situacao) : '';
  $('zona-detalhe').textContent = ocupada
    ? resumoDaFila(itens, situacao)
    : gravando
      ? 'Concluindo...'
      : conferindo
        ? 'Vendo se alguma já está guardada...'
        : DETALHE_DA_ZONA;
  if (temTeclado) mostrarTeclasDeColar(!ocupada && !gravando && !conferindo);
  $('zona-barra').hidden = !atual;
  if (atual) {
    $('zona-barra').setAttribute('aria-label', `Envio de ${atual.nome}`);
    renderProgresso(situacao.progresso);
  } else {
    $('zona').classList.toggle('zona--varrendo', Boolean(gravando) || conferindo);
  }

  const falhas = itens.filter((item) => item.estado === 'erro');
  $('fila').hidden = falhas.length === 0;
  $('fila-tentar').hidden = falhas.length < 2;
  $('fila-resumo').textContent = falhas.length === 1 ? '1 foto não subiu' : `${falhas.length} fotos não subiram`;
  const linhas = falhas.map((item) => {
    const linha = el('li', 'fila__item');
    const texto = el('div', 'fila__texto');
    texto.append(el('span', 'fila__nome', item.nome));
    texto.append(el('span', 'fila__estado', `${fmtTamanho(item.arquivo.size)} · ${item.mensagem}`));
    const botao = el('button', 'botao botao--fantasma', 'Tentar de novo');
    botao.type = 'button';
    botao.dataset.n = item.n;
    linha.append(texto, botao);
    return linha;
  });
  $('fila-lista').replaceChildren(...linhas);
}

function quadroDaRepetida(rotulo, { nome, tamanho, url, foto }, { nova = false, detalhe = null } = {}) {
  const figura = el('figure', nova ? 'repetidas__foto repetidas__foto--nova' : 'repetidas__foto repetidas__foto--outra');
  const quadro = el('div', 'repetidas__quadro');
  const imagem = el('img', 'repetidas__imagem');
  imagem.alt = '';
  imagem.hidden = true;
  const mostrar = (endereco) => {
    imagem.src = endereco;
    imagem.hidden = false;
  };
  if (url) mostrar(url);
  else if (foto?.miniatura) {
    quadro.classList.add('brilho');
    baixarAtual(foto.miniatura)
      .then(abrirImagem)
      .then(({ src }) => mostrar(src), () => {})
      .finally(() => quadro.classList.remove('brilho'));
  }
  quadro.append(imagem, el('span', 'repetidas__tamanho', fmtTamanho(tamanho)));
  const legenda = el('figcaption', 'repetidas__legenda');
  legenda.append(el('span', 'texto-suave texto-pequeno', rotulo), el('span', null, nome));
  if (detalhe) legenda.append(el('span', 'texto-suave texto-pequeno', detalhe));
  figura.append(quadro, legenda);
  return figura;
}

export function textosDasRepetidas(linhas, totalDaLeva) {
  const quantas = linhas.length;
  const soNome = linhas.every((linha) => linha.tipo === 'nome');
  const soConteudo = linhas.every((linha) => linha.tipo === 'conteudo');
  if (quantas === 1) {
    const titulo = soNome
      ? totalDaLeva === 1
        ? 'Já existe uma foto com este nome'
        : `1 das ${totalDaLeva} fotos tem nome que já existe`
      : totalDaLeva === 1
        ? 'Esta foto já está guardada'
        : `1 das ${totalDaLeva} fotos já está guardada`;
    const detalhe = soNome
      ? 'O nome é o mesmo, mas o conteúdo é diferente. "Manter as duas" envia a nova com outro nome.'
      : 'O conteúdo é idêntico ao da foto guardada. "Manter as duas" envia de novo, com outro nome.';
    return { titulo, detalhe };
  }
  const todas = quantas === totalDaLeva;
  const titulo = soConteudo
    ? todas
      ? `As ${quantas} fotos já estão guardadas`
      : `${quantas} das ${totalDaLeva} fotos já estão guardadas`
    : soNome
      ? todas
        ? `As ${quantas} fotos têm nome que já existe`
        : `${quantas} das ${totalDaLeva} fotos têm nome que já existe`
      : todas
        ? `As ${quantas} fotos parecem repetidas`
        : `${quantas} das ${totalDaLeva} fotos parecem repetidas`;
  return { titulo, detalhe: 'Compare cada par: à esquerda, a que já está guardada. Marque as que quer manter em dobro: elas sobem com outro nome.' };
}

export const rotuloDaRepetida = (tipo) => (tipo === 'nome' ? 'Mesmo nome, conteúdo diferente' : 'Conteúdo idêntico');

const marcadasNasRepetidas = () => [...$('repetidas-lista').querySelectorAll('input[type=checkbox]')];

function renderEscolhaDasRepetidas() {
  const caixas = marcadasNasRepetidas();
  if (caixas.length === 0) return;
  const marcadas = caixas.filter((caixa) => caixa.checked).length;
  $('repetidas-concluir').textContent =
    marcadas === 0 ? 'Não enviar nenhuma' : marcadas === caixas.length ? 'Manter todas' : `Manter ${marcadas} de ${caixas.length}`;
  $('repetidas-todas').textContent = marcadas === caixas.length ? 'Desmarcar todas' : 'Marcar todas';
}

export function perguntarRepetidas(linhas, totalDaLeva) {
  const dialogo = $('repetidas');
  const quantas = linhas.length;
  const varias = quantas > 1;
  const { titulo, detalhe } = textosDasRepetidas(linhas, totalDaLeva);
  $('repetidas-titulo').textContent = titulo;
  $('repetidas-detalhe').textContent = detalhe;
  $('repetidas-concluir').textContent = 'Não enviar';
  $('repetidas-manter').hidden = varias;
  $('repetidas-todas').hidden = !varias;
  $('repetidas-lista').classList.toggle('repetidas--varias', varias);
  $('repetidas-lista').replaceChildren(
    ...linhas.map(({ tipo, nova, outra }) => {
      const item = el('li', 'repetidas__item');

      item.append(
        outra.foto
          ? quadroDaRepetida('Já guardada', outra, { detalhe: descricaoDaFoto(outra.foto).replace('Foto de ', '') })
          : quadroDaRepetida('Na fila de envio', outra),
        quadroDaRepetida('Enviando agora', nova, { nova: true }),
      );

      if (varias) {
        item.append(el('p', tipo === 'nome' ? 'repetidas__motivo' : 'repetidas__motivo texto-suave', rotuloDaRepetida(tipo)));
        const escolha = el('label', 'repetidas__escolha');
        const caixa = el('input');
        caixa.type = 'checkbox';
        escolha.append(caixa, el('span', null, 'Manter as duas'));
        item.append(escolha);
      }
      return item;
    }),
  );
  renderEscolhaDasRepetidas();
  dialogo.returnValue = '';
  dialogo.showModal();
  return new Promise((resolver) => {
    dialogo.addEventListener(
      'close',
      () => {
        const resposta = dialogo.returnValue;
        if (!varias) resolver([resposta === 'manter']);
        else resolver(marcadasNasRepetidas().map((caixa) => resposta === 'concluir' && caixa.checked));
      },
      { once: true },
    );
  });
}

const diaPorExtenso = (data) => data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

const camposDeData = () => [...$('sem-data-lista').querySelectorAll('input[type=date]')];

function renderEnvioSemData() {
  const hoje = diaEmTexto(new Date());
  $('sem-data-enviar').textContent = camposDeData().every((campo) => campo.value === hoje) ? 'Enviar agora, datar depois' : 'Enviar';
}

export function perguntarDatas(linhas, totalDaLeva) {
  const dialogo = $('sem-data');
  const quantas = linhas.length;
  const hoje = diaEmTexto(new Date());
  $('sem-data-titulo').textContent =
    totalDaLeva === 1
      ? 'Não achei a data desta foto'
      : quantas === 1
        ? `1 das ${totalDaLeva} fotos está sem data`
        : quantas === totalDaLeva
          ? `As ${quantas} fotos estão sem data`
          : `${quantas} das ${totalDaLeva} fotos estão sem data`;
  $('sem-data-detalhe').textContent =
    quantas === 1
      ? 'O arquivo e o nome não dizem quando ela foi tirada. Escolha o dia, ou envie agora e acerte depois em "Fotos sem data".'
      : 'O arquivo e o nome não dizem quando foram tiradas. Escolha o dia de cada uma, ou envie agora e acerte depois em "Fotos sem data".';
  $('sem-data-lista').replaceChildren(
    ...linhas.map(({ nome, url, doArquivo }, i) => {
      const item = el('li', 'sem-data__item');
      const miniatura = el('img', 'dialogo__miniatura miniatura');
      miniatura.alt = '';
      miniatura.width = 64;
      miniatura.height = 64;
      if (url) miniatura.src = url;
      else marcarFalha(miniatura);
      const campos = el('div', 'sem-data__campos');
      const rotulo = el('label', 'campo__rotulo', nome);
      const campo = el('input', 'campo');
      campo.type = 'date';
      campo.id = `sem-data-${i}`;
      campo.required = true;
      campo.min = '1990-01-01';
      campo.max = hoje;
      campo.value = hoje;
      campo.setAttribute('aria-describedby', 'sem-data-detalhe');
      rotulo.htmlFor = campo.id;
      campos.append(rotulo, campo);
      if (doArquivo) {
        const atalho = el('button', 'botao botao--fantasma', `Usar a do arquivo: ${diaPorExtenso(doArquivo)}`);
        atalho.type = 'button';
        atalho.dataset.dia = diaEmTexto(doArquivo);
        atalho.dataset.campo = campo.id;
        campos.append(atalho);
      }
      item.append(miniatura, campos);
      return item;
    }),
  );
  renderEnvioSemData();
  dialogo.returnValue = '';
  dialogo.showModal();
  return new Promise((resolver) => {
    dialogo.addEventListener(
      'close',
      () => resolver(camposDeData().map((campo) => (dialogo.returnValue === 'enviar' ? campo.value : null))),
      { once: true },
    );
  });
}

const camposDasPendentes = () => [...$('pendentes').querySelectorAll('input[data-id]')];

function decisaoDoItem(item) {
  const campo = item.querySelector('input[data-id]');
  if (item.querySelector('input[type=checkbox]').checked) return { id: campo.dataset.id, dia: null };
  return campo.value && campo.value !== campo.dataset.atual ? { id: campo.dataset.id, dia: campo.value } : null;
}

function decisoesDoBloco(grupo) {
  return [...grupo.querySelectorAll('.pendentes__item')].map(decisaoDoItem).filter(Boolean);
}

let observadorDasPendentes = null;
const miniaturasDasPendentes = new WeakMap();

function observarPendentes() {
  observadorDasPendentes?.disconnect();
  observadorDasPendentes = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        const imagem = entrada.target;
        const pedido = miniaturasDasPendentes.get(imagem);
        if (!pedido) continue;
        if (!entrada.isIntersecting) {
          if (pedido.pedida) pedido.baixar.cancelar?.(pedido.sha);
          continue;
        }
        if (pedido.pedida) continue;
        pedido.pedida = true;
        marcarEspera(imagem);
        pedido.baixar(pedido.sha).then((url) => mostrarQuandoAbrir(imagem, url)).then(
          () => observadorDasPendentes?.unobserve(imagem),
          (falha) => {
            pedido.pedida = false;
            observadorDasPendentes?.unobserve(imagem);
            if (falha?.name !== 'AbortError') marcarFalha(imagem);
            else if (imagem.isConnected) observadorDasPendentes?.observe(imagem);
          },
        );
      }
    },
    { rootMargin: '400px 0px' },
  );
}

function renderBotoesDasPendentes() {
  for (const grupo of $('pendentes').querySelectorAll('.pendentes__grupo')) {
    for (const item of grupo.querySelectorAll('.pendentes__item')) {
      item.querySelector('input[data-id]').disabled = item.querySelector('input[type=checkbox]').checked;
      item.querySelector('[data-acao=salvar-uma]').disabled = pendentesOcupadas || !decisaoDoItem(item);
    }
    const quantas = decisoesDoBloco(grupo).length;
    grupo.querySelector('.pendentes__resumo').textContent =
      quantas === 0 ? 'Nenhuma alteração ainda' : quantas === 1 ? '1 foto pronta para salvar' : `${quantas} fotos prontas para salvar`;
    grupo.querySelector('[data-acao=salvar]').disabled = pendentesOcupadas || quantas === 0;
  }
}

let pendentesOcupadas = false;

export function renderSemData(grupos, { lendo, incompleta }, baixar) {
  baixarAtual = baixar;
  observarPendentes();

  const escolhidos = new Map(camposDasPendentes().map((campo) => [campo.dataset.id, campo.value]));
  const certas = new Set([...$('pendentes').querySelectorAll('input[type=checkbox]:checked')].map((caixa) => caixa.dataset.de));
  const hoje = diaEmTexto(new Date());
  const total = grupos.reduce((soma, grupo) => soma + grupo.fotos.length, 0);
  $('pendentes-lendo').hidden = !lendo;
  $('pendentes-vazia').hidden = lendo || total > 0;
  $('sem-data-explica').hidden = total === 0;
  $('sem-data-quantas').textContent = lendo || total === 0 ? '' : total.toLocaleString('pt-BR');
  if (incompleta) erroNasPendentes('Não deu para ler os dados de todas as fotos, então a lista pode estar incompleta. Recarregue a página para tentar de novo.');
  $('pendentes').replaceChildren(
    ...grupos.map(({ chave, titulo, fotos }) => {
      const grupo = el('form', 'pendentes__grupo');
      grupo.dataset.grupo = chave;
      grupo.noValidate = true;

      const topo = el('header', 'pendentes__topo');
      topo.append(el('h3', 'pendentes__titulo', titulo), el('p', 'texto-suave texto-pequeno', fotos.length === 1 ? '1 foto' : `${fotos.length} fotos`));
      grupo.append(topo);

      if (fotos.length > 1) {
        const ferramenta = el('div', 'pendentes__ferramenta');
        const rotulo = el('label', 'campo__rotulo', 'Mesmo dia para todas');
        const campo = el('input', 'campo');
        campo.type = 'date';
        campo.id = `pendentes-todas-${chave}`;
        campo.min = '1990-01-01';
        campo.max = hoje;
        rotulo.htmlFor = campo.id;
        const aplicar = el('button', 'botao botao--secundario', 'Aplicar a todas');
        aplicar.type = 'button';
        aplicar.dataset.acao = 'aplicar';
        ferramenta.append(rotulo, campo, aplicar);
        grupo.append(ferramenta);
      }

      const lista = el('ul', 'pendentes__lista');
      for (const { foto, nome } of fotos) {
        const item = el('li', 'pendentes__item');
        const miniatura = el('img', 'pendentes__imagem miniatura');
        miniatura.alt = '';
        miniatura.decoding = 'async';
        marcarGiro(miniatura, giroDe(foto));
        if (foto.miniatura) {
          miniaturasDasPendentes.set(miniatura, { sha: foto.miniatura, baixar, pedida: false });
          observadorDasPendentes.observe(miniatura);
        } else marcarFalha(miniatura);
        const rotulo = el('label', 'pendentes__nome', nome);
        const campo = el('input', 'campo');
        const atual = `${foto.dia.slice(0, 4)}-${foto.dia.slice(4, 6)}-${foto.dia.slice(6, 8)}`;
        campo.type = 'date';
        campo.id = `pendente-${foto.id}`;
        campo.dataset.id = foto.id;
        campo.dataset.atual = atual;
        campo.min = '1990-01-01';
        campo.max = hoje;
        campo.value = escolhidos.get(foto.id) ?? atual;
        rotulo.htmlFor = campo.id;

        const certa = el('label', 'pendentes__certa');
        const caixa = el('input');
        caixa.type = 'checkbox';
        caixa.dataset.de = foto.id;
        caixa.checked = certas.has(foto.id);
        certa.append(caixa, el('span', null, 'A data está certa'));
        const salvarUma = el('button', 'botao botao--secundario', 'Salvar esta');
        salvarUma.type = 'button';
        salvarUma.dataset.acao = 'salvar-uma';
        salvarUma.setAttribute('aria-label', `Salvar a data de ${nome}`);
        const quadro = el('span', 'pendentes__quadro');
        quadro.append(miniatura);
        item.append(quadro, rotulo, campo, certa, salvarUma);
        lista.append(item);
      }
      grupo.append(lista);

      const rodape = el('footer', 'pendentes__rodape');
      const resumo = el('p', 'pendentes__resumo texto-suave texto-pequeno');
      resumo.setAttribute('role', 'status');
      const salvar = el('button', 'botao botao--primario', 'Salvar datas');
      salvar.type = 'submit';
      salvar.dataset.acao = 'salvar';
      rodape.append(resumo, salvar);
      grupo.append(rodape);
      return grupo;
    }),
  );
  renderBotoesDasPendentes();
  deslizarPendentes();
}

export function pendentesOcupado(ocupado, ids = []) {
  pendentesOcupadas = ocupado;
  const salvando = new Set(ids);
  for (const controle of $('pendentes').querySelectorAll('button, input')) controle.disabled = ocupado;
  for (const item of $('pendentes').querySelectorAll('.pendentes__item')) {
    const neste = ocupado && salvando.has(item.querySelector('input[data-id]').dataset.id);
    item.classList.toggle('pendentes__item--salvando', neste);
    item.setAttribute('aria-busy', String(neste));
    item.querySelector('[data-acao=salvar-uma]').textContent = neste ? 'Salvando...' : 'Salvar esta';
  }
  for (const salvar of $('pendentes').querySelectorAll('[data-acao=salvar]')) {
    salvar.textContent = ocupado && salvando.size !== 1 ? 'Salvando...' : 'Salvar datas';
  }
  if (!ocupado) renderBotoesDasPendentes();
}

const espera = (ms) => new Promise((pronto) => setTimeout(pronto, ms));
const idDoItem = (item) => item.querySelector('input[data-id]').dataset.id;
let posicoesDasPendentes = null;

export async function pendentesSalvas(ids) {
  const salvas = new Set(ids);
  const itens = [...$('pendentes').querySelectorAll('.pendentes__item')];
  const saem = itens.filter((item) => salvas.has(idDoItem(item)));
  if (saem.length === 0) return;
  for (const item of saem) {
    item.classList.remove('pendentes__item--salvando');
    item.classList.add('pendentes__item--salva');
  }
  await espera(semMovimento.matches ? 400 : 600);
  if (semMovimento.matches) return;
  for (const item of saem) item.classList.add('pendentes__item--saindo');
  await espera(300);
  posicoesDasPendentes = new Map(itens.filter((item) => !salvas.has(idDoItem(item))).map((item) => [idDoItem(item), item.getBoundingClientRect()]));
  setTimeout(() => {
    posicoesDasPendentes = null;
  }, 0);
}

function deslizarPendentes() {
  const antes = posicoesDasPendentes;
  posicoesDasPendentes = null;
  if (!antes) return;
  for (const item of $('pendentes').querySelectorAll('.pendentes__item')) {
    const de = antes.get(idDoItem(item));
    if (!de) continue;
    const para = item.getBoundingClientRect();
    const x = de.left - para.left;
    const y = de.top - para.top;
    if (x === 0 && y === 0) continue;
    item.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 420, easing: SUAVE });
  }
}

export function erroNasPendentes(mensagem) {
  $('pendentes-erro').hidden = !mensagem;
  $('pendentes-erro').textContent = mensagem ?? '';
}

function ligarPendentes(acoes) {
  const tela = $('pendentes');
  tela.addEventListener('input', renderBotoesDasPendentes);
  tela.addEventListener('click', (evento) => {
    const umaSo = evento.target.closest('button[data-acao=salvar-uma]');
    if (umaSo) {
      const decisao = decisaoDoItem(umaSo.closest('.pendentes__item'));
      if (decisao) acoes.datar([decisao]);
      return;
    }
    const botao = evento.target.closest('button[data-acao=aplicar]');
    if (!botao) return;
    const grupo = botao.closest('.pendentes__grupo');
    const dia = grupo.querySelector('.pendentes__ferramenta input').value;
    if (!dia) return;

    for (const campo of grupo.querySelectorAll('input[data-id]:not(:disabled)')) campo.value = dia;
    renderBotoesDasPendentes();
  });
  tela.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const mudancas = decisoesDoBloco(evento.target);
    if (mudancas.length > 0) acoes.datar(mudancas);
  });
}

export function anunciarEnvio(texto) {
  $('envio-status').textContent = texto;
}

const NOME_GENERICO_DE_COLADA = /^(image|imagem)?(\.[a-z0-9]+)?$/i;

function nomeDaColada(arquivo, indice, agora) {
  if (!NOME_GENERICO_DE_COLADA.test(arquivo.name)) return arquivo;
  const dois = (numero) => String(numero).padStart(2, '0');
  const dia = `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
  const hora = `${dois(agora.getHours())}.${dois(agora.getMinutes())}.${dois(agora.getSeconds())}`;
  const extensao = arquivo.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png';
  const sequencia = indice > 0 ? ` ${indice + 1}` : '';
  return new File([arquivo], `Colada ${dia} ${hora}${sequencia}.${extensao}`, { type: arquivo.type, lastModified: agora.getTime() });
}

function ligarColar(acoes) {
  window.addEventListener('paste', (evento) => {
    if (evento.target.closest?.('input, textarea, select, [contenteditable], dialog')) return;
    const imagens = [...(evento.clipboardData?.files ?? [])].filter((arquivo) => arquivo.type.startsWith('image/'));
    if (imagens.length === 0 || !acoes.podeEnviar()) return;
    evento.preventDefault();
    const agora = new Date();
    acoes.arquivos(imagens.map((arquivo, indice) => nomeDaColada(arquivo, indice, agora)));
  });
}

function ligarArraste(acoes) {
  let contador = 0;
  const veu = $('veu');

  const ehArquivo = (evento) => evento.dataTransfer?.types?.includes('Files') ?? false;
  const mostrar = (ativo) => {
    if (ativo && veu.hidden) {
      const caixa = $('zona').getBoundingClientRect();
      if (caixa.width > 0) {
        veu.style.setProperty('--zona-x', `${caixa.left}px`);
        veu.style.setProperty('--zona-y', `${caixa.top}px`);
        veu.style.setProperty('--zona-escala-x', caixa.width / window.innerWidth);
        veu.style.setProperty('--zona-escala-y', caixa.height / window.innerHeight);
      }
    }
    veu.hidden = !ativo;
    $('zona').classList.toggle('zona--ativa', ativo);
  };

  window.addEventListener('dragenter', (evento) => {
    if (!ehArquivo(evento)) return;
    evento.preventDefault();
    contador++;
    if (acoes.podeEnviar()) mostrar(true);
  });

  window.addEventListener('dragover', (evento) => {
    if (ehArquivo(evento)) evento.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    contador = Math.max(0, contador - 1);
    if (contador === 0) mostrar(false);
  });
  window.addEventListener('drop', (evento) => {
    if (!ehArquivo(evento)) return;
    evento.preventDefault();
    contador = 0;
    mostrar(false);
    if (!acoes.podeEnviar()) return;

    const temPasta = [...(evento.dataTransfer.items ?? [])].some((item) => item.webkitGetAsEntry?.()?.isDirectory);
    acoes.arquivos([...evento.dataTransfer.files], { temPasta });
  });
  window.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || veu.hidden) return;
    contador = 0;
    mostrar(false);
  });
}

export function abrirLogin(mensagem) {
  const dialogo = $('login');
  if ($('confirmar-sair').open) $('confirmar-sair').close('cancelar');
  $('login-cancelar').hidden = !lerToken();
  $('login-token').value = '';
  erroNoLogin(mensagem ?? null);
  if (!dialogo.open) dialogo.showModal();
  $('login-token').focus();
}

export function fecharLogin() {
  $('login').close();
}

export function erroNoLogin(mensagem) {
  const erro = $('login-erro');
  erro.hidden = !mensagem;
  erro.textContent = mensagem ?? '';
  $('login-token').setAttribute('aria-invalid', String(Boolean(mensagem)));
}

export function loginOcupado(ocupado) {
  $('login-entrar').disabled = ocupado;
  $('login-entrar').textContent = ocupado ? 'Verificando...' : 'Entrar';
}

function ligarMenu(idDoBotao, idDoMenu) {
  const abrir = $(idDoBotao);
  const menu = $(idDoMenu);
  if (!abrir || !menu) return;
  const nativo = typeof menu.showPopover === 'function';
  const aberto = () => (nativo ? menu.matches(':popover-open') : !menu.hidden);
  const fechar = () => {
    if (!aberto()) return;
    if (nativo) menu.hidePopover();
    else {
      menu.hidden = true;
      aoMudar(false);
    }
  };
  const posicionar = () => {
    const caixa = abrir.getBoundingClientRect();
    menu.style.setProperty('--menu-topo', `${caixa.bottom + 8}px`);
    menu.style.setProperty('--menu-direita', `${Math.max(16, innerWidth - caixa.right)}px`);
  };
  const aoMudar = (abriu) => {
    abrir.setAttribute('aria-expanded', String(abriu));
    if (abriu) menu.querySelector('.mais__item:not([hidden])')?.focus();
  };

  if (nativo) {
    menu.addEventListener('beforetoggle', (evento) => {
      if (evento.newState === 'open') posicionar();
    });
    menu.addEventListener('toggle', (evento) => aoMudar(evento.newState === 'open'));
  } else {
    menu.hidden = true;
    abrir.addEventListener('click', () => {
      if (!abrir.hasAttribute('popovertarget')) return;
      if (aberto()) {
        fechar();
        return;
      }
      posicionar();
      menu.hidden = false;
      aoMudar(true);
    });
    document.addEventListener('click', (evento) => {
      if (!menu.contains(evento.target) && !abrir.contains(evento.target)) fechar();
    });
    document.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape' || !aberto()) return;
      fechar();
      abrir.focus();
    });
  }
  menu.addEventListener('click', (evento) => {
    if (evento.target.closest('.mais__item')) fechar();
  });
  addEventListener('resize', () => aberto() && posicionar());
  addEventListener('scroll', fechar, { passive: true });
}

function ligarIrAoInicio() {
  const botao = $('ir-ao-inicio');
  if (!botao) return;
  let conferindo = false;
  const conferir = () => {
    conferindo = false;
    botao.hidden = scrollY < innerHeight * TELAS_ATE_O_BOTAO_DE_INICIO && ($('tela-principal').hidden ? rostinhos.noInicio() : janela.noInicio());
  };
  addEventListener(
    'scroll',
    () => {
      if (conferindo) return;
      conferindo = true;
      requestAnimationFrame(conferir);
    },
    { passive: true },
  );
  document.querySelector('.topo__inicio').addEventListener('click', (evento) => {
    if (location.hash === '' && !evento.metaKey && !evento.ctrlKey && !evento.shiftKey) voltarAoInicio().catch((erro) => console.error(erro));
  });
  new IntersectionObserver(([{ isIntersecting: noRodape }]) => $('uso').classList.toggle('uso--no-rodape', noRodape), { rootMargin: '0px 0px -24px 0px' }).observe(document.querySelector('.rodape'));
  botao.addEventListener('click', () => {
    const perto = scrollY < innerHeight * TELAS_COM_ROLAGEM_SUAVE && $('tela-principal').hidden && rostinhos.noInicio();
    if (perto) scrollTo({ top: 0, behavior: semMovimento.matches ? 'auto' : 'smooth' });
    else irAoInicio();
    document.querySelector('.tela:not([hidden]) h2')?.focus({ preventScroll: true });
  });
}

export function ligarEventos(acoes) {
  ligarAtalhos({
    usarEmVolta: janela.usarEmVolta,
    usarPonta: janela.usarPonta,
    estaEmSelecao: acoes.estaEmSelecao,
    alternarFavorita: acoes.alternarFavorita,
    podeEnviar: acoes.podeEnviar,
  });
  ligarIrAoInicio();
  ligarMenu('mais-abrir', 'mais');
  ligarMenu('pessoa-outras', 'pessoa-menu');
  ligarMenu('pessoa-papel', 'papel-menu');
  const entrada = $('zona-entrada');
  $('zona').addEventListener('click', () => entrada.click());
  entrada.addEventListener('change', () => {
    acoes.arquivos([...entrada.files]);
    entrada.value = '';
  });
  $('fila-lista').addEventListener('click', (evento) => {
    const botao = evento.target.closest('button');
    if (botao) acoes.tentarDeNovo(Number(botao.dataset.n));
  });
  $('fila-limpar').addEventListener('click', acoes.limparFila);
  $('fila-tentar').addEventListener('click', acoes.tentarTodas);
  $('atalho-ver').addEventListener('click', verPeloAtalho);
  $('atalho-fechar').addEventListener('click', fecharAtalho);
  ligarPuxar(acoes.atualizar, () => Boolean(lerToken()) && !acoes.estaEmSelecao() && !document.querySelector('.faixa--ajuste'));
  $('atualizar').addEventListener('click', acoes.atualizar);
  $('atualizar-de-novo').addEventListener('click', acoes.atualizar);
  ligarArraste(acoes);
  ligarColar(acoes);
  ligarVisor(acoes);
  ligarPendentes(acoes);
  $('entrar-selecao').addEventListener('click', () => acoes.iniciarSelecao());
  $('apagar-selecionadas').addEventListener('click', acoes.abrirConfirmacaoSelecao);
  $('cancelar-selecao').addEventListener('click', acoes.sairDaSelecao);
  $('favoritar-selecionadas')?.addEventListener('click', acoes.favoritarSelecao);
  $('favoritas-faixa')?.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-abrir]');
    if (!botao) return;
    abertoPelaFaixa = true;
    acoes.abrirFoto(botao.dataset.abrir, { lista: 'favoritas' });
  });
  $('visor-favoritar')?.addEventListener('click', acoes.alternarFavoritaAberta);
  $('apagar-selecao-form').addEventListener('submit', (evento) => {
    evento.preventDefault();
    acoes.apagarSelecao();
  });
  $('apagar-selecao-cancelar').addEventListener('click', fecharApagarSelecao);
  $('apagar-selecao').addEventListener('click', (evento) => {
    if (evento.target === $('apagar-selecao')) fecharApagarSelecao();
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !document.querySelector('dialog[open]')) acoes.sairDaSelecao();
  });

  $('repetidas').addEventListener('click', (evento) => {
    if (evento.target === $('repetidas')) $('repetidas').close();
  });
  $('sem-data').addEventListener('click', (evento) => {
    if (evento.target === $('sem-data')) $('sem-data').close();
  });
  $('sem-data-lista').addEventListener('input', renderEnvioSemData);
  $('sem-data-lista').addEventListener('click', (evento) => {
    const atalho = evento.target.closest('button[data-dia]');
    if (!atalho) return;
    $(atalho.dataset.campo).value = atalho.dataset.dia;
    renderEnvioSemData();
  });
  $('repetidas-lista').addEventListener('change', renderEscolhaDasRepetidas);
  $('repetidas-todas').addEventListener('click', () => {
    const caixas = marcadasNasRepetidas();
    const marcar = caixas.some((caixa) => !caixa.checked);
    for (const caixa of caixas) caixa.checked = marcar;
    renderEscolhaDasRepetidas();
  });

  const confirmarSair = $('confirmar-sair');
  let sairMesmoAssim = false;
  $('sair').addEventListener('click', () => {
    sairMesmoAssim = false;
    $('confirmar-sair-guardado').hidden = false;
    $('confirmar-sair-erro').hidden = true;
    confirmarSair.showModal();
  });
  confirmarSair.addEventListener('click', (evento) => {
    if (evento.target === confirmarSair) confirmarSair.close('cancelar');
  });
  confirmarSair.querySelector('form').addEventListener('submit', async (evento) => {
    if (evento.submitter?.value !== 'sair') return;
    evento.preventDefault();
    const botao = evento.submitter;
    botao.disabled = true;
    botao.textContent = 'Terminando de guardar...';
    try {
      const problema = sairMesmoAssim ? null : await acoes.guardarAntesDeSair();
      if (!confirmarSair.open) return;
      if (!problema) {
        confirmarSair.close('sair');
        acoes.sair();
        return;
      }
      sairMesmoAssim = true;
      $('confirmar-sair-guardado').hidden = true;
      $('confirmar-sair-erro').textContent = problema;
      $('confirmar-sair-erro').hidden = false;
    } catch (erro) {
      console.error(erro);
    } finally {
      botao.disabled = false;
      botao.textContent = 'Sair e apagar o token';
    }
  });
  $('erro-recarregar').addEventListener('click', acoes.recarregar);
  $('erro-trocar-token').addEventListener('click', acoes.trocarToken);
  $('login-form').addEventListener('submit', (evento) => {
    evento.preventDefault();
    acoes.entrar($('login-token').value.trim());
  });
  $('login-cancelar').addEventListener('click', fecharLogin);

  $('login').addEventListener('cancel', (evento) => {
    if (!lerToken()) evento.preventDefault();
  });
}
