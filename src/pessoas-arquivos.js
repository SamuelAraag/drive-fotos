import { sobreposicao, mesmoLugar, mesmoRosto } from './pessoas.js';

export const PASTA = 'pessoas/';
export const ARQUIVO_DAS_PESSOAS = `${PASTA}pessoas.json`;
export const ARQUIVO_DAS_APLICADAS = `${PASTA}respostas-aplicadas.json`;
export const ARQUIVO_DO_ANO = /^pessoas\/rostos\/(\d{4})\.json$/;
export const ASSINATURAS_DO_ANO = /^pessoas\/assinaturas\/(\d{4})\.json$/;
const ID_DO_ROSTO = /[0-9a-f]{12}-\d+/g;
const VERSAO = 1;
export const PASSE = 2;
const MODELO = 'yunet-2023mar+sface-2021dec';
const ESCALA = 127;
const POR_LER = '';

const arredondar = (valor) => Math.round(valor * 10000) / 10000;
const emTexto = (dados) => `${JSON.stringify(dados)}\n`;

export const idDoRosto = (sha, ordem) => `${sha.slice(0, 12)}-${ordem + 1}`;
export const fotoDoRosto = (id) => id.slice(0, 12);

export function vetorParaTexto(vetor) {
  let maior = 0;
  for (const valor of vetor) maior = Math.max(maior, Math.abs(valor));
  return btoa(String.fromCharCode(...Uint8Array.from(vetor, (valor) => Math.round((valor / (maior || 1)) * ESCALA))));
}

export function textoParaVetor(texto) {
  const bytes = Int8Array.from(atob(texto), (letra) => letra.charCodeAt(0));
  const tamanho = Math.hypot(...bytes) || 1;
  return Float32Array.from(bytes, (valor) => valor / tamanho);
}

export const trocarIds = (dados, novos) => JSON.parse(JSON.stringify(dados).replace(ID_DO_ROSTO, (id) => novos.get(id) ?? id));

export function maisParecido(rostos, caixa) {
  let melhor = null;
  for (const rosto of rostos) if (mesmoLugar(rosto.caixa, caixa) && (!melhor || sobreposicao(rosto.caixa, caixa) > sobreposicao(melhor.caixa, caixa))) melhor = rosto;
  return melhor;
}

export const mesmoNaFoto = (rostos, caixa) => maisParecido(rostos, caixa) ?? rostos.find((rosto) => mesmoRosto(rosto.caixa, caixa)) ?? null;

export const arredondarMedidas = ({ certeza, forca, vetor }) => ({ certeza: arredondar(certeza), forca: arredondar(forca), vetor: vetorParaTexto(vetor) });

export const passeDe = (leitura) => leitura.passe ?? 1;

export function montarLeitura(sha, { largura, altura, rostos }, jaTem = 0) {
  return {
    sha,
    passe: PASSE,
    tamanho: [largura, altura],
    rostos: rostos.map((rosto, ordem) => ({
      id: idDoRosto(sha, jaTem + ordem),
      caixa: rosto.caixa.map(arredondar),
      certeza: arredondar(rosto.certeza),
      forca: arredondar(rosto.forca),
      ...(rosto.graus ? { graus: rosto.graus } : {}),
      vetor: vetorParaTexto(rosto.vetor),
    })),
  };
}

export function montarAssinaturas({ leituras, estado, fotos }) {
  const anos = new Map();
  const doAno = (dia) => {
    const ano = dia.slice(0, 4);
    if (!anos.has(ano)) anos.set(ano, { fotos: [], marcados: [] });
    return anos.get(ano);
  };
  const diaDa = new Map();
  for (const { sha, dia } of fotos) {
    diaDa.set(sha, dia);
    const leitura = leituras.get(sha);
    if (!leitura || leitura.falhou || !leitura.rostos.some(({ vetor }) => vetor)) continue;
    doAno(dia).fotos.push([sha, leitura.rostos.map(({ vetor }) => vetor ?? (leitura.faltaVetor ? POR_LER : null))]);
  }
  for (const [id, { foto, vetor }] of Object.entries(estado.marcados ?? {})) if (vetor && diaDa.has(foto)) doAno(diaDa.get(foto)).marcados.push([id, vetor]);
  const emOrdem = (pares) => Object.fromEntries(pares.sort(([a], [b]) => (a < b ? -1 : 1)));
  return [...anos].sort().map(([ano, doArquivo]) => ({
    caminho: `${PASTA}assinaturas/${ano}.json`,
    texto: emTexto({ versao: VERSAO, modelo: MODELO, fotos: emOrdem(doArquivo.fotos), marcados: emOrdem(doArquivo.marcados) }),
  }));
}

