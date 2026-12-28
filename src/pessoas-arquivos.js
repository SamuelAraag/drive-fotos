import { perfilDe } from './pessoas.js';

export const PASTA = 'pessoas/';
const ARQUIVO_DAS_PESSOAS = `${PASTA}pessoas.json`;
const ARQUIVO_DO_RESUMO = `${PASTA}resumo.json`;
const ARQUIVO_DO_ANO = /^pessoas\/(rostos|vetores)\/(\d{4})\.json$/;
const VERSAO = 1;
export const PASSE = 2;
const MODELO = 'yunet-2023mar+sface-2021dec';
const ESCALA = 127;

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
      vetor: vetorParaTexto(rosto.vetor),
    })),
  };
}

export function montarArquivos({ leituras, estado, porId, fotos }) {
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
        fotos: Object.fromEntries(lista.map(({ sha, passe, tamanho, rostos }) => [sha, { passe, tamanho, rostos: rostos.map(({ caixa, certeza }) => [...caixa, certeza]) }])),
      }),
    });
    const vetores = Object.fromEntries(lista.flatMap(({ rostos }) => rostos.map(({ id, vetor }) => [id, vetor])));
    arquivos.push({ caminho: `${PASTA}vetores/${ano}.json`, texto: emTexto({ versao: VERSAO, modelo: MODELO, rostos: vetores }) });
  }
  const pessoas = [...estado.pessoas].sort((a, b) => (a.id < b.id ? -1 : 1));
  arquivos.push({
    caminho: ARQUIVO_DAS_PESSOAS,
    texto: emTexto({
      versao: VERSAO,
      ultimo_numero: estado.ultimo_numero,
      pessoas: pessoas.map(({ rostos, ...pessoa }) => {
        const com = (situacao) => Object.keys(rostos).filter((id) => rostos[id] === situacao).sort();
        return { ...pessoa, confirmados: com('confirmado'), sugeridos: com('sugerido') };
      }),
      ocultos: [...estado.ocultos].sort(),
      marcados: Object.fromEntries(Object.entries(estado.marcados ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))),
      sem_resposta: [...(estado.sem_resposta ?? [])].sort(),
    }),
  });
  const resumo = pessoas
    .map((pessoa) => ({ pessoa, quantas: perfilDe(pessoa, porId).fotos.size }))
    .filter(({ pessoa, quantas }) => quantas > 1 || (pessoa.nome && quantas > 0))
    .map(({ pessoa, quantas }) => {
      const capa = porId.get(pessoa.capa?.rosto);
      return { id: pessoa.id, numero: pessoa.numero, nome: pessoa.nome, fotos: quantas, capa: capa ? { foto: capa.foto.sha, caixa: capa.caixa } : null };
    });
  arquivos.push({ caminho: ARQUIVO_DO_RESUMO, texto: emTexto({ versao: VERSAO, pessoas: resumo }) });
  return arquivos;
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

export async function lerArquivos(arvore, lerTexto, { conhecidas, anosLidos, pessoasLidas }) {
  const doAno = new Map();
  let arquivoDasPessoas = null;
  for (const arquivo of arvore) {
    if (arquivo.caminho === ARQUIVO_DAS_PESSOAS) arquivoDasPessoas = arquivo;
    const partes = ARQUIVO_DO_ANO.exec(arquivo.caminho);
    if (!partes) continue;
    const [, tipo, ano] = partes;
    if (!doAno.has(ano)) doAno.set(ano, {});
    doAno.get(ano)[tipo] = arquivo.sha;
  }
  const leituras = [];
  const anos = {};
  for (const [ano, { rostos, vetores }] of doAno) {
    if (!rostos || !vetores) continue;
    const marca = `${rostos} ${vetores}`;
    if (anosLidos[ano] !== marca) {
      const [caixas, assinaturas] = (await Promise.all([lerTexto(rostos), lerTexto(vetores)])).map((texto) => JSON.parse(texto));
      if (caixas.modelo !== MODELO || assinaturas.modelo !== MODELO) continue;
      for (const [sha, foto] of Object.entries(caixas.fotos)) {
        if (conhecidas.has(sha) && passeDe(conhecidas.get(sha)) >= passeDe(foto)) continue;
        const lidos = foto.rostos.map(([x, y, largura, altura, certeza], ordem) => {
          const id = idDoRosto(sha, ordem);
          return { id, caixa: [x, y, largura, altura], certeza, vetor: assinaturas.rostos[id] };
        });
        if (lidos.every((rosto) => rosto.vetor)) leituras.push({ sha, passe: passeDe(foto), tamanho: foto.tamanho, rostos: lidos });
      }
    }
    anos[ano] = marca;
  }
  const mudaram = (arquivoDasPessoas?.sha ?? null) !== pessoasLidas;
  const estado = mudaram && arquivoDasPessoas ? lerPessoas(JSON.parse(await lerTexto(arquivoDasPessoas.sha))) : null;
  return { leituras, anos, estado, pessoas: arquivoDasPessoas?.sha ?? null };
}
