const INICIO_DO_ARRASTE = 8;
const JANELA_DA_VELOCIDADE = 100;
const VELOCIDADE_QUE_DECIDE = 0.55;
const MENOR_GESTO_RAPIDO = 24;
const FRACAO_DO_LADO = 0.28;
const SUBIDA_QUE_DECIDE = 112;
const TEMPO_DA_SAIDA = 260;
const TEMPO_DA_VOLTA = 320;
const TEMPO_DA_ENTRADA = 300;
const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

const ICONES = {
  mesma: '<path d="M20 6 9 17l-5-5" />',
  diferentes: '<path d="M18 6 6 18M6 6l12 12" />',
  pular: '<circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" />',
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

let vezDaCarta = 0;

function aoTerminar(par, movimento) {
  const vez = ++vezDaCarta;
  return movimento.then(() => {
    if (vez === vezDaCarta) soltarAnimacoes(par);
  });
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

export const vestirPar = (par) => par.append(selo('mesma'), selo('diferentes'), selo('pular'));

function seguirDedo(area, { podeComecar, mover, soltar }) {
  let arraste = null;
  let acabouDeArrastar = false;

  area.addEventListener('pointerdown', (evento) => {
    if (arraste || (evento.pointerType === 'mouse' && evento.button !== 0)) return;
    const alvo = podeComecar(evento);
    if (!alvo) return;
    const ponto = { x: evento.clientX, y: evento.clientY, t: evento.timeStamp };
    arraste = { alvo, id: evento.pointerId, x0: ponto.x, y0: ponto.y, dx: 0, dy: 0, ativo: false, amostras: [ponto] };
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
      vezDaCarta++;
      soltarAnimacoes(area);
      area.classList.add('arrastando');
    }
    evento.preventDefault();
    mover(arraste.dx, arraste.dy);
  });

  function terminar(evento, cancelado) {
    if (!arraste || arraste.id !== evento.pointerId) return;
    const atual = arraste;
    arraste = null;
    if (!atual.ativo) return;
    area.classList.remove('arrastando');
    acabouDeArrastar = true;
    setTimeout(() => {
      acabouDeArrastar = false;
    }, 0);
    const ultima = atual.amostras.at(-1);
    const primeira = atual.amostras.find((amostra) => ultima.t - amostra.t <= JANELA_DA_VELOCIDADE) ?? ultima;
    const tempo = Math.max(1, ultima.t - primeira.t);
    soltar({
      alvo: atual.alvo,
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

function ladoDaCarta(dx, dy) {
  if (Math.abs(dy) <= Math.abs(dx)) return 'lado';
  return dy < 0 ? 'cima' : 'baixo';
}

function posicaoDaCarta(dx, dy) {
  if (ladoDaCarta(dx, dy) === 'cima') return `translate(${dx * 0.3}px, ${dy}px)`;
  return `translate(${dx}px, ${dy * 0.25}px) rotate(${dx / 18}deg)`;
}

function pintarSelosDaCarta(par, dx, dy) {
  const lado = ladoDaCarta(dx, dy);
  const largura = par.offsetWidth * FRACAO_DO_LADO;
  seloDe(par, 'mesma').style.opacity = lado === 'lado' ? limitar(dx / largura) : 0;
  seloDe(par, 'diferentes').style.opacity = lado === 'lado' ? limitar(-dx / largura) : 0;
  seloDe(par, 'pular').style.opacity = lado === 'cima' ? limitar(-dy / SUBIDA_QUE_DECIDE) : 0;
}

function decidirCarta(par, { dx, dy, vx }) {
  const lado = ladoDaCarta(dx, dy);
  if (lado === 'baixo') return null;
  if (lado === 'cima') return -dy > SUBIDA_QUE_DECIDE ? 'pular' : null;
  const largura = par.offsetWidth * FRACAO_DO_LADO;
  if (dx > largura || (dx > MENOR_GESTO_RAPIDO && vx > VELOCIDADE_QUE_DECIDE)) return 'mesma';
  if (dx < -largura || (dx < -MENOR_GESTO_RAPIDO && vx < -VELOCIDADE_QUE_DECIDE)) return 'diferentes';
  return null;
}

export function sairDoPar(par, resposta, { dx = 0, dy = 0 } = {}) {
  vezDaCarta++;
  for (const nome of ['mesma', 'diferentes', 'pular']) {
    const marca = seloDe(par, nome);
    for (const animacao of marca.getAnimations()) animacao.cancel();
    marca.style.opacity = nome === resposta ? 1 : 0;
  }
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
  return aoTerminar(par, animar(par, [{ transform: de }, { transform: 'none' }], TEMPO_DA_VOLTA));
}

export function esperarNoPar(par) {
  vezDaCarta++;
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
  return aoTerminar(par, animar(par, [{ transform: 'scale(0.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], TEMPO_DA_ENTRADA));
}

export function ligarDeslize(par, { podeComecar, responder }) {
  seguirDedo(par, {
    podeComecar,
    mover: (dx, dy) => {
      par.style.transform = posicaoDaCarta(dx, dy);
      pintarSelosDaCarta(par, dx, dy);
    },
    soltar: (gesto) => {
      const resposta = gesto.cancelado ? null : decidirCarta(par, gesto);
      if (resposta) responder(resposta, { alvo: gesto.alvo, sair: () => sairDoPar(par, resposta, gesto), voltar: () => voltarCarta(par, gesto) });
      else voltarCarta(par, gesto);
    },
  });
}
