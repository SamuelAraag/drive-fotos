const $ = (id) => document.getElementById(id);

const CHAVE_TUTORIAL = 'drive-fotos.tutorial-atalhos';
const SUAVE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
export const temTeclado = matchMedia('(hover: hover) and (pointer: fine)').matches;
export const ehMac = /Mac|iPhone|iPad/.test(navigator.platform);

const GRUPOS = [
  [
    'Na grade',
    [
      [['←', '↑', '→', '↓'], 'Andar entre as fotos'],
      [['Enter'], 'Abrir a foto'],
      [['Home', 'End'], 'Primeira e última foto'],
      [['PgUp', 'PgDn'], 'Uma tela acima ou abaixo'],
      [['Shift', 'F'], 'Favoritar a foto em destaque'],
    ],
  ],
  [
    'Na foto aberta',
    [
      [['←', '→'], 'Foto anterior e próxima'],
      [['Home', 'End'], 'Primeira e última foto'],
      [['Shift', 'F'], 'Favoritar'],
      [['Shift', 'D'], 'Baixar'],
      [['Shift', 'R'], 'Girar'],
      [['C'], 'Copiar link'],
      [['R'], 'Renomear'],
      [['Delete'], 'Apagar, com confirmação'],
      [['I'], 'Informações'],
      [['Z'], 'Ampliar e mover com as setas'],
      [['Esc'], 'Fechar'],
    ],
  ],
  [
    'Em qualquer tela',
    [
      [[ehMac ? 'Cmd' : 'Ctrl', 'K'], 'Buscar'],
      [['U'], 'Enviar fotos'],
      [[ehMac ? 'Cmd' : 'Ctrl', 'V'], 'Colar uma imagem para enviar'],
      [['?'], 'Abrir esta lista'],
    ],
  ],
];

const PASSOS = [
  { id: 'setas', teclas: ['←', '↑', '→', '↓'], texto: 'Use as setas para andar entre as fotos.' },
  { id: 'abrir', teclas: ['Enter'], texto: 'Aperte Enter para abrir a foto em destaque.' },
  { id: 'passar', teclas: ['←', '→'], texto: 'Passe para a foto ao lado.' },
  { id: 'favoritar', teclas: ['Shift', 'F'], texto: 'Aperte Shift + F para favoritar esta foto.' },
  { id: 'fechar', teclas: ['Esc'], texto: 'Aperte Esc para voltar para a grade.' },
  { id: 'ajuda', teclas: ['?'], texto: 'Aperte ? para ver a lista de atalhos.' },
];

const NOMES_DAS_TECLAS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc', Enter: 'Enter', Shift: 'Shift' };
const MODIFICADORAS = ['Shift', 'Cmd', 'Ctrl'];

let deps = null;
let lembrada = null;
const tutorial = { ativo: false, passo: 0, esperandoFinal: false, trocando: false, pendente: null, agendado: false };

const esperar = (ms) => new Promise((pronto) => setTimeout(pronto, ms));

function fim(animacao) {
  const duracao = Number(animacao.effect?.getTiming().duration) || 0;
  return Promise.race([animacao.finished.catch(() => {}), esperar(duracao + 80)]);
}

function tecla(nome, pequena = false) {
  const kbd = document.createElement('kbd');
  kbd.className = pequena ? 'tecla tecla--pequena' : 'tecla';
  kbd.textContent = nome;
  kbd.dataset.tecla = nome;
  return kbd;
}

function teclasComMais(teclas, pequena) {
  return teclas.flatMap((nome, posicao) => (posicao > 0 && MODIFICADORAS.includes(teclas[0]) ? ['+', tecla(nome, pequena)] : [tecla(nome, pequena)]));
}

const botoesDaGrade = () => [...$('grade').querySelectorAll('.grade__botao')];
const botoesDaFaixa = () => ($('favoritas-destaque')?.hidden ? [] : [...$('favoritas-faixa').querySelectorAll('button')]);
const telaPrincipalAberta = () => !$('tela-principal').hidden;
const visorAberto = () => $('visor').open;

function dialogoPorCima() {
  return [...document.querySelectorAll('dialog[open]')].filter((dialogo) => dialogo.id !== 'visor').at(-1) ?? null;
}

export function garantirParadaNaGrade() {
  const botoes = botoesDaGrade();
  if (botoes.length === 0 || botoes.some((botao) => botao.tabIndex === 0)) return;
  const alvo = (lembrada && $('grade').querySelector(`[data-id="${CSS.escape(lembrada)}"] .grade__botao`)) || botoes[0];
  alvo.tabIndex = 0;
}

