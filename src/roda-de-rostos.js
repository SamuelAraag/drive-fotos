const $ = (id) => document.getElementById(id);
const ROSTOS = 6;
const ESPERA_PARA_MOSTRAR = 350;
const ESPERA_DA_DEMORA = 10000;
const ENTRE_ROSTOS = 110;
const CHEGADA = 380;
const TEMPO_DO_CERTO = 720;
const LADO_DO_CERTO = 72;
const CARTOES_NO_VOO = 12;
const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const PESSOA = '<svg class="rosto-vago__pessoa" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="28" r="13" /><path d="M10 72a26 24 0 0 1 52 0z" /></svg>';
const CERTO = '<svg class="rosto-vago__certo" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m4 12 5 5L20 6" /></svg>';
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

let ativa = false;
let parada = false;
let vez = 0;
let relogioDaEntrada = null;
let relogioDaDemora = null;
let partida = null;

const pausa = (tempo) => new Promise((seguir) => setTimeout(seguir, semMovimento.matches ? 0 : tempo));
const numero = (valor) => valor.toLocaleString('pt-BR');
const rostos = () => [...$('roda-giro').querySelectorAll('.rosto-vago')];

function depois(tarefa, tempo) {
  return setTimeout(() => {
    try {
      tarefa();
    } catch (erro) {
      console.error(erro);
    }
  }, tempo);
}

function animar(elemento, quadros, opcoes) {
  return semMovimento.matches ? Promise.resolve() : elemento.animate(quadros, { easing: CURVA, fill: 'backwards', ...opcoes }).finished.catch(() => {});
}

function trocar(elemento, texto) {
  if (elemento.textContent === texto) return;
  elemento.textContent = texto;
  animar(elemento, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240 });
}

function falar(texto) {
  $('carrega-fala').textContent = texto;
}

function montar() {
  $('roda').classList.remove('roda--pronta');
  $('roda-giro').replaceChildren(
    ...Array.from({ length: ROSTOS }, (_, posicao) => {
      const lugar = document.createElement('span');
      lugar.className = 'roda__lugar';
      lugar.style.setProperty('--angulo', `${(posicao * 360) / ROSTOS}deg`);
      lugar.style.setProperty('--espera', `${posicao * ENTRE_ROSTOS}ms`);
      const rosto = document.createElement('span');
      rosto.className = 'rosto-vago';
      rosto.style.setProperty('--onda', `${posicao * 0.12}s`);
      rosto.innerHTML = posicao === ROSTOS - 1 ? PESSOA + CERTO : PESSOA;
      lugar.append(rosto);
      return lugar;
    }),
  );
  $('roda-ano').textContent = '';
  andar({ lidos: 0, total: 0, rostos: 0, nomeadas: 0 });
}

function contarDemora() {
  clearTimeout(relogioDaDemora);
  relogioDaDemora = depois(() => {
    trocar($('carrega-dica'), 'A conexão está lenta.');
    falar('A conexão está lenta.');
  }, ESPERA_DA_DEMORA);
}

export function andar({ lidos, total, ano, rostos: quantos, nomeadas }) {
  const parte = total > 0 ? lidos / total : 0;
  rostos().forEach((rosto, posicao) => rosto.classList.toggle('rosto-vago--lido', parte >= (posicao + 1) / ROSTOS - 0.001));
  $('roda-feito').style.strokeDashoffset = 1 - parte;
  if (ano) trocar($('roda-ano'), ano);
  $('carrega-nomeadas').textContent = numero(nomeadas);
  $('carrega-rostos').textContent = numero(quantos);
  $('carrega-anos').textContent = total > 0 ? `${lidos} de ${total}` : '0';
  $('carrega-cena').setAttribute('aria-valuemax', total || 1);
  $('carrega-cena').setAttribute('aria-valuenow', lidos);
  $('carrega-cena').setAttribute('aria-valuetext', `${lidos} de ${total} anos`);
}

