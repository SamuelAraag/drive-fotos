import { icone } from './icones.js';

const LARGURA = { computador: 1180, celular: 390 };
const ALTURA = { computador: 660, celular: 720 };
const pares = document.getElementById('pares');
const quadros = [...document.querySelectorAll('iframe')];
const endereco = new URL(location.href);

const TIPOS = [
  ['Principal', 'Azul cheio. No máximo um por tela, à direita. Em diálogo e folha, à esquerda.', 'botao--primario', 'pencil', 'Dar nome'],
  ['Apoio', 'Azul suave, com ícone quando ajuda a reconhecer a ação.', 'botao--secundario', 'juntar', 'Juntar com outra'],
  ['Navegação', 'Sem fundo. Voltar, atualizar, cancelar e abrir menus.', 'botao--fantasma', 'chevron-left', 'Pessoas'],
  ['Só ícone', 'Para o lápis ao lado do nome e os três pontos, que ficam na ponta direita. No celular, também Atualizar e Mais. Tem nome para leitor de tela e dica ao passar o mouse.', 'botao--fantasma botao--so-icone', 'ellipsis-vertical', ''],
  ['Perigo', 'Vermelho só para apagar e sair.', 'botao--perigo', 'trash-2', 'Apagar'],
];

document.getElementById('tipos').innerHTML = TIPOS.map(([nome, uso, classe, desenho, texto]) => `<li><div><strong>${nome}</strong><p class="texto-suave">${uso}</p></div><button type="button" class="botao ${classe}"${texto ? '' : ' aria-label="Outras ações" title="Outras ações"'}>${icone(desenho)}${texto}</button></li>`).join('');

const escolhido = (nome) => document.querySelector(`input[name="${nome}"]:checked`).value;

function medir() {
  const tela = escolhido('tela');
  for (const quadro of quadros) {
    const coluna = quadro.parentElement.clientWidth;
    const largura = tela === 'celular' ? Math.min(coluna, LARGURA.celular) : Math.max(coluna, LARGURA.computador);
    const escala = Math.min(1, coluna / largura);
    quadro.style.width = `${largura}px`;
    quadro.style.height = `${ALTURA[tela]}px`;
    quadro.style.transform = `scale(${escala})`;
    quadro.parentElement.style.height = `${ALTURA[tela] * escala + 2}px`;
  }
}

function mostrar() {
  const tela = escolhido('tela');
  pares.classList.toggle('pares--celular', tela === 'celular');
  pares.style.animation = 'none';
  pares.getBoundingClientRect();
  pares.style.animation = '';
  for (const quadro of quadros) {
    const novo = `tela.html?versao=${quadro.dataset.versao}&pessoa=${escolhido('pessoa')}`;
    if (quadro.getAttribute('src') !== novo) quadro.src = novo;
  }
  medir();
  endereco.searchParams.set('tela', tela);
  endereco.searchParams.set('pessoa', escolhido('pessoa'));
  history.replaceState(null, '', endereco);
}

const protegido = (acao) => () => {
  try {
    acao();
  } catch (erro) {
    console.error(erro);
  }
};

for (const nome of ['tela', 'pessoa']) {
  const guardado = [...document.querySelectorAll(`input[name="${nome}"]`)].find(({ value }) => value === endereco.searchParams.get(nome));
  if (guardado) guardado.checked = true;
}
document.querySelector('.controles').addEventListener('change', protegido(mostrar));
new ResizeObserver(protegido(medir)).observe(pares);
mostrar();
