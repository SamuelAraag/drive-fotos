import { LADO, LADO_DO_RECORTE, MENOR_ROSTO, alinhamento, entradaDaAssinatura, entradaDoDetector, lerDeteccoes, normalizar, rostoFraco } from './rosto.js';
import { unirRostos } from './pessoas.js';

const CERTEZA_MINIMA = 0.7;
const CERTEZA_SEM_DUVIDA = 0.75;
const FORCA_SEM_DUVIDA = 7;
const GIROS = [90, 180, 270];
const CERTEZA_DE_PISTA = 0.5;
const LADO_MENOR_DA_FOTO = 400;
const LADO_MENOR_DO_DETALHE = 1200;
const MENOR_ROSTO_NO_DETALHE = 30;
const MENOR_ROSTO_DA_POSICAO = 24;
const DOBRA = 160;
const LADO_DA_AMOSTRA = 192;
const FOLGA = 0.18;
const FOLGA_DA_MARCA = 0.6;
const CERTEZA_NA_MARCA = 0.5;
const NOME_DO_CACHE = 'drive-fotos-leitor-de-rostos-v1';
const MOTOR = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist';
const MODELOS = 'https://huggingface.co/opencv';

const PECAS = {
  motor: {
    endereco: `${MOTOR}/ort.wasm.min.mjs`,
    tipo: 'text/javascript',
    tamanho: 53725,
    resumo: 'c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234',
  },
  ponte: {
    endereco: `${MOTOR}/ort-wasm-simd-threaded.mjs`,
    tipo: 'text/javascript',
    tamanho: 24738,
    resumo: '30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3',
  },
  nucleo: {
    endereco: `${MOTOR}/ort-wasm-simd-threaded.wasm`,
    tipo: 'application/wasm',
    tamanho: 14848852,
    resumo: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d',
  },
  detector: {
    endereco: `${MODELOS}/face_detection_yunet/resolve/3cc26e7f1014a5ee5d74a42acee58bafc9d0a310/face_detection_yunet_2023mar.onnx`,
    tipo: 'application/octet-stream',
    tamanho: 232589,
    resumo: '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4',
  },
  assinador: {
    endereco: `${MODELOS}/face_recognition_sface/resolve/3d7082438a6e4551e840c9b2bb60b71e8da4b524/face_recognition_sface_2021dec.onnx`,
    tipo: 'application/octet-stream',
    tamanho: 38696353,
    resumo: '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79',
  },
};

const PESO_TOTAL = Object.values(PECAS).reduce((soma, peca) => soma + peca.tamanho, 0);

let tela = null;
let contexto = null;
let contextoDoRosto = null;
let leitor = null;

async function resumoDe(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function buscar(peca, aoBaixar) {
  const resposta = await fetch(peca.endereco, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!resposta.ok) throw new Error(`leitor: ${resposta.status}`);
  const partes = [];
  const fluxo = resposta.body.getReader();
  for (;;) {
    const { done, value } = await fluxo.read();
    if (done) break;
    partes.push(value);
    aoBaixar(value.length);
  }
  return new Blob(partes).arrayBuffer();
}

async function obterPeca(peca, aoBaixar) {
  const gaveta = await caches.open(NOME_DO_CACHE).catch(() => null);
  const guardada = await gaveta?.match(peca.endereco).catch(() => null);
  if (guardada) {
    const bytes = await guardada.arrayBuffer();
    if ((await resumoDe(bytes)) === peca.resumo) {
      aoBaixar(peca.tamanho);
      return bytes;
    }
    await gaveta.delete(peca.endereco);
  }
  const bytes = await buscar(peca, aoBaixar);
  if ((await resumoDe(bytes)) !== peca.resumo) throw new Error('leitor: arquivo diferente do esperado');
  await gaveta?.put(peca.endereco, new Response(bytes)).catch(() => {});
  return bytes;
}

async function montarLeitor(avisar) {
  let baixado = 0;
  const aoBaixar = (quanto) => {
    baixado += quanto;
    avisar(Math.min(1, baixado / PESO_TOTAL));
  };
  const nomes = Object.keys(PECAS);
  const bytes = await Promise.all(nomes.map((nome) => obterPeca(PECAS[nome], aoBaixar)));
  const de = Object.fromEntries(nomes.map((nome, i) => [nome, bytes[i]]));
  const endereco = (nome) => URL.createObjectURL(new Blob([de[nome]], { type: PECAS[nome].tipo }));
  const ort = await import(endereco('motor'));
  ort.env.logLevel = 'error';
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: endereco('ponte'), wasm: endereco('nucleo') };
  const opcoes = { executionProviders: ['wasm'], logSeverityLevel: 3 };
  const detector = await ort.InferenceSession.create(new Uint8Array(de.detector), opcoes);
  const assinador = await ort.InferenceSession.create(new Uint8Array(de.assinador), opcoes);
  tela = new OffscreenCanvas(LADO, LADO);
  contexto = tela.getContext('2d', { willReadFrequently: true });
  contextoDoRosto = new OffscreenCanvas(LADO_DO_RECORTE, LADO_DO_RECORTE).getContext('2d', { willReadFrequently: true });
  return { ort, detector, assinador };
}

