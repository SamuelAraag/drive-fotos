export function abrirImagem(endereco) {
  return new Promise((resolver, rejeitar) => {
    const imagem = new Image();
    imagem.addEventListener('load', () => resolver(imagem), { once: true });
    imagem.addEventListener('error', () => rejeitar(new Error('A imagem não abriu.')), { once: true });
    imagem.src = endereco;
  });
}

export function marcarEspera(imagem) {
  delete imagem.dataset.falhou;
  imagem.dataset.chegando = '';
}

export function marcarFalha(imagem) {
  delete imagem.dataset.chegando;
  imagem.dataset.falhou = '';
}

export async function mostrarQuandoAbrir(imagem, endereco) {
  const aberta = await abrirImagem(endereco);
  imagem.src = aberta.src;
  delete imagem.dataset.chegando;
}