export function mostrar() {
  if (ativa && !parada) return;
  if (!ativa) {
    vez++;
    montar();
    clearTimeout(relogioDaEntrada);
    relogioDaEntrada = depois(() => {
      $('pessoas-lendo').hidden = false;
      falar('Buscando os rostos.');
    }, ESPERA_PARA_MOSTRAR);
  }
  ativa = true;
  parada = false;
  partida = null;
  $('pessoas-lendo').classList.remove('carrega--parada');
  $('pessoas-lendo').setAttribute('aria-busy', 'true');
  $('carrega-titulo').textContent = 'Buscando os rostos';
  $('carrega-dica').textContent = '';
  $('carrega-acoes').hidden = true;
  contarDemora();
}

export function falhar() {
  if (parada) return;
  mostrar();
  parada = true;
  clearTimeout(relogioDaEntrada);
  clearTimeout(relogioDaDemora);
  $('pessoas-lendo').hidden = false;
  $('pessoas-lendo').classList.add('carrega--parada');
  $('pessoas-lendo').setAttribute('aria-busy', 'false');
  trocar($('carrega-titulo'), 'Não deu para buscar os rostos');
  trocar($('carrega-dica'), 'Seus cadastros continuam salvos. Confira a conexão.');
  $('carrega-acoes').hidden = false;
  animar($('carrega-acoes'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 400 });
  falar('Não deu para buscar os rostos. Seus cadastros continuam salvos.');
}

export function esconder() {
  if (!ativa) return;
  const cartao = $('pessoas-lendo');
  partida = cartao.hidden || parada || !$('roda').classList.contains('roda--pronta') ? null : { cartao: cartao.getBoundingClientRect(), roda: $('roda').getBoundingClientRect() };
  clearTimeout(relogioDaEntrada);
  clearTimeout(relogioDaDemora);
  ativa = false;
  parada = false;
  vez++;
  cartao.hidden = true;
  cartao.setAttribute('aria-busy', 'false');
  falar('');
}

export async function concluir() {
  clearTimeout(relogioDaEntrada);
  clearTimeout(relogioDaDemora);
  if (!ativa || $('pessoas-lendo').hidden) return;
  const minha = vez;
  $('carrega-dica').textContent = '';
  $('roda').classList.add('roda--pronta');
  await pausa((ROSTOS - 1) * ENTRE_ROSTOS + CHEGADA);
  if (minha !== vez) return;
  rostos().at(-1).classList.add('rosto-vago--certo');
  trocar($('carrega-titulo'), 'Pronto');
  await pausa(TEMPO_DO_CERTO);
}

async function sumir({ top, left, width }) {
  const cartao = $('pessoas-lendo');
  const minha = vez;
  Object.assign(cartao.style, { top: `${top}px`, left: `${left}px`, width: `${width}px` });
  cartao.classList.add('carrega--saindo');
  cartao.hidden = false;
  await animar(cartao, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.96)' }], { duration: 260, fill: 'none' });
  cartao.classList.remove('carrega--saindo');
  cartao.removeAttribute('style');
  if (minha === vez) cartao.hidden = true;
}

export function voarPara(cartoes) {
  if (!partida || semMovimento.matches) return;
  const { cartao, roda } = partida;
  partida = null;
  cartoes.slice(0, CARTOES_NO_VOO).forEach((item, posicao) => {
    const destino = item.getBoundingClientRect();
    if (destino.width === 0 || destino.top > innerHeight) return;
    const x = roda.left + roda.width / 2 - destino.left - destino.width / 2;
    const y = roda.top + roda.height / 2 - destino.top - destino.height / 2;
    const tempo = { duration: 520, delay: posicao * 28 };
    animar(item, [{ opacity: 0, transform: `translate(${x}px, ${y}px) scale(${LADO_DO_CERTO / destino.width})` }, { opacity: 1, offset: 0.25 }, { opacity: 1, transform: 'none' }], tempo);
    animar(item.firstChild, [{ borderRadius: '50%' }, { borderRadius: getComputedStyle(item.firstChild).borderRadius }], tempo);
  });
  sumir(cartao).catch((erro) => console.error(erro));
}
