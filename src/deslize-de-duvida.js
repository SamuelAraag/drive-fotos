const INICIO_DO_ARRASTE = 8;
const JANELA_DA_VELOCIDADE = 100;
const VELOCIDADE_QUE_DECIDE = 0.55;
const FRACAO_DO_LADO = 0.28;
const FRACAO_DE_CIMA = 0.18;
const DISTANCIA_DO_ROSTO = 72;
const FRACAO_DO_ENCONTRO = 0.6;
const TEMPO_DA_SAIDA = 260;
const TEMPO_DA_VOLTA = 320;
const TEMPO_DA_ENTRADA = 300;
const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

const ICONES = {
  mesma: '<path d="M20 6 9 17l-5-5" />',
  diferentes: '<path d="M18 6 6 18M6 6l12 12" />',
  pular: '<circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" />',
  juntar: '<path d="m6 17 5-5-5-5" /><path d="m13 17 5-5-5-5" />',
};

const TEXTOS = { mesma: 'Mesma pessoa', diferentes: 'Diferentes', pular: 'Não sei' };

const limitar = (valor) => Math.max(0, Math.min(1, valor));

function icone(nome) {
  return `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`;
}

function criar(tag, classe) {
  const elemento = document.createElement(tag);
  elemento.className = classe;
  return elemento;
}

function animar(elemento, quadros, duracao, curva = CURVA) {
  if (!elemento) return Promise.resolve();
  if (semMovimento.matches) {
    const ultimo = quadros.at(-1);
    elemento.animate([ultimo, ultimo], { duration: 1, fill: 'forwards' });
    return Promise.resolve();
  }
  return elemento.animate(quadros, { duration: duracao, easing: curva, fill: 'forwards' }).finished.catch(() => {});
}

function soltarAnimacoes(par) {
  for (const animacao of par.getAnimations({ subtree: true })) animacao.cancel();
}

function selo(resposta) {
  const elemento = criar('div', `duvida__selo duvida__selo--${resposta}`);
  elemento.setAttribute('aria-hidden', 'true');
  elemento.innerHTML = `${icone(resposta)}<span>${TEXTOS[resposta]}</span>`;
  return elemento;
}

const seloDe = (par, resposta) => par.querySelector(`.duvida__selo--${resposta}`);

export function vestirPar(par, versao) {
  par.dataset.versao = versao;
  if (versao === 'cartas') {
    par.append(selo('mesma'), selo('diferentes'), selo('pular'));
    return;
  }
  if (versao !== 'arrastar' || par.children.length < 2) return;
  const [fixo, movel] = par.children;
  fixo.classList.add('duvida__lado--fixo');
  movel.classList.add('duvida__lado--movel');
  const seta = criar('div', 'duvida__seta');
  seta.setAttribute('aria-hidden', 'true');
  seta.innerHTML = icone('juntar');
  movel.append(selo('diferentes'), selo('pular'));
  fixo.append(selo('mesma'));
  par.replaceChildren(movel, seta, fixo);
}

function seguirDedo(area, { podeComecar, alvo, comecar, mover, soltar }) {
  let arraste = null;
  let acabouDeArrastar = false;

  area.addEventListener('pointerdown', (evento) => {
    if (arraste || (evento.pointerType === 'mouse' && evento.button !== 0) || !podeComecar(evento)) return;
    const elemento = alvo(evento);
    if (!elemento) return;
    const ponto = { x: evento.clientX, y: evento.clientY, t: evento.timeStamp };
    arraste = { id: evento.pointerId, elemento, x0: ponto.x, y0: ponto.y, dx: 0, dy: 0, ativo: false, amostras: [ponto] };
  });

  area.addEventListener('pointermove', (evento) => {
    if (!arraste || arraste.id !== evento.pointerId) return;
    arraste.dx = evento.clientX - arraste.x0;
    arraste.dy = evento.clientY - arraste.y0;
    arraste.amostras.push({ x: evento.clientX, y: evento.clientY, t: evento.timeStamp });
    if (arraste.amostras.length > 8) arraste.amostras.shift();
    if (!arraste.ativo) {
      if (Math.hypot(arraste.dx, arraste.dy) < INICIO_DO_ARRASTE) return;
      arraste.ativo = true;
      try {
        area.setPointerCapture(evento.pointerId);
      } catch {
      }
      soltarAnimacoes(area);
      arraste.elemento.classList.add('arrastando');
      comecar?.(arraste.elemento);
    }
    evento.preventDefault();
    mover(arraste.elemento, arraste.dx, arraste.dy);
  });

  function terminar(evento, cancelado) {
    if (!arraste || arraste.id !== evento.pointerId) return;
    const atual = arraste;
    arraste = null;
    if (!atual.ativo) return;
    atual.elemento.classList.remove('arrastando');
    acabouDeArrastar = true;
    setTimeout(() => {
      acabouDeArrastar = false;
    }, 0);
    const ultima = atual.amostras.at(-1);
    const primeira = atual.amostras.find((amostra) => ultima.t - amostra.t <= JANELA_DA_VELOCIDADE) ?? ultima;
    const tempo = Math.max(1, ultima.t - primeira.t);
    soltar(atual.elemento, {
      dx: atual.dx,
      dy: atual.dy,
      vx: (ultima.x - primeira.x) / tempo,
      vy: (ultima.y - primeira.y) / tempo,
      cancelado,
    });
  }

  area.addEventListener('pointerup', (evento) => terminar(evento, false));
  area.addEventListener('pointercancel', (evento) => terminar(evento, true));
  area.addEventListener(
    'click',
    (evento) => {
      if (!acabouDeArrastar) return;
      evento.preventDefault();
      evento.stopPropagation();
    },
    true,
  );
}

