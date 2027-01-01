import { abrirAjuda, ehMac, temTeclado } from './atalhos.js';
import { desenharModificadora } from './ui.js';

const $ = (id) => document.getElementById(id);
const MACIA = 'cubic-bezier(0.22, 1, 0.36, 1)';
const PESSOAS_SUGERIDAS = 4;
const PAGINAS_SUGERIDAS = 3;
const PESSOAS_NA_LISTA = 6;
const FOTOS_NA_LISTA = 5;
const LETRAS_PARA_FOTO = 3;
const EFEITO = Number(localStorage.getItem('drive-fotos.efeito-da-busca')) || 1;
const larga = matchMedia('(min-width: 900px)');
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

const ICONES = {
  fotos: '<rect width="18" height="18" x="3" y="3" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
  favoritas: '<path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z" />',
  duvidas: '<circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" />',
};

const PAGINAS = [
  { nome: 'Fotos', detalhe: 'Todas as fotos, por dia', rota: '', icone: 'fotos', outras: 'inicio principal grade enviar' },
  { nome: 'Favoritas', detalhe: 'Só as que você favoritou', rota: '#favoritas', icone: 'favoritas', outras: 'coracao curtidas' },
  { nome: 'Pessoas', detalhe: 'Quem aparece nas fotos', rota: '#pessoas', noMenu: '#mais [href="#pessoas"]', outras: 'rostos nomes' },
  { nome: 'É a mesma pessoa?', detalhe: 'Perguntas sobre rostos parecidos', rota: '#pessoas/duvidas', icone: 'duvidas', outras: 'duvidas perguntas rostos juntar' },
  { nome: 'Fotos sem data', detalhe: 'Dar data a uma foto', rota: '#sem-data', noMenu: '#mais-sem-data', outras: 'dia ano calendario' },
  { nome: 'Backup de uma pasta', detalhe: 'Enviar uma pasta inteira', pagina: 'backup.html', noMenu: '#mais [href="backup.html"]', outras: 'copia enviar subir fototeca' },
  { nome: 'Novidades', detalhe: 'O que mudou em cada versão', pagina: 'novidades.html', noMenu: '#mais [href="novidades.html"]', outras: 'versao atualizacao' },
  ...(temTeclado ? [{ nome: 'Atalhos de teclado', detalhe: 'Lista de teclas', aoEscolher: abrirAjuda, noMenu: '#mais-atalhos', outras: 'teclas ajuda' }] : []),
].map((pagina) => ({ ...pagina, tipo: 'pagina', chave: `pagina ${pagina.nome}` }));

let deps = null;
let achados = [];
let marcada = -1;
let fechando = null;
let nomes = [];
let situacaoDosNomes = 'lendo';
let situacaoDasPessoas = 'lendo';
let abertura = 0;
let entrada = Promise.resolve();

const aberta = () => $('busca').open && !fechando;

function protegido(tarefa) {
  return async (evento) => {
    try {
      await tarefa(evento);
    } catch (erro) {
      console.error(erro);
    }
  };
}

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function animar(elemento, quadros, { duration = 260, easing = MACIA, delay = 0, fill = 'backwards' } = {}) {
  if (semMovimento.matches) return Promise.resolve();
  const animacao = elemento.animate(quadros, { duration, easing, delay, fill });
  return Promise.race([animacao.finished.catch(() => {}), new Promise((pronto) => setTimeout(pronto, duration + delay + 40))]);
}

const limpar = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const termoAtual = () => limpar($('busca-campo').value.trim().replace(/\s+/g, ' '));

function notaDoNome(item, termo) {
  item.limpo ??= limpar(item.nome);
  if (item.limpo.startsWith(termo)) return 0;
  if (item.limpo.includes(` ${termo}`)) return 1;
  if (termo.length >= LETRAS_PARA_FOTO && item.limpo.includes(termo)) return 2;
  return item.outras?.split(' ').some((palavra) => palavra.startsWith(termo)) ? 3 : -1;
}

