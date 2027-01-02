import { comecarViagem } from './viagem-no-tempo.js';

const TELAS_PARA_TER_BARRA = 12;
const SOME_DEPOIS_DE = 2000;
const COMECA_COM = 5;

export function ligarBarraDeAnos({ telas, lista }) {
  const barra = Object.assign(document.createElement('div'), { className: 'barra-de-anos', hidden: true });
  const alca = Object.assign(document.createElement('div'), { className: 'barra-de-anos__alca', tabIndex: 0 });
  alca.setAttribute('role', 'slider');
  alca.setAttribute('aria-orientation', 'vertical');
  alca.setAttribute('aria-label', 'Ir para outro ano');
  alca.setAttribute('aria-valuemin', '0');
  alca.setAttribute('aria-valuemax', '100');
  alca.innerHTML = '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 15 5 5 5-5" /><path d="m7 9 5-5 5 5" /></svg>';
  const ano = document.createElement('span');
  alca.prepend(ano);
  barra.append(alca);
  document.body.append(barra);

  let arraste = null;
  let sumico = null;
  let marcado = false;

  const curso = () => Math.max(1, barra.clientHeight - alca.offsetHeight);

  function situar(percurso, fracao) {
    const { texto, ano: daVez } = percurso.lugarEm(fracao);
    alca.style.transform = `translateY(${Math.round(fracao * curso())}px)`;
    if (ano.textContent !== daVez) ano.textContent = daVez;
    alca.setAttribute('aria-valuenow', String(Math.round(fracao * 100)));
    alca.setAttribute('aria-valuetext', texto);
  }

  function aparecer() {
    barra.classList.add('barra-de-anos--visivel');
    clearTimeout(sumico);
    sumico = setTimeout(() => {
      if (!arraste && !alca.matches(':hover, :focus-visible')) barra.classList.remove('barra-de-anos--visivel');
    }, SOME_DEPOIS_DE);
  }

  function atualizar({ mostrar = false } = {}) {
    marcado = false;
    if (arraste) return;
    const fracao = telas.some(({ hidden }) => hidden) ? null : lista.fracaoAtual();
    const percurso = fracao === null ? null : lista.percurso();
    barra.hidden = !percurso || percurso.total < innerHeight * TELAS_PARA_TER_BARRA;
    if (barra.hidden) return;
    situar(percurso, fracao);
    if (mostrar) aparecer();
  }

  function pedir() {
    if (marcado) return;
    marcado = true;
    requestAnimationFrame(() => {
      try {
        atualizar({ mostrar: scrollY > 0 });
      } catch (erro) {
        console.error(erro);
      }
    });
  }

  function mover(y) {
    const { top } = barra.getBoundingClientRect();
    arraste.fracao = Math.min(1, Math.max(0, (y - arraste.pegou - top) / curso()));
    if (!arraste.viagem) {
      if (Math.abs(y - arraste.y) < COMECA_COM) return;
      const percurso = lista.percurso();
      Object.assign(arraste, { percurso, viagem: comecarViagem(percurso, arraste.inicial) });
      barra.classList.add('barra-de-anos--viajando');
    }
    arraste.viagem.irPara(arraste.fracao);
    situar(arraste.percurso, arraste.fracao);
  }

  function largar({ desistiu = false } = {}) {
    const atual = arraste;
    if (!atual) return;
    try {
      if (atual.viagem && !desistiu) lista.irParaFracao(atual.fracao);
    } finally {
      arraste = null;
      barra.classList.remove('barra-de-anos--viajando');
      atual.viagem?.terminar().catch((erro) => console.error(erro));
      atualizar({ mostrar: true });
    }
  }

  const comCuidado = (fazer) => (evento) => {
    try {
      fazer(evento);
    } catch (erro) {
      console.error(erro);
    }
  };

  alca.addEventListener('pointerdown', comCuidado((evento) => {
    if (arraste || evento.button > 0) return;
    const fracao = lista.fracaoAtual();
    if (fracao === null) return;
    alca.setPointerCapture(evento.pointerId);
    arraste = { id: evento.pointerId, y: evento.clientY, pegou: evento.clientY - alca.getBoundingClientRect().top, inicial: fracao, fracao, viagem: null };
    aparecer();
  }));
  alca.addEventListener('pointermove', comCuidado((evento) => arraste?.id === evento.pointerId && mover(evento.clientY)));
  alca.addEventListener('pointerup', comCuidado((evento) => arraste?.id === evento.pointerId && largar()));
  alca.addEventListener('pointercancel', comCuidado((evento) => arraste?.id === evento.pointerId && largar({ desistiu: true })));
  alca.addEventListener('lostpointercapture', comCuidado((evento) => arraste?.id === evento.pointerId && largar()));
  alca.addEventListener('touchstart', (evento) => evento.cancelable && evento.preventDefault(), { passive: false });
  alca.addEventListener('contextmenu', (evento) => evento.preventDefault());
  alca.addEventListener('focus', aparecer);
  alca.addEventListener('blur', aparecer);
  alca.addEventListener('keydown', comCuidado((evento) => {
    const passo = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[evento.key];
    const ponta = { Home: 0, End: 1 }[evento.key];
    if (passo === undefined && ponta === undefined) return;
    evento.preventDefault();
    evento.stopPropagation();
    lista.irParaFracao(ponta ?? lista.percurso().anoVizinho(lista.fracaoAtual(), passo));
    atualizar({ mostrar: true });
  }));
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir, { passive: true });
  const vigia = new MutationObserver(comCuidado(() => atualizar()));
  for (const tela of telas) vigia.observe(tela, { attributes: true, attributeFilter: ['hidden'] });
  return { atualizar };
}