function preparar(avisar = () => {}) {
  leitor ??= montarLeitor(avisar).catch((erro) => {
    leitor = null;
    throw erro;
  });
  return leitor;
}

async function recortar(imagem, { x, y, largura, altura }, tamanho = LADO_DA_AMOSTRA) {
  const lado = Math.min(Math.max(largura, altura) * (1 + FOLGA * 2), imagem.width, imagem.height);
  const saida = tamanho === LADO_DA_AMOSTRA ? tamanho : Math.round(Math.max(LADO_DA_AMOSTRA, Math.min(tamanho, lado)));
  const caber = (inicio, total) => Math.max(0, Math.min(inicio, total - lado));
  const recorte = new OffscreenCanvas(saida, saida);
  const pincel = recorte.getContext('2d');
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(imagem, caber(x + largura / 2 - lado / 2, imagem.width), caber(y + altura / 2 - lado / 2, imagem.height), lado, lado, 0, 0, saida, saida);
  return recorte.convertToBlob({ type: 'image/jpeg', quality: 0.86 });
}

async function abrirImagem(arquivo, ladoMenor = LADO_MENOR_DA_FOTO) {
  const imagem = await createImageBitmap(arquivo);
  const escala = ladoMenor / Math.min(imagem.width, imagem.height);
  if (escala >= 1) return imagem;
  const menor = await createImageBitmap(imagem, {
    resizeWidth: Math.round(imagem.width * escala),
    resizeHeight: Math.round(imagem.height * escala),
    resizeQuality: 'high',
  });
  imagem.close();
  return menor;
}

function girar(imagem, graus) {
  if (graus === 0) return imagem;
  const deLado = graus !== 180;
  const canvas = new OffscreenCanvas(deLado ? imagem.height : imagem.width, deLado ? imagem.width : imagem.height);
  const pincel = canvas.getContext('2d');
  pincel.imageSmoothingQuality = 'high';
  pincel.translate(canvas.width / 2, canvas.height / 2);
  pincel.rotate(graus * Math.PI / 180);
  pincel.drawImage(imagem, -imagem.width / 2, -imagem.height / 2);
  return canvas;
}

function caixaOriginal([x, y, largura, altura], graus) {
  if (graus === 90) return [y, 1 - x - largura, altura, largura];
  if (graus === 180) return [1 - x - largura, 1 - y - altura, largura, altura];
  if (graus === 270) return [1 - y - altura, x, altura, largura];
  return [x, y, largura, altura];
}

async function assinar(imagem, rosto, { ort, assinador }) {
  contextoDoRosto.setTransform(1, 0, 0, 1, 0, 0);
  contextoDoRosto.fillRect(0, 0, LADO_DO_RECORTE, LADO_DO_RECORTE);
  contextoDoRosto.setTransform(...alinhamento(rosto.pontos));
  contextoDoRosto.imageSmoothingQuality = 'high';
  contextoDoRosto.drawImage(imagem, 0, 0);
  const recorte = contextoDoRosto.getImageData(0, 0, LADO_DO_RECORTE, LADO_DO_RECORTE).data;
  const saida = await assinador.run({
    [assinador.inputNames[0]]: new ort.Tensor('float32', entradaDaAssinatura(recorte), [1, 3, LADO_DO_RECORTE, LADO_DO_RECORTE]),
  });
  const bruto = saida[assinador.outputNames[0]].data;
  return { vetor: normalizar(bruto), forca: Math.hypot(...bruto) };
}

async function completar(imagem, rosto, pecas, graus = 0) {
  return {
    caixa: caixaOriginal([rosto.x / imagem.width, rosto.y / imagem.height, rosto.largura / imagem.width, rosto.altura / imagem.height], graus),
    certeza: rosto.certeza,
    graus,
    ...(await assinar(imagem, rosto, pecas)),
    amostra: await recortar(imagem, rosto),
  };
}

