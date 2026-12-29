const celular = matchMedia('(max-width: 560px)');
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FRACAO_QUE_FECHA = 0.25;
const VELOCIDADE_QUE_FECHA = 0.45;
const ESPERA_DO_VOLTAR = 300;

export function ligarFolha(dialogo, { topo, fechaPorFora = () => true } = {}) {
  let fechando = false;
  let arraste = null;

  function animar(quadros, duracao, curva = CURVA) {
    if (semMovimento.matches) return Promise.resolve();
    return dialogo.animate(quadros, { duration: duracao, easing: curva }).finished.catch(() => {});
  }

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

  async function fechar({ de = 0 } = {}) {
    if (!dialogo.open || fechando) return;
    fechando = true;
    dialogo.dataset.fechando = 'sim';
    try {
      if (celular.matches) await animar([{ transform: `translateY(${de}px)` }, { transform: 'translateY(100%)' }], 240, 'ease-in');
      else await animar([{ opacity: 1 }, { opacity: 0, transform: 'translateY(16px)' }], 160, 'ease-in');
    } finally {
      delete dialogo.dataset.fechando;
      dialogo.style.transform = '';
      dialogo.close();
      await sairDoHistorico();
      fechando = false;
    }
  }

  function abrir(foco) {
    if (dialogo.open || fechando) return;
    history.pushState({ folha: true }, '');
    dialogo.showModal();
    foco.focus({ preventScroll: true });
    if (celular.matches) animar([{ transform: 'translateY(100%)' }, { transform: 'none' }], 400);
    else animar([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260);
  }

  function soltar(evento, cancelado) {
    if (arraste?.id !== evento.pointerId) return;
    const { dy, velocidade } = arraste;
    arraste = null;
    if (!cancelado && (dy > dialogo.offsetHeight * FRACAO_QUE_FECHA || (dy > 8 && velocidade > VELOCIDADE_QUE_FECHA))) {
      fechar({ de: dy });
      return;
    }
    dialogo.style.transform = '';
    if (dy > 0) animar([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], 260);
  }

  topo?.addEventListener('pointerdown', (evento) => {
    if (arraste || fechando || !celular.matches) return;
    arraste = { id: evento.pointerId, y: evento.clientY, dy: 0, antes: evento.clientY, quando: evento.timeStamp, velocidade: 0 };
    topo.setPointerCapture(evento.pointerId);
  });
  topo?.addEventListener('pointermove', (evento) => {
    if (arraste?.id !== evento.pointerId) return;
    arraste.dy = Math.max(0, evento.clientY - arraste.y);
    arraste.velocidade = (evento.clientY - arraste.antes) / Math.max(1, evento.timeStamp - arraste.quando);
    arraste.antes = evento.clientY;
    arraste.quando = evento.timeStamp;
    dialogo.style.transform = `translateY(${arraste.dy}px)`;
  });
  topo?.addEventListener('pointerup', (evento) => soltar(evento, false));
  topo?.addEventListener('pointercancel', (evento) => soltar(evento, true));
  dialogo.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    fechar();
  });
  dialogo.addEventListener('click', (evento) => {
    const area = dialogo.getBoundingClientRect();
    const fora = evento.target === dialogo && (evento.clientY < area.top || evento.clientY > area.bottom || evento.clientX < area.left || evento.clientX > area.right);
    if (evento.target.closest('[data-fechar]') || (fora && fechaPorFora())) fechar();
  });
  addEventListener('popstate', () => fechar());

  return { abrir, fechar };
}