const ladoDaCarta = (dx, dy) => (dy < 0 && -dy > Math.abs(dx) ? 'cima' : 'lado');

function posicaoDaCarta(dx, dy) {
  if (ladoDaCarta(dx, dy) === 'cima') return `translate(${dx * 0.3}px, ${dy}px)`;
  return `translate(${dx}px, ${dy * 0.25}px) rotate(${dx / 18}deg)`;
}

function pintarSelosDaCarta(par, dx, dy) {
  const deCima = ladoDaCarta(dx, dy) === 'cima';
  const largura = par.offsetWidth * FRACAO_DO_LADO;
  const altura = par.offsetHeight * FRACAO_DE_CIMA;
  seloDe(par, 'mesma').style.opacity = deCima ? 0 : limitar(dx / largura);
  seloDe(par, 'diferentes').style.opacity = deCima ? 0 : limitar(-dx / largura);
  seloDe(par, 'pular').style.opacity = deCima ? limitar(-dy / altura) : 0;
}

function decidirCarta(par, { dx, dy, vx, vy }) {
  if (ladoDaCarta(dx, dy) === 'cima') return -dy > par.offsetHeight * FRACAO_DE_CIMA || vy < -VELOCIDADE_QUE_DECIDE ? 'pular' : null;
  const largura = par.offsetWidth * FRACAO_DO_LADO;
  if (dx > largura || (dx > 0 && vx > VELOCIDADE_QUE_DECIDE)) return 'mesma';
  if (dx < -largura || (dx < 0 && vx < -VELOCIDADE_QUE_DECIDE)) return 'diferentes';
  return null;
}

function sairDaCarta(par, resposta, { dx = 0, dy = 0 } = {}) {
  for (const nome of ['mesma', 'diferentes', 'pular']) seloDe(par, nome).style.opacity = nome === resposta ? 1 : 0;
  const de = posicaoDaCarta(dx, dy);
  const largura = innerWidth;
  const destino = {
    mesma: `translate(${largura}px, ${dy * 0.25}px) rotate(24deg)`,
    diferentes: `translate(${-largura}px, ${dy * 0.25}px) rotate(-24deg)`,
    pular: `translate(${dx * 0.3}px, ${-innerHeight}px)`,
  }[resposta];
  par.style.transform = '';
  return animar(par, [{ transform: de, opacity: 1 }, { transform: destino, opacity: 0 }], TEMPO_DA_SAIDA, 'ease-in');
}

function voltarCarta(par, { dx, dy }) {
  const de = posicaoDaCarta(dx, dy);
  par.style.transform = '';
  for (const nome of ['mesma', 'diferentes', 'pular']) {
    const marca = seloDe(par, nome);
    const opacidade = Number(marca.style.opacity) || 0;
    marca.style.opacity = 0;
    animar(marca, [{ opacity: opacidade }, { opacity: 0 }], TEMPO_DA_VOLTA);
  }
  return animar(par, [{ transform: de }, { transform: 'none' }], TEMPO_DA_VOLTA).then(() => soltarAnimacoes(par));
}

function medirEncontro(par, movel) {
  const fixo = par.querySelector('.duvida__lado--fixo .duvida__capa').getBoundingClientRect();
  const capa = movel.querySelector('.duvida__capa').getBoundingClientRect();
  return {
    dx: fixo.left + fixo.width / 2 - (capa.left + capa.width / 2),
    dy: fixo.top + fixo.height / 2 - (capa.top + capa.height / 2),
    raio: fixo.width * FRACAO_DO_ENCONTRO,
  };
}

let encontro = null;

const pertoDoFixo = (dx, dy) => Boolean(encontro) && Math.hypot(encontro.dx - dx, encontro.dy - dy) < encontro.raio;

function moverRosto(par, movel, dx, dy) {
  const perto = pertoDoFixo(dx, dy);
  const deCima = ladoDaCarta(dx, dy) === 'cima';
  movel.style.transform = `translate(${dx}px, ${dy}px) scale(${perto ? 0.85 : 1})`;
  par.querySelector('.duvida__lado--fixo').classList.toggle('duvida__lado--perto', perto);
  seloDe(par, 'mesma').style.opacity = 0;
  seloDe(par, 'diferentes').style.opacity = perto || deCima ? 0 : limitar(-dx / DISTANCIA_DO_ROSTO);
  seloDe(par, 'pular').style.opacity = !perto && deCima ? limitar(-dy / DISTANCIA_DO_ROSTO) : 0;
}