function marcarParada(botao) {
  for (const outro of $('grade').querySelectorAll('.grade__botao[tabindex="0"]')) if (outro !== botao) outro.tabIndex = -1;
  botao.tabIndex = 0;
  lembrada = botao.closest('[data-id]')?.dataset.id ?? null;
}

function botaoAtual() {
  return $('grade').querySelector('.grade__botao[tabindex="0"]') ?? botoesDaGrade()[0] ?? null;
}

function focar(botao) {
  if (!botao) return;
  if (botao.classList.contains('grade__botao')) marcarParada(botao);
  botao.focus({ preventScroll: true });
  botao.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: semMovimento.matches ? 'auto' : 'smooth' });
  seguirFoco();
}

function primeiroVisivel() {
  return botoesDaGrade().find((botao) => {
    const caixa = botao.getBoundingClientRect();
    return caixa.top >= 0 && caixa.bottom <= innerHeight;
  });
}

function maisProximo(origem, alvoY, sentido) {
  const centroX = origem.left + origem.width / 2;
  let melhor = null;
  let melhorDy = Infinity;
  let melhorDx = Infinity;
  for (const botao of botoesDaGrade()) {
    const caixa = botao.getBoundingClientRect();
    if ((caixa.top - origem.top) * sentido < origem.height / 2) continue;
    const dy = Math.abs(caixa.top - alvoY);
    const dx = Math.abs(caixa.left + caixa.width / 2 - centroX);
    if (dy < melhorDy - 4 || (Math.abs(dy - melhorDy) <= 4 && dx < melhorDx)) {
      melhor = botao;
      melhorDy = dy;
      melhorDx = dx;
    }
  }
  return melhor;
}

function vizinhaVertical(botao, sentido, distancia) {
  const origem = botao.getBoundingClientRect();
  const alvoY = origem.top + sentido * (distancia ?? origem.height);
  let destino = maisProximo(origem, alvoY, sentido);
  if (!destino && sentido > 0 && deps.desenharMais()) destino = maisProximo(botao.getBoundingClientRect(), alvoY, sentido);
  return destino;
}