function notaDaFoto(item, termo) {
  item.limpo ??= limpar(item.nome);
  const ponto = item.limpo.lastIndexOf('.');
  const semTipo = ponto > 0 ? item.limpo.slice(0, ponto) : item.limpo;
  if (item.limpo.startsWith(termo)) return 0;
  const onde = semTipo.indexOf(termo);
  if (onde > 0) return /[\s_.()-]/.test(semTipo[onde - 1]) ? 1 : 2;
  return termo.includes('.') && item.limpo.includes(termo) ? 2 : -1;
}

function procurarEm(lista, avaliar, termo) {
  return lista
    .map((item) => ({ item, nota: avaliar(item, termo) }))
    .filter(({ nota }) => nota >= 0)
    .sort((a, b) => a.nota - b.nota);
}

function grupo(titulo, achadas, limite) {
  return { titulo, itens: achadas.slice(0, limite).map(({ item }) => item), total: achadas.length, nota: achadas[0]?.nota ?? Infinity };
}

function procurar(termo) {
  const pessoas = deps.pessoas().map((pessoa) => ({ ...pessoa, tipo: 'pessoa', chave: `pessoa ${pessoa.id}` }));
  if (!termo) {
    const semNota = (lista) => lista.map((item) => ({ item, nota: 0 }));
    return [
      grupo('Pessoas com mais fotos', semNota(pessoas), PESSOAS_SUGERIDAS),
      grupo('Páginas', semNota(PAGINAS), pessoas.length > 0 ? PAGINAS_SUGERIDAS : PAGINAS.length),
    ].filter(({ itens }) => itens.length > 0);
  }
  return [
    grupo('Pessoas', procurarEm(pessoas, notaDoNome, termo), PESSOAS_NA_LISTA),
    grupo('Fotos', termo.length < LETRAS_PARA_FOTO ? [] : procurarEm(nomes, notaDaFoto, termo), FOTOS_NA_LISTA),
    grupo('Páginas', procurarEm(PAGINAS, notaDoNome, termo), PAGINAS.length),
  ]
    .filter(({ itens }) => itens.length > 0)
    .sort((a, b) => a.nota - b.nota);
}

function nomeComDestaque(nome, termo) {
  const elemento = criar('span', 'busca__nome');
  elemento.title = nome;
  const letras = [...nome.normalize('NFC')];
  const limpas = letras.map((letra) => limpar(letra)[0] ?? letra).join('');
  const noInicio = termo ? ` ${limpas}`.indexOf(` ${termo}`) : -1;
  const onde = noInicio >= 0 || termo.length < LETRAS_PARA_FOTO ? noInicio : limpas.indexOf(termo);
  if (onde < 0) elemento.textContent = nome;
  else elemento.append(letras.slice(0, onde).join(''), criar('mark', null, letras.slice(onde, onde + termo.length).join('')), letras.slice(onde + termo.length).join(''));
  return elemento;
}

function figuraDa(item) {
  if (item.tipo === 'pessoa') return deps.rostoDe(item.id);
  if (item.tipo === 'foto') {
    const imagem = deps.imagemDaFoto(item.foto);
    imagem.classList.add('busca__foto');
    return imagem;
  }
  const quadro = criar('span', 'busca__simbolo');
  const doMenu = item.noMenu && document.querySelector(`${item.noMenu} .icone`);
  if (doMenu) quadro.append(doMenu.cloneNode(true));
  else quadro.innerHTML = `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES[item.icone]}</svg>`;
  return quadro;
}

function opcaoDe(item, posicao, termo) {
  const opcao = criar('li', 'busca__item');
  opcao.id = `busca-opcao-${posicao}`;
  opcao.dataset.posicao = posicao;
  opcao.setAttribute('role', 'option');
  const textos = criar('span', 'busca__texto');
  textos.append(nomeComDestaque(item.nome, termo));
  if (item.detalhe) textos.append(criar('span', 'busca__detalhe', item.detalhe));
  opcao.append(figuraDa(item), textos);
  return opcao;
}

function marcar(posicao, { rolar = true } = {}) {
  marcada = posicao;
  for (const opcao of $('busca-lista').querySelectorAll('.busca__item')) {
    const atual = Number(opcao.dataset.posicao) === posicao;
    opcao.setAttribute('aria-selected', String(atual));
    if (atual && rolar) opcao.scrollIntoView({ block: 'nearest' });
  }
  if (posicao >= 0) $('busca-campo').setAttribute('aria-activedescendant', `busca-opcao-${posicao}`);
  else $('busca-campo').removeAttribute('aria-activedescendant');
}

