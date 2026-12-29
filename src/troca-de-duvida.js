const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const CURVA_DO_ENCONTRO = 'cubic-bezier(0.45, 0, 0.2, 1)';
const TEMPO_DO_ENCONTRO = 400;
const TEMPO_DA_SAIDA = 200;
const TEMPO_DA_ENTRADA = 300;
const ESPERA_PARA_AVISAR = 350;
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

function criar(classe) {
  const elemento = document.createElement('div');
  elemento.className = classe;
  return elemento;
}

function animar(elemento, quadros, duracao, curva = CURVA) {
  if (semMovimento.matches) return Promise.resolve();
  return elemento.animate(quadros, { duration: duracao, easing: curva, fill: 'both' }).finished.catch(() => {});
}

function soltar(par) {
  for (const animacao of par.getAnimations({ subtree: true })) animacao.cancel();
}

const alturaDasMiniaturas = (lado) => lado.querySelector('.duvida__outros')?.offsetHeight ?? 0;

function encontrar(par) {
  const [fica, vai] = par.children;
  const distancia = (vai.getBoundingClientRect().left - fica.getBoundingClientRect().left) / 2;
  const somem = [...fica.children].filter((parte) => !parte.matches('.duvida__capa, .duvida__nome'));
  const sobe = `translateY(${-alturaDasMiniaturas(fica)}px)`;
  return Promise.all([
    animar(fica.querySelector('.duvida__nome'), [{ transform: 'none' }, { transform: sobe }], TEMPO_DO_ENCONTRO, CURVA_DO_ENCONTRO),
    animar(fica, [{ transform: 'none' }, { transform: `translateX(${distancia}px)` }], TEMPO_DO_ENCONTRO, CURVA_DO_ENCONTRO),
    animar(vai, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.4 }, { transform: `translateX(${-distancia}px)`, opacity: 0 }], TEMPO_DO_ENCONTRO, CURVA_DO_ENCONTRO),
    ...somem.map((parte) => animar(parte, [{ opacity: 1 }, { opacity: 0 }], TEMPO_DA_SAIDA, 'ease')),
  ]);
}

function esperarJuntando(par) {
  const [fica] = par.children;
  const texto = fica.lastElementChild;
  texto.textContent = 'Juntando os rostos...';
  for (const animacao of texto.getAnimations()) animacao.cancel();
  const lugar = `translateY(${-alturaDasMiniaturas(fica)}px)`;
  animar(texto, [{ transform: lugar, opacity: 0 }, { transform: lugar, opacity: 1 }], TEMPO_DA_ENTRADA, 'ease');
  const ondas = criar('duvida__ondas');
  ondas.append(criar('duvida__onda'), criar('duvida__onda'));
  fica.prepend(ondas);
}

function esperarProximas(par) {
  const vagas = [0, 1].map(() => {
    const lado = criar('duvida__lado');
    lado.append(criar('duvida__capa duvida__capa--vaga'));
    return lado;
  });
  par.replaceChildren(...vagas);
  soltar(par);
  animar(par, [{ opacity: 0 }, { opacity: 1 }], TEMPO_DA_ENTRADA, 'ease');
}

export async function trocarPar(par, resposta, preparar) {
  const juntando = resposta === 'mesma';
  const originais = [...par.children];
  const texto = originais[0]?.lastElementChild;
  const textoOriginal = texto?.textContent;
  par.style.minHeight = `${par.offsetHeight}px`;
  par.setAttribute('aria-busy', 'true');
  let relogio = null;
  const saida = (juntando ? encontrar(par) : animar(par, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(-32px)', opacity: 0 }], TEMPO_DA_SAIDA, 'ease-in')).then(() => {
    relogio = setTimeout(() => (juntando ? esperarJuntando(par) : esperarProximas(par)), ESPERA_PARA_AVISAR);
  });
  try {
    const [pintar] = await Promise.all([preparar(), saida]);
    clearTimeout(relogio);
    if (!pintar) return false;
    if (juntando || par.querySelector('.duvida__capa--vaga')) await animar(par, [{ opacity: 1 }, { opacity: 0 }], TEMPO_DA_SAIDA, 'ease');
    pintar();
    soltar(par);
    animar(par, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], TEMPO_DA_ENTRADA).then(() => soltar(par));
    return true;
  } catch (erro) {
    await saida;
    clearTimeout(relogio);
    par.querySelector('.duvida__ondas')?.remove();
    if (texto) texto.textContent = textoOriginal;
    par.replaceChildren(...originais);
    soltar(par);
    throw erro;
  } finally {
    par.style.minHeight = '';
    par.removeAttribute('aria-busy');
  }
}