const temDuvida = (rosto) => rostoFraco(rosto) || (rosto.certeza < CERTEZA_SEM_DUVIDA && rosto.forca < FORCA_SEM_DUVIDA);

async function lerOrientacao(imagem, graus, pecas) {
  const orientada = girar(imagem, graus);
  const escala = LADO / Math.max(orientada.width, orientada.height);
  contexto.imageSmoothingQuality = 'high';
  contexto.fillRect(0, 0, LADO, LADO);
  contexto.drawImage(orientada, 0, 0, orientada.width * escala, orientada.height * escala);
  const pixels = contexto.getImageData(0, 0, LADO, LADO).data;
  const saidas = await pecas.detector.run({ [pecas.detector.inputNames[0]]: new pecas.ort.Tensor('float32', entradaDoDetector(pixels), [1, 3, LADO, LADO]) });
  const rostos = [];
  let pequenos = 0;
  let duvidas = 0;
  for (const rosto of lerDeteccoes(saidas, escala, CERTEZA_DE_PISTA)) {
    if (Math.min(rosto.largura, rosto.altura) < MENOR_ROSTO) pequenos++;
    else if (rosto.certeza < CERTEZA_MINIMA) duvidas++;
    else {
      const completo = await completar(orientada, rosto, pecas, graus);
      if (temDuvida(completo)) duvidas++;
      rostos.push(completo);
    }
  }
  return { rostos, pequenos, duvidas };
}

async function medirPosicao(imagem, graus, pecas) {
  const orientada = girar(imagem, graus);
  const escala = LADO / Math.max(orientada.width, orientada.height);
  contexto.imageSmoothingQuality = 'high';
  contexto.fillRect(0, 0, LADO, LADO);
  contexto.drawImage(orientada, 0, 0, orientada.width * escala, orientada.height * escala);
  const pixels = contexto.getImageData(0, 0, LADO, LADO).data;
  const saidas = await pecas.detector.run({ [pecas.detector.inputNames[0]]: new pecas.ort.Tensor('float32', entradaDoDetector(pixels), [1, 3, LADO, LADO]) });
  const rostos = [];
  for (const rosto of lerDeteccoes(saidas, escala, CERTEZA_DE_PISTA)) {
    const lado = Math.min(rosto.largura, rosto.altura);
    if (lado < MENOR_ROSTO_DA_POSICAO) continue;
    const { forca } = await assinar(orientada, rosto, pecas);
    rostos.push({ certeza: rosto.certeza, forca, lado });
  }
  return rostos;
}

async function verPosicoes(arquivo) {
  const pecas = await preparar();
  const imagem = await abrirImagem(arquivo);
  try {
    const posicoes = [];
    for (const graus of [0, ...GIROS]) posicoes.push({ graus, rostos: await medirPosicao(imagem, graus, pecas) });
    return posicoes;
  } finally {
    imagem.close();
  }
}

async function girarEUnir(imagem, rostos, pecas) {
  let unidos = rostos;
  let pequenos = 0;
  for (const graus of GIROS) {
    const girada = await lerOrientacao(imagem, graus, pecas);
    unidos = unirRostos(unidos, girada.rostos);
    pequenos += girada.pequenos;
  }
  return { rostos: unidos, pequenos };
}

async function ler(arquivo, comGiros) {
  const pecas = await preparar();
  const imagem = await abrirImagem(arquivo);
  try {
    const emPe = await lerOrientacao(imagem, 0, pecas);
    const medida = { largura: imagem.width, altura: imagem.height };
    if (!comGiros) return { ...medida, ...emPe };
    const girada = await girarEUnir(imagem, emPe.rostos, pecas);
    return { ...medida, ...emPe, rostos: girada.rostos, pequenos: emPe.pequenos + girada.pequenos };
  } finally {
    imagem.close();
  }
}

function inicios(total) {
  const ultimo = Math.max(0, total - LADO);
  const lista = [];
  for (let inicio = 0; inicio < ultimo; inicio += LADO - DOBRA) lista.push(inicio);
  return [...lista, ultimo];
}

