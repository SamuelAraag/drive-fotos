const $ = (id) => document.getElementById(id);
const celular = matchMedia('(max-width: 560px)');
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const MENOR_TECLADO = 120;

const semAcento = (texto) => texto.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function ligarNomear({ criar, rosto, nomeDe, tomDe, conhecidas, salvar }) {
  const folha = $('quem');
  const campo = $('quem-nome');
  const lista = $('quem-lista');
  let alguem = null;
  let outra = null;
  let sugeridas = [];
  let fechando = false;
  let telaSemTeclado = { largura: 0, altura: 0 };

  function animar(quadros, duracao, curva = CURVA) {
    if (semMovimento.matches) return Promise.resolve();
    return folha.animate(quadros, { duration: duracao, easing: curva }).finished.catch(() => {});
  }

  function acompanharTeclado() {
    if (!window.visualViewport) return;
    const { width, height, offsetTop, scale } = visualViewport;
    if (scale > 1.01) {
      folha.classList.remove('dialogo--com-teclado');
      folha.style.removeProperty('--folha-base');
      folha.style.removeProperty('--folha-altura');
      return;
    }
    const largura = Math.round(width);
    telaSemTeclado = { largura, altura: largura === telaSemTeclado.largura ? Math.max(telaSemTeclado.altura, height) : height };
    folha.classList.toggle('dialogo--com-teclado', telaSemTeclado.altura - height > MENOR_TECLADO);
    folha.style.setProperty('--folha-base', `${offsetTop + height}px`);
    folha.style.setProperty('--folha-altura', `${height}px`);
  }

  const deMesmoNome = () => (campo.value.trim() ? conhecidas().find(({ nome }) => semAcento(nome) === semAcento(campo.value)) : null) ?? null;

  function sugestoesPara(busca) {
    const procurado = semAcento(busca);
    const comeca = ({ nome }) => semAcento(nome).startsWith(procurado);
    return conhecidas()
      .filter((pessoa) => pessoa !== outra && (comeca(pessoa) || semAcento(pessoa.nome).includes(` ${procurado}`)))
      .sort((a, b) => comeca(b) - comeca(a) || b.fotos - a.fotos || a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  function sugestao(pessoa) {
    const item = criar('li', 'quem__opcao');
    item.id = `quem-opcao-${pessoa.id}`;
    item.dataset.sugerida = pessoa.id;
    item.setAttribute('role', 'option');
    const texto = criar('span', 'quem__texto');
    texto.append(criar('span', 'quem__nome', pessoa.nome), criar('span', 'texto-suave texto-pequeno', `${pessoa.fotos} fotos`));
    item.append(texto, rosto(tomDe(pessoa)));
    return item;
  }

  function marcarSugestao() {
    const igual = deMesmoNome();
    let marcada = null;
    for (const item of lista.children) {
      const esta = item.dataset.sugerida === String(igual?.id);
      item.setAttribute('aria-selected', String(esta));
      if (esta) marcada = item;
    }
    if (marcada) campo.setAttribute('aria-activedescendant', marcada.id);
    else campo.removeAttribute('aria-activedescendant');
    return marcada;
  }

  function mostrarErro(texto) {
    $('quem-nome-erro').textContent = texto;
    $('quem-nome-erro').hidden = !texto;
    if (texto) campo.setAttribute('aria-invalid', 'true');
    else campo.removeAttribute('aria-invalid');
  }

  function conferir() {
    const igual = deMesmoNome();
    if (!igual) $('quem-igual').textContent = `Ao salvar, ${nomeDe(outra)} fica como outra pessoa.`;
    else if (igual === outra) $('quem-igual').textContent = `${igual.nome} é a pessoa ao lado. As duas viram uma pessoa só.`;
    else $('quem-igual').textContent = `Já existe ${igual.nome}, com ${igual.fotos} fotos. As duas viram uma pessoa só.`;
    $('quem-salvar').textContent = igual ? `Juntar com ${igual.nome}` : 'Salvar';
    if (campo.value.trim()) mostrarErro('');
  }

  function desenharSugestoes(busca) {
    sugeridas = sugestoesPara(busca);
    lista.replaceChildren(...sugeridas.map(sugestao));
    lista.hidden = sugeridas.length === 0;
    lista.scrollTop = 0;
    $('quem-ninguem').hidden = sugeridas.length > 0 || Boolean(deMesmoNome());
    campo.setAttribute('aria-expanded', String(sugeridas.length > 0));
    marcarSugestao();
    $('quem-sugestoes').hidden = sugeridas.length === 0 && $('quem-ninguem').hidden;
    $('quem-sugestoes').style.setProperty('--linhas', Math.min(sugeridas.length, 3));
    $('quem-sugestoes').classList.toggle('quem__sugestoes--vazia', sugeridas.length === 0);
  }

  function escolher(pessoa) {
    campo.value = pessoa.nome;
    campo.setSelectionRange(pessoa.nome.length, pessoa.nome.length);
    conferir();
    marcarSugestao()?.scrollIntoView({ block: 'nearest' });
  }

  function digitou(evento) {
    const digitado = campo.value;
    const completa = evento.inputType === 'insertText' && !evento.isComposing && digitado.trim() && campo.selectionEnd === digitado.length;
    const achada = completa && sugestoesPara(digitado).find(({ nome }) => nome.length > digitado.length && semAcento(nome.slice(0, digitado.length)) === semAcento(digitado));
    if (achada) {
      campo.value = achada.nome;
      campo.setSelectionRange(digitado.length, achada.nome.length);
    }
    conferir();
    desenharSugestoes(digitado);
  }

  function andar(evento) {
    const passo = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
    if (!passo || evento.isComposing || !sugeridas.length) return;
    evento.preventDefault();
    const atual = sugeridas.indexOf(deMesmoNome());
    const proxima = atual < 0 ? (passo > 0 ? 0 : sugeridas.length - 1) : (atual + passo + sugeridas.length) % sugeridas.length;
    escolher(sugeridas[proxima]);
  }

  async function fechar() {
    if (!folha.open || fechando) return;
    fechando = true;
    folha.dataset.fechando = 'sim';
    try {
      if (celular.matches) await animar([{ transform: 'none' }, { transform: 'translateY(100%)' }], 240, 'ease-in');
      else await animar([{ opacity: 1 }, { opacity: 0, transform: 'translateY(16px)' }], 160, 'ease-in');
    } finally {
      delete folha.dataset.fechando;
      folha.close();
      fechando = false;
    }
  }

  campo.addEventListener('input', digitou);
  campo.addEventListener('keydown', andar);
  lista.addEventListener('mousedown', (evento) => evento.preventDefault());
  lista.addEventListener('click', (evento) => {
    const id = evento.target.closest('[data-sugerida]')?.dataset.sugerida;
    const pessoa = sugeridas.find((sugerida) => String(sugerida.id) === id);
    if (pessoa) escolher(pessoa);
  });
  folha.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    fechar();
  });
  folha.addEventListener('click', (evento) => {
    const fora = evento.target === folha && evento.clientY < folha.getBoundingClientRect().top;
    if (evento.target.closest('[data-fechar]') || (fora && !campo.value)) fechar();
  });
  $('quem-form').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (fechando) return;
    const nome = campo.value.trim();
    if (!nome) {
      mostrarErro('Escreva um nome ou apelido.');
      campo.focus();
      return;
    }
    const igual = deMesmoNome();
    await fechar();
    await salvar(alguem, outra, { nome, igual });
  });
  for (const tipo of ['resize', 'scroll']) window.visualViewport?.addEventListener(tipo, acompanharTeclado);
  folha.addEventListener('focusin', () => setTimeout(acompanharTeclado, 400));

  return (quem, aOutra) => {
    alguem = quem;
    outra = aOutra;
    campo.value = '';
    mostrarErro('');
    $('quem-rosto').replaceChildren(rosto(tomDe(quem), 'quem__rosto'));
    conferir();
    desenharSugestoes('');
    acompanharTeclado();
    folha.showModal();
    campo.focus();
    if (celular.matches) animar([{ transform: 'translateY(100%)' }, { transform: 'none' }], 400);
    else animar([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260);
  };
}