function numerosDo({ caixa, certeza, forca, graus }) {
  if (!Number.isFinite(forca)) return [...caixa, certeza];
  return graus ? [...caixa, certeza, forca, graus] : [...caixa, certeza, forca];
}

export function montarLeituras({ leituras, fotos }) {
  const anos = new Map();
  for (const { sha, dia } of fotos) {
    const leitura = leituras.get(sha);
    if (!leitura || leitura.falhou) continue;
    const ano = dia.slice(0, 4);
    if (!anos.has(ano)) anos.set(ano, []);
    anos.get(ano).push(leitura);
  }
  const arquivos = [];
  for (const [ano, lista] of [...anos].sort()) {
    lista.sort((a, b) => (a.sha < b.sha ? -1 : 1));
    arquivos.push({
      caminho: `${PASTA}rostos/${ano}.json`,
      texto: emTexto({
        versao: VERSAO,
        modelo: MODELO,
        fotos: Object.fromEntries(lista.map(({ sha, passe, tamanho, rostos }) => [sha, { passe, tamanho, rostos: rostos.map(numerosDo) }])),
      }),
    });
  }
  return arquivos;
}

export const montarAnalise = (dados) => [...montarLeituras(dados), ...montarAssinaturas(dados)];

export function montarAplicadas(aplicadas) {
  const emOrdem = Object.entries(aplicadas).sort(([a], [b]) => (a < b ? -1 : 1));
  return { caminho: ARQUIVO_DAS_APLICADAS, texto: emTexto({ versao: VERSAO, respostas: Object.fromEntries(emOrdem) }) };
}

export function juntarAplicadas(minhas, doRepositorio) {
  const juntas = { ...minhas };
  for (const [chave, em] of Object.entries(doRepositorio)) if (!(juntas[chave] >= em)) juntas[chave] = em;
  return juntas;
}

export function montarArquivos({ leituras, estado, fotos }) {
  const pessoas = [...estado.pessoas].sort((a, b) => (a.id < b.id ? -1 : 1));
  const arquivo = {
    caminho: ARQUIVO_DAS_PESSOAS,
    texto: emTexto({
      versao: VERSAO,
      ultimo_numero: estado.ultimo_numero,
      pessoas: pessoas.map(({ rostos, ...pessoa }) => {
        const com = (situacao) => Object.keys(rostos).filter((id) => rostos[id] === situacao).sort();
        return { ...pessoa, confirmados: com('confirmado'), sugeridos: com('sugerido') };
      }),
      ocultos: [...estado.ocultos].sort(),
      marcados: Object.fromEntries(Object.entries(estado.marcados ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, marca]) => [id, { ...marca, vetor: null }])),
      sem_resposta: [...(estado.sem_resposta ?? [])].sort(),
    }),
  };
  return [...montarLeituras({ leituras, fotos }), arquivo, ...montarAssinaturas({ leituras, estado, fotos })];
}

function lerPessoas(dados) {
  return {
    versao: VERSAO,
    ultimo_numero: dados.ultimo_numero ?? 0,
    pessoas: dados.pessoas.map(({ confirmados, sugeridos, ...pessoa }) => ({
      ...pessoa,
      rostos: Object.fromEntries([...confirmados.map((id) => [id, 'confirmado']), ...sugeridos.map((id) => [id, 'sugerido'])]),
    })),
    ocultos: dados.ocultos ?? [],
    marcados: dados.marcados ?? {},
    sem_resposta: dados.sem_resposta ?? [],
  };
}

const mesmosNumeros = (a, b) => a.length === b.length && a.every((valor, i) => valor === b[i]);