async function lerDetalhe(arquivo) {
  const pecas = await preparar();
  const imagem = await abrirImagem(arquivo, LADO_MENOR_DO_DETALHE);
  try {
    const achados = [];
    for (const y of inicios(imagem.height)) {
      for (const x of inicios(imagem.width)) {
        contexto.fillRect(0, 0, LADO, LADO);
        contexto.drawImage(imagem, -x, -y);
        const pixels = contexto.getImageData(0, 0, LADO, LADO).data;
        const saidas = await pecas.detector.run({ [pecas.detector.inputNames[0]]: new pecas.ort.Tensor('float32', entradaDoDetector(pixels), [1, 3, LADO, LADO]) });
        for (const rosto of lerDeteccoes(saidas, 1, CERTEZA_MINIMA)) {
          if (Math.min(rosto.largura, rosto.altura) < MENOR_ROSTO_NO_DETALHE || Math.max(rosto.largura, rosto.altura) > DOBRA) continue;
          achados.push({ ...rosto, x: rosto.x + x, y: rosto.y + y, pontos: rosto.pontos.map(([px, py]) => [px + x, py + y]) });
        }
      }
    }
    achados.sort((a, b) => b.certeza - a.certeza);
    const rostos = [];
    const ficam = [];
    const perto = (a, b) => Math.hypot(a.x + a.largura / 2 - b.x - b.largura / 2, a.y + a.altura / 2 - b.y - b.altura / 2) < Math.min(a.largura, b.largura) / 2;
    for (const achado of achados) {
      if (ficam.some((outro) => perto(outro, achado))) continue;
      ficam.push(achado);
      rostos.push(await completar(imagem, achado, pecas));
    }
    return (await girarEUnir(imagem, rostos, pecas)).rostos;
  } finally {
    imagem.close();
  }
}

async function jaBaixado() {
  const gaveta = await caches.open(NOME_DO_CACHE).catch(() => null);
  if (!gaveta) return false;
  const achadas = await Promise.all(Object.values(PECAS).map((peca) => gaveta.match(peca.endereco)));
  return achadas.every(Boolean);
}

async function descrever(arquivo, [x, y, largura, altura]) {
  if (!leitor && !(await jaBaixado())) return null;
  const { ort, detector, assinador } = await preparar();
  const imagem = await createImageBitmap(arquivo);
  try {
    const lado = Math.max(largura * imagem.width, altura * imagem.height);
    const janela = lado * (1 + FOLGA_DA_MARCA * 2);
    const inicioX = (x + largura / 2) * imagem.width - janela / 2;
    const inicioY = (y + altura / 2) * imagem.height - janela / 2;
    const escala = LADO / janela;
    contexto.imageSmoothingQuality = 'high';
    contexto.fillRect(0, 0, LADO, LADO);
    contexto.drawImage(imagem, -inicioX * escala, -inicioY * escala, imagem.width * escala, imagem.height * escala);
    const pixels = contexto.getImageData(0, 0, LADO, LADO).data;
    const saidas = await detector.run({ [detector.inputNames[0]]: new ort.Tensor('float32', entradaDoDetector(pixels), [1, 3, LADO, LADO]) });
    const doCentro = (rosto) => Math.hypot(rosto.x + rosto.largura / 2 - LADO / 2, rosto.y + rosto.altura / 2 - LADO / 2);
    const [rosto] = lerDeteccoes(saidas, 1, CERTEZA_NA_MARCA).sort((a, b) => doCentro(a) - doCentro(b));
    if (!rosto || doCentro(rosto) > (lado * escala) / 2) return null;
    return (await assinar(tela, rosto, { ort, assinador })).vetor;
  } finally {
    imagem.close();
  }
}

async function recortarDe(arquivo, [x, y, largura, altura], tamanho) {
  const imagem = await createImageBitmap(arquivo);
  try {
    return await recortar(imagem, { x: x * imagem.width, y: y * imagem.height, largura: largura * imagem.width, altura: altura * imagem.height }, tamanho);
  } finally {
    imagem.close();
  }
}

self.addEventListener('message', async ({ data }) => {
  try {
    let resultado = null;
    if (data.tipo === 'preparar') await preparar((fracao) => self.postMessage({ n: data.n, fracao }));
    else if (data.tipo === 'ler') resultado = await ler(data.arquivo, data.comGiros);
    else if (data.tipo === 'detalhar') resultado = await lerDetalhe(data.arquivo);
    else if (data.tipo === 'baixado') resultado = Boolean(leitor) || (await jaBaixado());
    else if (data.tipo === 'posicoes') resultado = await verPosicoes(data.arquivo);
    else if (data.tipo === 'descrever') resultado = await descrever(data.arquivo, data.caixa);
    else resultado = await recortarDe(data.arquivo, data.caixa, data.tamanho);
    self.postMessage({ n: data.n, pronto: true, resultado });
  } catch (erro) {
    self.postMessage({ n: data.n, erro: String(erro?.message ?? erro) });
  }
});