function avisos(termo) {
  const textos = [];
  const comFotos = termo.length >= LETRAS_PARA_FOTO;
  if (situacaoDasPessoas === 'lendo') textos.push('Carregando as pessoas...');
  if (situacaoDasPessoas === 'falhou') textos.push('As pessoas não carregaram. Confira a internet e abra a busca de novo.');
  if (comFotos && situacaoDosNomes === 'lendo') textos.push('Carregando os nomes das fotos...');
  if (comFotos && situacaoDosNomes === 'falhou') textos.push('Os nomes das fotos não carregaram. Confira a internet e abra a busca de novo.');
  return textos;
}

function semResultado(termo) {
  const quadro = criar('div', 'busca__nada');
  if (termo.length < LETRAS_PARA_FOTO) quadro.append(criar('p', null, 'Continue digitando'), criar('p', 'texto-suave texto-pequeno', 'Com 3 letras, a busca também procura nos nomes das fotos.'));
  else quadro.append(criar('p', null, `Nada encontrado para "${$('busca-campo').value.trim()}"`), criar('p', 'texto-suave texto-pequeno', 'A busca acha pessoas com nome, fotos pelo nome do arquivo e páginas do app.'));
  return quadro;
}

function preencher() {
  const termo = termoAtual();
  const grupos = procurar(termo);
  const pendencias = avisos(termo);
  achados = grupos.flatMap(({ itens }) => itens);
  let posicao = 0;
  const partes = grupos.map(({ titulo, itens, total }, qual) => {
    const parte = criar('ul', 'busca__grupo');
    parte.setAttribute('role', 'group');
    parte.setAttribute('aria-labelledby', `busca-grupo-${qual}`);
    const cabeca = criar('li', 'busca__titulo', titulo);
    cabeca.id = `busca-grupo-${qual}`;
    cabeca.setAttribute('role', 'presentation');
    parte.append(cabeca, ...itens.map((item) => opcaoDe(item, posicao++, termo)));
    if (titulo === 'Fotos' && total > itens.length) {
      const resto = criar('li', 'busca__resto', `Mostrando ${itens.length} de ${total.toLocaleString('pt-BR')}. Digite mais do nome para achar a certa.`);
      resto.setAttribute('role', 'presentation');
      parte.append(resto);
    }
    return parte;
  });
  if (achados.length === 0 && pendencias.length === 0) partes.push(semResultado(termo));
  $('busca-lista').replaceChildren(...partes, ...pendencias.map((texto) => criar('p', 'busca__resto', texto)));
  $('busca-limpar').hidden = !$('busca-campo').value;
  const quantos = achados.length === 1 ? '1 resultado' : `${achados.length} resultados`;
  $('busca-anuncio').textContent = [termo ? quantos : '', ...pendencias].filter(Boolean).join('. ');
  return termo;
}

function desenhar({ manter = false } = {}) {
  const dialogo = $('busca');
  const lista = $('busca-lista');
  const crescendo = larga.matches && dialogo.getAnimations().find((animacao) => !(animacao instanceof CSSTransition));
  const noMeio = crescendo ? medidas(dialogo) : null;
  const antes = larga.matches ? lista.offsetHeight : 0;
  const rolagem = lista.scrollTop;
  const escolhida = manter ? achados[marcada]?.chave : null;
  const termo = preencher();
  const mesma = escolhida ? achados.findIndex(({ chave }) => chave === escolhida) : -1;
  marcar(mesma >= 0 ? mesma : termo && achados.length > 0 ? 0 : -1, { rolar: false });
  lista.scrollTop = manter ? rolagem : 0;
  for (const animacao of lista.getAnimations()) animacao.cancel();
  if (crescendo) {
    crescendo.cancel();
    entrada = animar(dialogo, [noMeio, medidas(dialogo)], { duration: 300 });
    return;
  }
  const depois = lista.offsetHeight;
  if (antes > 0 && antes !== depois) {
    animar(lista, [{ height: `${antes}px`, overflow: 'hidden' }, { height: `${depois}px`, overflow: 'hidden' }], { duration: 240 });
  }
}