function tremer(elemento) {
  if (semMovimento.matches || !elemento) return;
  elemento.animate([{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
}

function teclaNaFaixa(evento, botao) {
  const lista = botoesDaFaixa();
  const posicao = lista.indexOf(botao);
  const destinos = { ArrowLeft: lista[posicao - 1], ArrowRight: lista[posicao + 1], Home: lista[0], End: lista.at(-1), ArrowDown: botaoAtual() };
  if (!(evento.key in destinos)) return false;
  evento.preventDefault();
  if (destinos[evento.key]) focar(destinos[evento.key]);
  else tremer(botao);
  if (evento.key.startsWith('Arrow')) avisarTutorial('setas');
  return true;
}

function idEmFoco(foco) {
  return foco?.closest('#grade [data-id], #favoritas-faixa [data-id]')?.dataset.id ?? null;
}

function teclaNaGrade(evento) {
  const foco = document.activeElement;
  const naGrade = Boolean(foco?.classList.contains('grade__botao'));
  const naFaixa = Boolean(foco?.closest('#favoritas-faixa'));
  const livre = !foco || foco === document.body || naGrade;

  if (naFaixa && teclaNaFaixa(evento, foco)) return;

  if (evento.key.startsWith('Arrow') && livre) {
    const lista = botoesDaGrade();
    if (lista.length === 0) return;
    evento.preventDefault();
    if (!naGrade) {
      const atual = botaoAtual();
      const caixa = atual?.getBoundingClientRect();
      focar(caixa && caixa.top >= 0 && caixa.bottom <= innerHeight ? atual : (primeiroVisivel() ?? atual));
      avisarTutorial('setas');
      return;
    }
    const posicao = lista.indexOf(foco);
    let destino = null;
    if (evento.key === 'ArrowLeft') destino = lista[posicao - 1];
    if (evento.key === 'ArrowRight') {
      destino = lista[posicao + 1];
      if (!destino && deps.desenharMais()) destino = botoesDaGrade()[posicao + 1];
    }
    if (evento.key === 'ArrowDown') destino = vizinhaVertical(foco, 1);
    if (evento.key === 'ArrowUp') destino = vizinhaVertical(foco, -1) ?? botoesDaFaixa()[0];
    if (destino) focar(destino);
    else tremer(foco.closest('li'));
    avisarTutorial('setas');
    return;
  }

  if (naGrade && (evento.key === 'Home' || evento.key === 'End')) {
    evento.preventDefault();
    if (evento.key === 'End') deps.desenharTudo();
    const lista = botoesDaGrade();
    focar(evento.key === 'Home' ? lista[0] : lista.at(-1));
    return;
  }

  if (naGrade && (evento.key === 'PageDown' || evento.key === 'PageUp')) {
    evento.preventDefault();
    const sentido = evento.key === 'PageDown' ? 1 : -1;
    const lista = botoesDaGrade();
    focar(vizinhaVertical(foco, sentido, innerHeight * 0.8) ?? (sentido > 0 ? lista.at(-1) : lista[0]));
    return;
  }

  const letra = evento.key.toLowerCase();
  if (letra === 'f' && evento.shiftKey && (naGrade || naFaixa) && !deps.estaEmSelecao()) {
    evento.preventDefault();
    const id = idEmFoco(foco);
    if (id) deps.alternarFavorita(id);
    return;
  }

  if (letra === 'u' && !evento.shiftKey && deps.podeEnviar()) {
    evento.preventDefault();
    $('zona').click();
  }
}

function aoApertar(evento) {
  if (typeof evento.key !== 'string' || evento.defaultPrevented || evento.metaKey || evento.ctrlKey || evento.altKey) return;
  if (evento.target.closest?.('input, textarea, select, [contenteditable]')) return;
  const porCima = dialogoPorCima();
  if (porCima) {
    if (porCima.id === 'ajuda' && evento.key === '?') {
      evento.preventDefault();
      porCima.close();
    }
    return;
  }
  if (visorAberto() || $('mais')?.matches(':popover-open')) return;
  if (evento.key === '?') {
    evento.preventDefault();
    abrirAjuda();
    return;
  }
  if (telaPrincipalAberta()) teclaNaGrade(evento);
}

function desenharAjuda() {
  $('ajuda-grupos').replaceChildren(
    ...GRUPOS.map(([titulo, linhas]) => {
      const grupo = document.createElement('section');
      grupo.className = 'ajuda__grupo';
      const subtitulo = document.createElement('h3');
      subtitulo.className = 'ajuda__subtitulo';
      subtitulo.textContent = titulo;
      grupo.append(
        subtitulo,
        ...linhas.map(([teclas, texto]) => {
          const linha = document.createElement('p');
          linha.className = 'ajuda__linha';
          const descricao = document.createElement('span');
          descricao.textContent = texto;
          const grupoDeTeclas = document.createElement('span');
          grupoDeTeclas.className = 'ajuda__teclas';
          grupoDeTeclas.append(...teclasComMais(teclas, true));
          linha.append(descricao, grupoDeTeclas);
          return linha;
        }),
      );
      return grupo;
    }),
  );
}

let focoAntesDaAjuda = null;

export function abrirAjuda() {
  const ajuda = $('ajuda');
  if (!ajuda || ajuda.open) return;
  focoAntesDaAjuda = document.activeElement;
  if ($('mais')?.matches(':popover-open')) $('mais').hidePopover();
  ajuda.showModal();
  if (!semMovimento.matches) {
    ajuda.querySelectorAll('.ajuda__grupo').forEach((grupo, posicao) => {
      grupo.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 60 + posicao * 60, easing: SUAVE, fill: 'backwards' });
    });
  }
  avisarTutorial('ajuda');
}

const anel = { elemento: null, quadro: null, x: 0, y: 0, l: 0, a: 0, vivo: false };

function alvoDoAnel() {
  const foco = document.activeElement;
  if (visorAberto() || !document.documentElement.classList.contains('teclado-ativo')) return null;
  if (!foco?.matches?.('.grade__botao, #favoritas-faixa button') || foco.getClientRects().length === 0) return null;
  return foco;
}

function passoDoAnel() {
  try {
    const alvo = alvoDoAnel();
    if (!alvo?.isConnected) {
      anel.elemento.classList.remove('anel-de-foco--visivel');
      anel.vivo = false;
      anel.quadro = null;
      return;
    }
    const caixa = alvo.getBoundingClientRect();
    const meta = { x: caixa.left, y: caixa.top, l: caixa.width, a: caixa.height };
    const fator = !anel.vivo || semMovimento.matches ? 1 : 0.24;
    let falta = 0;
    for (const chave of ['x', 'y', 'l', 'a']) {
      anel[chave] += (meta[chave] - anel[chave]) * fator;
      falta = Math.max(falta, Math.abs(meta[chave] - anel[chave]));
    }
    anel.vivo = true;
    anel.elemento.style.transform = `translate(${anel.x}px, ${anel.y}px)`;
    anel.elemento.style.width = `${anel.l}px`;
    anel.elemento.style.height = `${anel.a}px`;
    anel.elemento.style.borderRadius = getComputedStyle(alvo.closest('li') ?? alvo).borderRadius;
    anel.elemento.classList.add('anel-de-foco--visivel');
    if (falta < 0.5) {
      anel.quadro = null;
      return;
    }
  } catch (erro) {
    console.error(erro);
    anel.vivo = false;
    anel.quadro = null;
    return;
  }
  anel.quadro = requestAnimationFrame(passoDoAnel);
}

export function seguirFoco() {
  if (!anel.elemento || anel.quadro) return;
  anel.quadro = requestAnimationFrame(passoDoAnel);
}

function montarTutorial() {
  const casa = visorAberto() ? $('visor') : document.body;
  const cartao = $('tutorial');
  if (cartao && cartao.parentElement !== casa) casa.append(cartao);
}

function pintarPasso() {
  const passo = PASSOS[tutorial.passo];
  $('tutorial-etapa').textContent = `Atalhos de teclado · ${tutorial.passo + 1} de ${PASSOS.length}`;
  $('tutorial-cheio').style.width = `${(tutorial.passo / PASSOS.length) * 100}%`;
  $('tutorial-teclas').replaceChildren(...teclasComMais(passo.teclas, false));
  $('tutorial-texto').textContent = passo.texto;
  $('tutorial-acoes').hidden = true;
  $('tutorial-pular').hidden = false;
}

async function trocarConteudo(mudar) {
  const corpo = $('tutorial-corpo');
  if (semMovimento.matches) {
    mudar();
    return;
  }
  await fim(corpo.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' }));
  mudar();
  await fim(corpo.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: SUAVE, fill: 'forwards' }));
}