function conciliar(sha, foto, local) {
  const meus = local && !local.falhou ? local.rostos : [];
  const livres = new Set(meus);
  const novosIds = new Map();
  let semVetor = false;
  let mudou = !mesmosNumeros(local?.tamanho ?? [], foto.tamanho);
  const rostos = foto.rostos.map(([x, y, largura, altura, certeza, forcaLida, grausLidos], ordem) => {
    const id = idDoRosto(sha, ordem);
    const caixa = [x, y, largura, altura];
    const meu = maisParecido(livres, caixa);
    livres.delete(meu);
    if (!meu) semVetor = true;
    else if (meu.id !== id) novosIds.set(meu.id, id);
    const forca = forcaLida ?? meu?.forca;
    const graus = grausLidos ?? meu?.graus;
    if (meu && (meu.certeza !== certeza || meu.forca !== forca || meu.graus !== graus || !mesmosNumeros(meu.caixa, caixa))) mudou = true;
    return { id, caixa, certeza, forca, ...(graus ? { graus } : {}), vetor: meu?.vetor ?? null };
  });
  for (const rosto of livres) {
    const id = idDoRosto(sha, rostos.length);
    if (rosto.id !== id) novosIds.set(rosto.id, id);
    rostos.push({ ...rosto, id });
  }
  const passe = Math.max(passeDe(foto), local && !local.falhou ? passeDe(local) : 1);
  const igual = local && !local.falhou && !semVetor && !mudou && novosIds.size === 0 && passe === passeDe(local);
  return { igual, novosIds, leitura: { sha, passe, tamanho: foto.tamanho, rostos, faltaVetor: semVetor || Boolean(local?.faltaVetor) } };
}

function assinar(leitura, assinaturas) {
  let mudou = false;
  let falta = false;
  const rostos = leitura.rostos.map((rosto, ordem) => {
    const vetor = assinaturas[ordem] || rosto.vetor;
    if (!vetor && assinaturas[ordem] !== null) falta = true;
    if (vetor === rosto.vetor) return rosto;
    mudou = true;
    return { ...rosto, vetor };
  });
  const faltaVetor = Boolean(leitura.faltaVetor) && falta;
  return mudou || faltaVetor !== Boolean(leitura.faltaVetor) ? { ...leitura, rostos, faltaVetor } : leitura;
}

async function lerAssinaturas(arvore, lerDados, { conhecidas, leituras, anosLidos, assinaturasLidas }) {
  const marcaDosRostos = new Map(arvore.map(({ caminho, sha }) => [ARQUIVO_DO_ANO.exec(caminho)?.[1], sha]));
  const lidas = {};
  const marcados = {};
  const mudaram = [];
  for (const { caminho, sha: marca } of arvore) {
    const [, ano] = ASSINATURAS_DO_ANO.exec(caminho) ?? [];
    if (!ano) continue;
    lidas[ano] = marca;
    if (assinaturasLidas[ano] !== marca || anosLidos[ano] !== marcaDosRostos.get(ano)) mudaram.push(marca);
  }
  for (const dados of await Promise.all(mudaram.map(lerDados))) {
    if (dados.modelo !== MODELO) continue;
    Object.assign(marcados, dados.marcados);
    for (const [sha, assinaturas] of Object.entries(dados.fotos)) {
      const leitura = leituras.get(sha) ?? conhecidas.get(sha);
      if (!leitura || leitura.falhou) continue;
      const assinada = assinar(leitura, assinaturas);
      if (assinada !== leitura) leituras.set(sha, assinada);
    }
  }
  return { lidas, marcados };
}

const ANOS_AO_MESMO_TEMPO = 4;

function anosPorLer(arvore, { anosLidos, assinaturasLidas }) {
  const anos = new Map();
  const marcaDosRostos = new Map();
  for (const { caminho, sha } of arvore) {
    const [, ano] = ARQUIVO_DO_ANO.exec(caminho) ?? [];
    if (!ano) continue;
    marcaDosRostos.set(ano, sha);
    if (anosLidos[ano] !== sha) anos.set(ano, { rostos: sha });
  }
  for (const { caminho, sha } of arvore) {
    const [, ano] = ASSINATURAS_DO_ANO.exec(caminho) ?? [];
    if (ano && (assinaturasLidas[ano] !== sha || anosLidos[ano] !== marcaDosRostos.get(ano))) anos.set(ano, { ...anos.get(ano), assinaturas: sha });
  }
  return [...anos].sort(([a], [b]) => a - b);
}

