import { NOVIDADES, VERSAO_ATUAL } from './novidades.dados.js';

const $ = (id) => document.getElementById(id);

function el(tag, classe, texto) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto != null) no.textContent = texto;
  return no;
}

function quandoEmTexto(quando) {
  return new Date(quando).toLocaleString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

$('novidades-atual').textContent = `Versão atual: ${VERSAO_ATUAL}`;
$('novidades-lista').replaceChildren(
  ...NOVIDADES.map(({ versao, quando, titulo, mudancas }) => {
    const atual = versao === VERSAO_ATUAL;
    const item = el('li', atual ? 'novidades__item novidades__item--atual' : 'novidades__item');
    const topo = el('div', 'novidades__topo');
    topo.append(el('span', 'etiqueta novidades__versao', `v${versao}`));
    if (atual) topo.append(el('span', 'etiqueta novidades__atual', 'atual'));
    const data = el('time', 'texto-suave texto-pequeno', quandoEmTexto(quando));
    data.dateTime = quando;
    topo.append(data);
    const lista = el('ul', 'novidades__mudancas');
    lista.append(...mudancas.map((mudanca) => el('li', null, mudanca)));
    item.append(topo, el('h2', 'novidades__titulo', titulo), lista);
    return item;
  }),
);
