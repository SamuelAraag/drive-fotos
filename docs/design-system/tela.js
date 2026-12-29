import { icone } from './icones.js';

const escolhas = new URLSearchParams(location.search);
const depois = escolhas.get('versao') === 'depois';
const comNome = escolhas.get('pessoa') !== 'sem-nome';
const nome = comNome ? 'Marina' : 'Pessoa 4';
const seta = '<svg class="mais__seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const volta = '<svg class="voltar__seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

const inicio = '<h1 class="topo__titulo"><a class="topo__inicio" href="#"><img class="logo" src="../../src/logo.svg" alt="" width="24" height="24">Drive Fotos</a></h1>';

const topoAntes = `
  <button type="button" class="botao botao--fantasma">Atualizar</button>
  <button type="button" class="botao botao--secundario mais__abrir" popovertarget="mais" aria-haspopup="menu" aria-expanded="false">Mais ${seta}</button>`;

const topoDepois = `
  <button type="button" class="botao botao--fantasma botao--encolhe" aria-label="Atualizar" title="Atualizar">${icone('refresh-cw')}<span class="botao__texto">Atualizar</span></button>
  <button type="button" class="botao botao--fantasma botao--encolhe" popovertarget="mais" aria-haspopup="menu" aria-expanded="false" aria-label="Mais" title="Mais">${icone('menu')}<span class="botao__texto">Mais</span></button>`;

const item = (desenho, texto, classe = '') => `<button type="button" class="botao botao--fantasma mais__item ${classe}">${depois ? icone(desenho) : ''}${texto}</button>`;

const menu = `
  <nav class="mais" id="mais" popover aria-label="Mais opções"><div class="mais__lista">
    ${item('users', 'Pessoas')}
    ${item('folder-up', 'Backup de uma pasta')}
    ${item('calendar-x', 'Fotos sem data')}
    ${item('sparkles', 'Novidades <span class="mais__detalhe">versão 1.23.0</span>')}
    ${item('keyboard', 'Atalhos de teclado <kbd class="tecla tecla--pequena">?</kbd>')}
    <div class="mais__divisor" role="separator"></div>
    ${item('log-out', 'Sair', 'mais__item--sair')}
  </div></nav>
  <nav class="mais mais--folha" id="outras" popover aria-label="Outras ações da pessoa"><div class="mais__lista">
    ${item('split', 'Separar rostos')}
    ${comNome ? '' : item('user-x', 'Não é uma pessoa')}
  </div></nav>`;

const pessoaAntes = `
  <a class="botao botao--secundario voltar" href="#">${volta}Pessoas</a>
  <div class="pessoa__topo">
    <span class="pessoa__capa"><span class="rosto">${icone('user')}</span></span>
    <div class="pessoa__texto"><h2 class="tela__titulo">${nome}</h2><p class="texto-suave">23 fotos, de 2019 a 2026</p></div>
    <div class="pessoa__acoes">
      ${comNome ? '' : '<button type="button" class="botao botao--fantasma">Não é uma pessoa</button>'}
      <button type="button" class="botao botao--secundario">Separar rostos</button>
      <button type="button" class="botao botao--secundario">Juntar com outra</button>
      <button type="button" class="botao botao--secundario">Trocar capa</button>
      <button type="button" class="botao ${comNome ? 'botao--secundario' : 'botao--primario'}">${comNome ? 'Editar nome' : 'Dar nome'}</button>
    </div>
  </div>`;

const lapis = `<button type="button" class="botao botao--fantasma botao--so-icone" aria-label="Editar nome" title="Editar nome">${icone('pencil')}</button>`;

const pessoaDepois = `
  <a class="botao botao--fantasma voltar" href="#">${icone('chevron-left')}Pessoas</a>
  <div class="pessoa__topo">
    <span class="pessoa__capa"><span class="rosto">${icone('user')}</span></span>
    <div class="pessoa__texto"><div class="pessoa__nome"><h2 class="tela__titulo">${nome}</h2>${comNome ? lapis : ''}</div><p class="texto-suave">23 fotos, de 2019 a 2026</p></div>
    <div class="pessoa__acoes">
      <button type="button" class="botao botao--secundario">${icone('user')}Trocar rosto</button>
      <button type="button" class="botao botao--secundario">${icone('juntar')}Juntar com outra</button>
      ${comNome ? '' : `<button type="button" class="botao botao--primario">${icone('pencil')}Dar nome</button>`}
    </div>
    <button type="button" class="botao botao--fantasma botao--so-icone pessoa__outras" popovertarget="outras" aria-haspopup="menu" aria-expanded="false" aria-label="Outras ações" title="Outras ações">${icone('ellipsis-vertical')}</button>
  </div>`;

const fotos = Array.from({ length: 23 }, (_, n) => `<li style="--n: ${(n % 7) + 1}">${icone('user')}</li>`).join('');

const estilo = document.createElement('link');
estilo.rel = 'stylesheet';
estilo.href = depois ? '../../src/style.css' : 'antes.css';
document.head.prepend(estilo);
document.body.insertAdjacentHTML('afterbegin', `
  <header class="topo">${inicio}<div class="topo__acoes">${depois ? topoDepois : topoAntes}</div></header>
  ${menu}
  <main class="pagina"><div class="pessoas__parte">${depois ? pessoaDepois : pessoaAntes}
    <div class="pessoa__anos"><section><h3 class="pessoa__ano">2026 <span class="texto-suave">23 fotos</span></h3><ul class="fotos">${fotos}</ul></section></div>
  </div></main>`);

const protegido = (acao) => (evento) => {
  try {
    acao(evento);
  } catch (erro) {
    console.error(erro);
  }
};

for (const painel of document.querySelectorAll('.mais')) {
  const abridor = document.querySelector(`[popovertarget="${painel.id}"]`);
  if (!abridor) continue;
  painel.addEventListener('beforetoggle', protegido(({ newState }) => {
    abridor.setAttribute('aria-expanded', String(newState === 'open'));
    if (newState !== 'open') return;
    const lugar = abridor.getBoundingClientRect();
    painel.style.setProperty(depois ? '--menu-topo' : 'top', `${lugar.bottom + 8}px`);
    painel.style.setProperty(depois ? '--menu-direita' : 'right', `${Math.max(16, document.documentElement.clientWidth - lugar.right)}px`);
  }));
  painel.addEventListener('click', protegido(({ target }) => {
    if (target.closest('.mais__item')) painel.hidePopover();
  }));
}

document.addEventListener('click', protegido((evento) => {
  if (evento.target.closest('a')) evento.preventDefault();
}));