async function prepararPessoas(minha) {
  situacaoDasPessoas = deps.pessoasProntas() ? 'pronta' : 'lendo';
  if (situacaoDasPessoas === 'pronta') return;
  const conseguiu = await deps.prepararPessoas().catch((erro) => {
    console.error(erro);
    return false;
  });
  if (minha !== abertura) return;
  await entrada;
  if (minha !== abertura) return;
  situacaoDasPessoas = conseguiu ? 'pronta' : 'falhou';
  if (aberta()) desenhar({ manter: true });
}

async function prepararNomes(minha) {
  nomes = [];
  situacaoDosNomes = 'lendo';
  const lidos = await deps.nomesDasFotos().catch((erro) => {
    console.error(erro);
    return null;
  });
  if (minha !== abertura) return;
  situacaoDosNomes = lidos ? 'pronta' : 'falhou';
  nomes = (lidos ?? []).map(({ foto, nome }) => ({ tipo: 'foto', chave: `foto ${foto.id}`, nome, foto }));
  if (aberta() && termoAtual().length >= LETRAS_PARA_FOTO) desenhar({ manter: true });
}

function botaoNaTela() {
  const quadro = $('buscar').getBoundingClientRect();
  return quadro.width > 0 && quadro.bottom > 0 ? quadro : null;
}

function medidas(dialogo) {
  const { top, width, height, borderRadius, transform } = getComputedStyle(dialogo);
  return { top, width, height, borderRadius, transform: transform === 'none' ? 'translateX(0px)' : transform };
}

function medidasDoBotao(dialogo, botao) {
  const meio = (dialogo.parentElement.clientWidth || innerWidth) / 2;
  const largura = botao?.width ?? 166;
  const desvio = botao ? botao.left + botao.width / 2 - meio : 0;
  return { top: `${botao?.top ?? -44}px`, width: `${largura}px`, height: `${botao?.height ?? 36}px`, borderRadius: getComputedStyle($('buscar')).borderRadius, transform: `translateX(${desvio}px)` };
}

function rastroDoBotao() {
  const rastro = criar('span', 'busca__rastro', 'Buscar');
  rastro.setAttribute('aria-hidden', 'true');
  const teclas = $('buscar-teclas').cloneNode(true);
  for (const comId of [teclas, ...teclas.querySelectorAll('[id]')]) comId.removeAttribute('id');
  rastro.append(teclas);
  return rastro;
}

const NO_BOTAO = { linha: 'translate(0, -13px)', icone: 'translateX(-10px) scale(0.67)', campo: 'translateX(-20px)' };

