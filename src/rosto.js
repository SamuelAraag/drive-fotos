export const LADO = 640;
export const MENOR_ROSTO = 36;
export const LADO_DO_RECORTE = 112;
const CERTEZA_BOA = 0.72;
const FORCA_BOA = 5;
const FORCA_ALTA = 9;
const PASSOS = [8, 16, 32];
const SOBREPOSICAO_MAXIMA = 0.3;
const MOLDE = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041],
];

export function rostoFraco({ certeza, forca, marcado }) {
  if (marcado) return false;
  const medida = Number.isFinite(forca);
  if (medida && forca < FORCA_BOA) return true;
  return certeza < CERTEZA_BOA && !(medida && forca >= FORCA_ALTA);
}

export function entradaDoDetector(pixels) {
  const total = LADO * LADO;
  const dados = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) {
    dados[i] = pixels[i * 4 + 2];
    dados[i + total] = pixels[i * 4 + 1];
    dados[i + total * 2] = pixels[i * 4];
  }
  return dados;
}

export function entradaDaAssinatura(pixels) {
  const total = LADO_DO_RECORTE * LADO_DO_RECORTE;
  const dados = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) {
    dados[i] = pixels[i * 4];
    dados[i + total] = pixels[i * 4 + 1];
    dados[i + total * 2] = pixels[i * 4 + 2];
  }
  return dados;
}

function sobreposicao(a, b) {
  const largura = Math.max(0, Math.min(a.x + a.largura, b.x + b.largura) - Math.max(a.x, b.x));
  const altura = Math.max(0, Math.min(a.y + a.altura, b.y + b.altura) - Math.max(a.y, b.y));
  const comum = largura * altura;
  return comum / (a.largura * a.altura + b.largura * b.altura - comum);
}

export function lerDeteccoes(saidas, escala, certezaMinima) {
  const achados = [];
  for (const passo of PASSOS) {
    const colunas = LADO / passo;
    const classe = saidas[`cls_${passo}`].data;
    const objeto = saidas[`obj_${passo}`].data;
    const caixa = saidas[`bbox_${passo}`].data;
    const pontos = saidas[`kps_${passo}`].data;
    for (let i = 0; i < colunas * colunas; i++) {
      const certeza = Math.sqrt(Math.min(1, Math.max(0, classe[i])) * Math.min(1, Math.max(0, objeto[i])));
      if (certeza < certezaMinima) continue;
      const coluna = i % colunas;
      const linha = Math.floor(i / colunas);
      const largura = (Math.exp(caixa[i * 4 + 2]) * passo) / escala;
      const altura = (Math.exp(caixa[i * 4 + 3]) * passo) / escala;
      achados.push({
        x: ((coluna + caixa[i * 4]) * passo) / escala - largura / 2,
        y: ((linha + caixa[i * 4 + 1]) * passo) / escala - altura / 2,
        largura,
        altura,
        certeza,
        pontos: MOLDE.map((_, n) => [
          ((coluna + pontos[i * 10 + n * 2]) * passo) / escala,
          ((linha + pontos[i * 10 + n * 2 + 1]) * passo) / escala,
        ]),
      });
    }
  }
  achados.sort((a, b) => b.certeza - a.certeza);
  const ficam = [];
  for (const achado of achados) if (ficam.every((outro) => sobreposicao(achado, outro) < SOBREPOSICAO_MAXIMA)) ficam.push(achado);
  return ficam;
}

export function alinhamento(pontos) {
  const media = (lista, eixo) => lista.reduce((soma, ponto) => soma + ponto[eixo], 0) / lista.length;
  const origem = [media(pontos, 0), media(pontos, 1)];
  const destino = [media(MOLDE, 0), media(MOLDE, 1)];
  let a = 0;
  let b = 0;
  let norma = 0;
  pontos.forEach((ponto, i) => {
    const [x, y] = [ponto[0] - origem[0], ponto[1] - origem[1]];
    const [u, v] = [MOLDE[i][0] - destino[0], MOLDE[i][1] - destino[1]];
    a += x * u + y * v;
    b += x * v - y * u;
    norma += x * x + y * y;
  });
  a /= norma;
  b /= norma;
  return [a, b, -b, a, destino[0] - a * origem[0] + b * origem[1], destino[1] - b * origem[0] - a * origem[1]];
}

export function normalizar(vetor) {
  const tamanho = Math.hypot(...vetor) || 1;
  return Float32Array.from(vetor, (valor) => valor / tamanho);
}

export function semelhanca(a, b) {
  let soma = 0;
  for (let i = 0; i < a.length; i++) soma += a[i] * b[i];
  return soma;
}

export function juncoes(vetores, origens = []) {
  const n = vetores.length;
  const mesmaOrigem = (i, j) => i !== j && origens[i] !== undefined && origens[i] === origens[j];
  const proximidade = vetores.map((a, i) => Float32Array.from(vetores, (b, j) => (mesmaOrigem(i, j) ? -Infinity : semelhanca(a, b))));
  const tamanhos = new Array(n).fill(1);
  const ativos = new Set(vetores.keys());
  const passos = [];
  while (ativos.size > 1) {
    let melhor = -Infinity;
    let par = null;
    for (const i of ativos) {
      for (const j of ativos) {
        if (j <= i) continue;
        if (proximidade[i][j] > melhor) {
          melhor = proximidade[i][j];
          par = [i, j];
        }
      }
    }
    if (!par) break;
    const [i, j] = par;
    passos.push({ i, j, semelhanca: melhor });
    for (const k of ativos) {
      if (k === i || k === j) continue;
      const nova = (proximidade[i][k] * tamanhos[i] + proximidade[j][k] * tamanhos[j]) / (tamanhos[i] + tamanhos[j]);
      proximidade[i][k] = nova;
      proximidade[k][i] = nova;
    }
    tamanhos[i] += tamanhos[j];
    ativos.delete(j);
  }
  return passos;
}

export function agrupar(total, passos, minima) {
  const grupos = new Map(Array.from({ length: total }, (_, i) => [i, [i]]));
  for (const passo of passos) {
    if (passo.semelhanca < minima) break;
    grupos.get(passo.i).push(...grupos.get(passo.j));
    grupos.delete(passo.j);
  }
  return [...grupos.entries()]
    .map(([chave, membros]) => ({ chave, membros: membros.sort((a, b) => a - b) }))
    .sort((a, b) => b.membros.length - a.membros.length || a.chave - b.chave);
}