async function baixarAnos(anos, lerDados, nomeadas, aoAndar) {
  let proximo = 0;
  let lidos = 0;
  let rostos = 0;
  let falhou = false;
  const avisar = () => aoAndar({ lidos, total: anos.length, ano: anos[Math.min(lidos, anos.length - 1)]?.[0], rostos, nomeadas });
  const baixar = async () => {
    while (proximo < anos.length && !falhou) {
      const [, marcas] = anos[proximo++];
      try {
        const [dados] = await Promise.all([marcas.rostos && lerDados(marcas.rostos), marcas.assinaturas && lerDados(marcas.assinaturas)]);
        for (const foto of Object.values(dados?.fotos ?? {})) rostos += foto.rostos?.length ?? 0;
      } catch (erro) {
        falhou = true;
        throw erro;
      }
      if (falhou) return;
      lidos++;
      avisar();
    }
  };
  avisar();
  await Promise.all(Array.from({ length: ANOS_AO_MESMO_TEMPO }, baixar));
}

export async function lerArquivos(arvore, lerTexto, { conhecidas, anosLidos, assinaturasLidas, pessoasLidas, aplicadasLidas, baixados = new Map(), aoAndar = () => {} }) {
  const lerDados = (sha) => {
    if (!baixados.has(sha)) {
      const leitura = lerTexto(sha).then((texto) => JSON.parse(texto));
      baixados.set(sha, leitura);
      leitura.catch(() => baixados.delete(sha));
    }
    return baixados.get(sha);
  };
  const arquivoDasPessoas = arvore.find((arquivo) => arquivo.caminho === ARQUIVO_DAS_PESSOAS) ?? null;
  const mudaram = (arquivoDasPessoas?.sha ?? null) !== pessoasLidas;
  const dadosDasPessoas = mudaram && arquivoDasPessoas ? await lerDados(arquivoDasPessoas.sha) : null;
  await baixarAnos(anosPorLer(arvore, { anosLidos, assinaturasLidas }), lerDados, dadosDasPessoas?.pessoas.filter(({ nome }) => nome).length ?? 0, aoAndar);
  const marcaDasAplicadas = arvore.find((arquivo) => arquivo.caminho === ARQUIVO_DAS_APLICADAS)?.sha ?? null;
  const aplicadas = marcaDasAplicadas && marcaDasAplicadas !== aplicadasLidas ? ((await lerDados(marcaDasAplicadas)).respostas ?? {}) : null;
  const leituras = [];
  const novosIds = new Map();
  const anos = {};
  for (const { caminho, sha: marca } of arvore) {
    const [, ano] = ARQUIVO_DO_ANO.exec(caminho) ?? [];
    if (!ano) continue;
    if (anosLidos[ano] !== marca) {
      const dados = await lerDados(marca);
      if (dados.modelo !== MODELO) continue;
      for (const [sha, foto] of Object.entries(dados.fotos)) {
        const conciliada = conciliar(sha, foto, conhecidas.get(sha));
        if (conciliada.igual) continue;
        leituras.push(conciliada.leitura);
        for (const [antigo, novo] of conciliada.novosIds) novosIds.set(antigo, novo);
      }
    }
    anos[ano] = marca;
  }
  const porSha = new Map(leituras.map((leitura) => [leitura.sha, leitura]));
  const assinaturas = await lerAssinaturas(arvore, lerDados, { conhecidas, leituras: porSha, anosLidos, assinaturasLidas });
  const estado = dadosDasPessoas ? lerPessoas(dadosDasPessoas) : null;
  return { leituras: [...porSha.values()], novosIds, anos, assinaturas, estado, pessoas: arquivoDasPessoas?.sha ?? null, aplicadas, marcaDasAplicadas };
}