function guardarVisto() {
  try {
    localStorage.setItem(CHAVE_TUTORIAL, '1');
  } catch {
    return;
  }
}

function jaViu() {
  try {
    return localStorage.getItem(CHAVE_TUTORIAL) === '1';
  } catch {
    return true;
  }
}

export function iniciarTutorial() {
  if (!$('tutorial')) return;
  Object.assign(tutorial, { ativo: true, passo: 0, esperandoFinal: false, trocando: false, pendente: null });
  montarTutorial();
  pintarPasso();
  $('tutorial').hidden = false;
  sincronizarComVisor();
}

function encerrarTutorial() {
  tutorial.ativo = false;
  tutorial.esperandoFinal = false;
  guardarVisto();
  const cartao = $('tutorial');
  if (semMovimento.matches) {
    cartao.hidden = true;
    return;
  }
  fim(cartao.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(24px)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' })).then(() => {
    for (const animacao of cartao.getAnimations()) animacao.cancel();
    if (!tutorial.ativo) cartao.hidden = true;
  });
}

function irParaPasso(indice) {
  if (indice === tutorial.passo) return;
  tutorial.passo = indice;
  trocarConteudo(pintarPasso);
}

function sincronizarComVisor() {
  if (!tutorial.ativo || tutorial.esperandoFinal) return;
  if (visorAberto() && tutorial.passo < 2) irParaPasso(2);
  if (!visorAberto() && (tutorial.passo === 2 || tutorial.passo === 3)) irParaPasso(1);
}

function mostrarFinal() {
  montarTutorial();
  trocarConteudo(() => {
    $('tutorial-etapa').textContent = 'Atalhos de teclado';
    $('tutorial-cheio').style.width = '100%';
    const icone = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icone.setAttribute('class', 'tutorial__icone');
    icone.setAttribute('viewBox', '0 0 24 24');
    icone.setAttribute('aria-hidden', 'true');
    const traco = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    traco.setAttribute('d', 'M5 12.5l4.5 4.5L19 7.5');
    icone.append(traco);
    $('tutorial-teclas').replaceChildren(icone);
    $('tutorial-texto').textContent = 'Pronto. A lista abre sempre que você apertar ? ou pelo menu Mais.';
    $('tutorial-pular').hidden = true;
    $('tutorial-acoes').hidden = false;
    $('tutorial-concluir').focus({ preventScroll: true });
  });
}