function decidirRosto({ dx, dy, vx, vy }) {
  if (pertoDoFixo(dx, dy)) return 'mesma';
  if (ladoDaCarta(dx, dy) === 'cima') return -dy > DISTANCIA_DO_ROSTO || vy < -VELOCIDADE_QUE_DECIDE ? 'pular' : null;
  if (dx > 0 && vx > VELOCIDADE_QUE_DECIDE) return 'mesma';
  if (dx < -DISTANCIA_DO_ROSTO || (dx < 0 && vx < -VELOCIDADE_QUE_DECIDE)) return 'diferentes';
  return null;
}

function sairDoRosto(par, resposta, { dx = 0, dy = 0 } = {}) {
  const movel = par.querySelector('.duvida__lado--movel');
  const fixo = par.querySelector('.duvida__lado--fixo');
  if (!movel || !fixo) return Promise.resolve();
  const de = movel.style.transform || 'none';
  movel.style.transform = '';
  fixo.classList.remove('duvida__lado--perto');
  for (const nome of ['mesma', 'diferentes', 'pular']) seloDe(par, nome).style.opacity = nome === resposta ? 1 : 0;
  if (resposta === 'mesma') {
    const alvo = medirEncontro(par, movel);
    fixo.classList.add('duvida__lado--perto');
    return Promise.all([
      animar(movel, [{ transform: de, opacity: 1 }, { transform: `translate(${alvo.dx}px, ${alvo.dy}px) scale(0.3)`, opacity: 0 }], TEMPO_DA_SAIDA, 'ease-in'),
      animar(fixo, [{ transform: 'none' }, { transform: 'scale(1.04)', offset: 0.6 }, { transform: 'none' }], TEMPO_DA_SAIDA * 2),
    ]);
  }
  const destino = resposta === 'diferentes' ? `translate(${-innerWidth}px, ${dy}px) rotate(-20deg)` : `translate(${dx * 0.3}px, ${-innerHeight / 2}px)`;
  return Promise.all([
    animar(movel, [{ transform: de, opacity: 1 }, { transform: destino, opacity: 0 }], TEMPO_DA_SAIDA, 'ease-in'),
    animar(fixo, [{ opacity: 1 }, { opacity: 0 }], TEMPO_DA_SAIDA, 'ease-in'),
  ]);
}

function voltarRosto(par, movel) {
  const de = movel.style.transform || 'none';
  movel.style.transform = '';
  par.querySelector('.duvida__lado--fixo')?.classList.remove('duvida__lado--perto');
  for (const nome of ['mesma', 'diferentes', 'pular']) seloDe(par, nome).style.opacity = 0;
  return animar(movel, [{ transform: de }, { transform: 'none' }], TEMPO_DA_VOLTA).then(() => soltarAnimacoes(par));
}

export function sairDoPar(par, resposta, gesto) {
  if (par.dataset.versao === 'cartas') return sairDaCarta(par, resposta, gesto);
  if (par.dataset.versao === 'arrastar') return sairDoRosto(par, resposta, gesto);
  return Promise.resolve();
}

export function esperarNoPar(par) {
  soltarAnimacoes(par);
  const vagas = [0, 1].map(() => {
    const lado = criar('div', 'duvida__lado');
    lado.append(criar('div', 'duvida__capa duvida__capa--vaga'));
    return lado;
  });
  par.replaceChildren(...vagas);
  animar(par, [{ opacity: 0 }, { opacity: 1 }], TEMPO_DA_ENTRADA, 'ease');
}

export function entrarNoPar(par) {
  soltarAnimacoes(par);
  par.style.transform = '';
  const quadros = par.dataset.versao === 'cartas' ? [{ transform: 'scale(0.94)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }];
  animar(par, quadros, TEMPO_DA_ENTRADA).then(() => soltarAnimacoes(par));
}

export function ligarDeslize(par, { podeComecar, responder }) {
  const versao = () => par.dataset.versao;
  seguirDedo(par, {
    podeComecar: (evento) => ['cartas', 'arrastar'].includes(versao()) && podeComecar(evento),
    alvo: (evento) => {
      if (versao() === 'cartas') return par;
      if (!evento.target.closest('.duvida__lado--movel .duvida__capa')) return null;
      return par.querySelector('.duvida__lado--movel');
    },
    comecar: (elemento) => {
      encontro = versao() === 'arrastar' ? medirEncontro(par, elemento) : null;
    },
    mover: (elemento, dx, dy) => {
      if (versao() === 'cartas') {
        par.style.transform = posicaoDaCarta(dx, dy);
        pintarSelosDaCarta(par, dx, dy);
        return;
      }
      moverRosto(par, elemento, dx, dy);
    },
    soltar: (elemento, gesto) => {
      const cartas = versao() === 'cartas';
      const resposta = gesto.cancelado ? null : cartas ? decidirCarta(par, gesto) : decidirRosto(gesto);
      if (!resposta) {
        if (cartas) voltarCarta(par, gesto);
        else voltarRosto(par, elemento);
        return;
      }
      responder(resposta, cartas ? sairDaCarta(par, resposta, gesto) : sairDoRosto(par, resposta, gesto));
    },
  });
}