function crescerDoBotao(dialogo) {
  const final = medidas(dialogo);
  const inicio = medidasDoBotao(dialogo, botaoNaTela());
  const rastro = rastroDoBotao();
  const linha = dialogo.querySelector('.busca__linha');
  const conteudo = [...dialogo.querySelectorAll('.busca__titulo, .busca__item, .busca__resto')];
  const emDuasPartes = EFEITO === 2;
  const duration = emDuasPartes ? 620 : 440;
  const soCampo = { ...final, height: `${linha.offsetHeight + 2}px` };
  const quadros = emDuasPartes ? [{ ...inicio, easing: MACIA }, { ...soCampo, offset: 0.52, easing: MACIA }, final] : [inicio, final];
  $('buscar').dataset.viajando = '';
  dialogo.append(rastro);
  const tempoDoCampo = emDuasPartes ? 320 : duration;
  animar(rastro, [{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease' }).then(() => rastro.remove());
  rastro.style.opacity = '0';
  animar(linha, [{ transform: NO_BOTAO.linha }, { transform: 'none' }], { duration: tempoDoCampo });
  animar(linha.querySelector('.icone'), [{ transform: NO_BOTAO.icone }, { transform: 'none' }], { duration: tempoDoCampo });
  animar($('busca-campo'), [{ opacity: 0, transform: NO_BOTAO.campo }, { opacity: 1, transform: 'none' }], { duration: tempoDoCampo - 80, delay: 60 });
  conteudo.forEach((parte, posicao) => {
    animar(parte, [{ opacity: 0, transform: `translateY(${emDuasPartes ? -8 : 10}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: (emDuasPartes ? 300 : 120) + posicao * 18 });
  });
  animar($('busca-pe'), [{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: emDuasPartes ? 400 : 200, easing: 'ease' });
  return animar(dialogo, quadros, { duration, easing: emDuasPartes ? 'linear' : MACIA });
}

async function voltarAoBotao(dialogo) {
  const agora = medidas(dialogo);
  const linha = dialogo.querySelector('.busca__linha');
  const partes = [linha, linha.querySelector('.icone'), $('busca-campo')];
  const estados = partes.map((parte) => {
    const { opacity, transform } = getComputedStyle(parte);
    return { opacity, transform };
  });
  for (const animacao of dialogo.getAnimations({ subtree: true })) if (!(animacao instanceof CSSTransition)) animacao.cancel();
  dialogo.querySelector('.busca__rastro')?.remove();
  const rastro = rastroDoBotao();
  dialogo.append(rastro);
  const opcoes = { duration: 300, fill: 'both' };
  const saida = [
    [dialogo, [agora, medidasDoBotao(dialogo, botaoNaTela())], opcoes],
    [partes[0], [estados[0], { opacity: 1, transform: NO_BOTAO.linha }], opcoes],
    [partes[1], [estados[1], { opacity: 1, transform: NO_BOTAO.icone }], opcoes],
    [partes[2], [estados[2], { opacity: 0, transform: NO_BOTAO.campo }], { ...opcoes, duration: 120 }],
    [$('busca-lista'), [{ opacity: 1 }, { opacity: 0 }], { ...opcoes, duration: 110 }],
    [$('busca-pe'), [{ opacity: 1 }, { opacity: 0 }], { ...opcoes, duration: 80 }],
    [rastro, [{ opacity: 0 }, { opacity: 1 }], { ...opcoes, duration: 160, delay: 120 }],
  ].map(([parte, quadros, como]) => animar(parte, quadros, como));
  await Promise.all(saida);
  return () => {
    for (const animacao of dialogo.getAnimations({ subtree: true })) animacao.cancel();
    rastro.remove();
  };
}

function entrar() {
  const dialogo = $('busca');
  if (larga.matches) return semMovimento.matches ? Promise.resolve() : crescerDoBotao(dialogo);
  const entrou = animar(dialogo, [{ opacity: 0 }, { opacity: 1 }], { easing: 'ease-out' });
  animar(dialogo.querySelector('.busca__linha'), [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 480 });
  dialogo.querySelectorAll('.busca__titulo, .busca__item').forEach((linha, posicao) => {
    animar(linha, [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 50 + posicao * 22 });
  });
  return entrou;
}

function abrir() {
  if ($('busca').open || !deps.podeBuscar() || document.querySelector('dialog[open]')) return;
  const minha = ++abertura;
  if ($('mais').matches(':popover-open')) $('mais').hidePopover();
  $('busca-campo').value = '';
  prepararPessoas(minha);
  prepararNomes(minha);
  preencher();
  marcar(-1);
  $('busca').showModal();
  $('busca-lista').scrollTop = 0;
  $('busca-campo').focus();
  $('buscar').setAttribute('aria-expanded', 'true');
  entrada = entrar();
}

export function fechar({ escolheu = false } = {}) {
  const dialogo = $('busca');
  if (!dialogo.open) return Promise.resolve();
  fechando ??= (async () => {
    abertura++;
    dialogo.dataset.fechando = '';
    $('buscar').setAttribute('aria-expanded', 'false');
    $('busca-campo').blur();
    let arrumar = null;
    try {
      if (larga.matches && !escolheu && !semMovimento.matches) arrumar = await voltarAoBotao(dialogo);
      else if (larga.matches) await animar(dialogo, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 160 });
      else await animar(dialogo, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px)' }], { duration: 240, easing: 'ease-in-out' });
    } finally {
      dialogo.close();
      arrumar?.();
      dialogo.querySelector('.busca__rastro')?.remove();
      delete dialogo.dataset.fechando;
      delete $('buscar').dataset.viajando;
      fechando = null;
    }
    if (document.activeElement?.matches('#buscar, #buscar-celular')) document.activeElement.blur();
    $('busca-campo').value = '';
    $('busca-lista').replaceChildren();
    nomes = [];
    achados = [];
  })();
  return fechando;
}

async function escolher(item) {
  if (!item || fechando) return;
  await fechar({ escolheu: true });
  if (item.tipo === 'pessoa') deps.irPara(`#pessoas/${item.id}`);
  else if (item.tipo === 'foto') deps.abrirFoto(item.foto.id);
  else if (item.aoEscolher) item.aoEscolher();
  else if (item.pagina) location.href = item.pagina;
  else deps.irPara(item.rota);
}

function aoTeclar(evento) {
  if (evento.isComposing) return;
  if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
    evento.preventDefault();
    if (achados.length === 0) return;
    const passo = evento.key === 'ArrowDown' ? 1 : -1;
    if (marcada < 0) marcar(passo > 0 ? 0 : achados.length - 1);
    else marcar((marcada + passo + achados.length) % achados.length);
  } else if (evento.key === 'Enter') {
    evento.preventDefault();
    if (!evento.repeat) return escolher(achados[marcada]);
  } else if (evento.key === 'Escape') {
    evento.preventDefault();
    return fechar();
  } else if (evento.key === 'Tab' && larga.matches) evento.preventDefault();
  return null;
}

function ligarTeclado() {
  document.addEventListener('keydown', protegido((evento) => {
    const comModificadora = ehMac ? evento.metaKey && !evento.ctrlKey : evento.ctrlKey && !evento.metaKey;
    if (!comModificadora || evento.altKey || evento.shiftKey || evento.key?.toLowerCase() !== 'k') return;
    if ($('busca').open) {
      evento.preventDefault();
      $('busca-campo').focus();
      $('busca-campo').select();
      return;
    }
    if (!deps.podeBuscar() || document.querySelector('dialog[open]')) return;
    evento.preventDefault();
    abrir();
  }));
}

function acompanharTeclado() {
  const medir = () => $('busca').style.setProperty('--teclado', `${Math.max(0, innerHeight - visualViewport.height)}px`);
  visualViewport?.addEventListener('resize', protegido(medir));
}

export function ligar(dependencias) {
  deps = dependencias;
  const dialogo = $('busca');
  const campo = $('busca-campo');
  const lista = $('busca-lista');
  if (temTeclado) desenharModificadora($('buscar-modificadora'), { comNome: false });
  $('buscar-teclas').hidden = !temTeclado;
  $('busca-pe').hidden = !temTeclado;
  $('buscar').addEventListener('click', protegido(abrir));
  $('buscar-celular').addEventListener('click', protegido(abrir));
  campo.addEventListener('input', protegido(() => aberta() && desenhar()));
  campo.addEventListener('keydown', protegido(aoTeclar));
  campo.addEventListener('blur', protegido(() => {
    setTimeout(protegido(() => {
      if (larga.matches && aberta() && document.hasFocus() && !document.querySelector('dialog[open]:not(#busca)') && document.activeElement !== campo) return fechar();
      return null;
    }));
  }));
  $('busca-limpar').addEventListener('click', protegido(() => {
    campo.value = '';
    campo.focus();
    desenhar();
  }));
  $('busca-cancelar').addEventListener('click', protegido(() => fechar()));
  dialogo.addEventListener('cancel', protegido((evento) => {
    evento.preventDefault();
    return fechar();
  }));
  dialogo.addEventListener('mousedown', protegido((evento) => {
    if (evento.target !== campo) evento.preventDefault();
  }));
  dialogo.addEventListener('click', protegido((evento) => (evento.target === dialogo ? fechar() : null)));
  lista.addEventListener('click', protegido((evento) => {
    const opcao = evento.target.closest('.busca__item');
    return opcao ? escolher(achados[Number(opcao.dataset.posicao)]) : null;
  }));
  lista.addEventListener('pointermove', protegido((evento) => {
    const opcao = evento.pointerType === 'mouse' && evento.target.closest('.busca__item');
    if (opcao && Number(opcao.dataset.posicao) !== marcada) marcar(Number(opcao.dataset.posicao), { rolar: false });
  }));
  larga.addEventListener('change', protegido(() => fechar()));
  ligarTeclado();
  acompanharTeclado();
}