export async function avisarTutorial(acao) {
  if (acao === 'abrir' || acao === 'fechar') montarTutorial();
  if (!tutorial.ativo) return;
  if (tutorial.trocando) {
    tutorial.pendente = acao;
    return;
  }
  if (tutorial.esperandoFinal || PASSOS[tutorial.passo].id !== acao) {
    if (acao === 'abrir' || acao === 'fechar') sincronizarComVisor();
    return;
  }
  tutorial.trocando = true;
  try {
    for (const kbd of $('tutorial-teclas').querySelectorAll('.tecla')) kbd.classList.add('tecla--certa');
    $('tutorial-cheio').style.width = `${((tutorial.passo + 1) / PASSOS.length) * 100}%`;
    if (acao === 'ajuda') {
      tutorial.esperandoFinal = true;
      return;
    }
    await esperar(semMovimento.matches ? 0 : 380);
    tutorial.passo += 1;
    await trocarConteudo(pintarPasso);
  } finally {
    tutorial.trocando = false;
  }
  const pendente = tutorial.pendente;
  tutorial.pendente = null;
  if (pendente) avisarTutorial(pendente);
}

export function agendarTutorial() {
  if (!temTeclado || tutorial.agendado || tutorial.ativo || jaViu() || !$('tutorial')) return;
  tutorial.agendado = true;
  let tentativas = 0;
  const tentar = () => {
    tentativas += 1;
    const livre = telaPrincipalAberta() && !visorAberto() && !dialogoPorCima() && botoesDaGrade().length > 0;
    if (livre) {
      iniciarTutorial();
      return;
    }
    if (tentativas < 20) setTimeout(tentar, 3000);
    else tutorial.agendado = false;
  };
  setTimeout(tentar, 1500);
}

function piscarTecla(evento) {
  if (!tutorial.ativo || typeof evento.key !== 'string') return;
  const nome = NOMES_DAS_TECLAS[evento.key] ?? evento.key.toUpperCase();
  for (const kbd of $('tutorial-teclas').querySelectorAll('.tecla')) {
    if (kbd.dataset.tecla !== nome) continue;
    kbd.classList.add('tecla--apertada');
    setTimeout(() => kbd.classList.remove('tecla--apertada'), 140);
  }
}

export function ligarAtalhos(dependencias) {
  deps = dependencias;
  if (!$('ajuda')) return;

  desenharAjuda();
  $('mais-atalhos').hidden = !temTeclado;
  $('mais-atalhos').addEventListener('click', abrirAjuda);
  $('ajuda-tutorial').addEventListener('click', () => {
    $('ajuda').close();
    iniciarTutorial();
  });
  $('ajuda').addEventListener('click', (evento) => {
    if (evento.target === $('ajuda')) $('ajuda').close();
  });
  $('ajuda').addEventListener('close', () => {
    try {
      if (focoAntesDaAjuda?.isConnected) focoAntesDaAjuda.focus({ preventScroll: true });
      if (tutorial.ativo && tutorial.esperandoFinal) mostrarFinal();
    } catch (erro) {
      console.error(erro);
    }
  });
  $('tutorial-pular').addEventListener('click', encerrarTutorial);
  $('tutorial-concluir').addEventListener('click', encerrarTutorial);

  anel.elemento = document.createElement('div');
  anel.elemento.className = 'anel-de-foco';
  anel.elemento.setAttribute('aria-hidden', 'true');
  document.body.append(anel.elemento);

  $('grade').addEventListener('focusin', (evento) => {
    const botao = evento.target.closest('.grade__botao');
    if (botao) marcarParada(botao);
    seguirFoco();
  });
  $('favoritas-faixa').addEventListener('focusin', seguirFoco);
  addEventListener('scroll', () => anel.vivo && seguirFoco(), { passive: true, capture: true });
  addEventListener('resize', () => anel.vivo && seguirFoco());
  document.addEventListener('focusout', () => anel.vivo && seguirFoco());

  document.addEventListener(
    'keydown',
    (evento) => {
      document.documentElement.classList.add('teclado-ativo');
      try {
        piscarTecla(evento);
      } catch (erro) {
        console.error(erro);
      }
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    () => {
      document.documentElement.classList.remove('teclado-ativo');
      if (anel.vivo) seguirFoco();
    },
    true,
  );
  document.addEventListener('keydown', (evento) => {
    try {
      aoApertar(evento);
    } catch (erro) {
      console.error(erro);
    }
  });
}
