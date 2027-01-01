import { agrupar, juncoes, normalizar, rostoFraco, semelhanca } from './rosto.js';

const ANOS_DO_PERIODO = 4;
const ANOS_DE_DISTANCIA = 4;
const MINIMA_DO_GRUPO = 0.42;
const MINIMA_DA_DUVIDA = 0.45;
const MINIMA_AUTOMATICA = 0.6;
const MINIMA_ENTRE_IDADES = 0.35;
const MINIMA_DA_DUVIDA_ENTRE_IDADES = 0.45;
const GANHO_DE_FORCA = 1.2;
const LIMITE_DE_IDADES = 3;
const MINIMA_DE_COESAO = 0.5;
const ROSTOS_PARA_MEDIR = 400;
const MENOR_GRUPO_MEDIDO = 10;
const MESMO_ROSTO = 0.35;
const ROSTOS_POR_VEZ = 300;
const MAXIMO_DE_SOLTOS = 200;

export const novoId = () => `p-${[...crypto.getRandomValues(new Uint8Array(4))].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;

export const estadoVazio = () => ({ versao: 1, ultimo_numero: 0, pessoas: [], ocultos: [], marcados: {}, sem_resposta: [] });

export const chaveDoPar = (a, b) => [a, b].sort().join(' ');

export const nomeDe = (pessoa) => pessoa.nome ?? (pessoa.numero ? `Pessoa ${pessoa.numero}` : 'Pessoa sem nome');

export const rostosDe = (pessoa, porId) => Object.keys(pessoa.rostos).map((id) => porId.get(id)).filter(Boolean);

export const anoDo = (rosto) => (rosto.foto.dia ? Number(rosto.foto.dia.slice(0, 4)) : null);

export const semAcento = (texto) => texto.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const mesmoNome = (a, b) => a.trim().localeCompare(b.trim(), 'pt-BR', { sensitivity: 'base' }) === 0;

const novaPessoa = (id, rostos, diferenteDe = []) => ({ id, numero: null, nome: null, nascimento: null, capa: null, rostos, diferente_de: diferenteDe });

export function melhorCapa(rostos) {
  const dentro = ({ x, y, largura, altura, foto }) => {
    const folga = Math.max(largura, altura) * 0.3;
    return x > folga && y > folga && x + largura + folga < foto.largura && y + altura + folga < foto.altura;
  };
  const valor = (rosto) => Math.min(rosto.largura, rosto.altura, 160) * rosto.certeza ** 4 * (dentro(rosto) ? 1 : 0.4);
  let melhor = null;
  for (const rosto of rostos) if (!melhor || valor(rosto) > valor(melhor)) melhor = rosto;
  return melhor?.id ?? null;
}

function centro(rostos) {
  const soma = new Float32Array(rostos[0].vetor.length);
  for (const { vetor } of rostos) for (let i = 0; i < soma.length; i++) soma[i] += vetor[i];
  return normalizar(soma);
}

export function periodos(rostos) {
  const emOrdem = rostos.filter((rosto) => rosto.vetor).sort((a, b) => (anoDo(a) ?? 9999) - (anoDo(b) ?? 9999));
  const grupos = [];
  for (const rosto of emOrdem) {
    const ano = anoDo(rosto);
    const ultimo = grupos.at(-1);
    if (ultimo && (ano === null ? ultimo.inicio === null : ultimo.inicio !== null && ano - ultimo.inicio < ANOS_DO_PERIODO)) {
      ultimo.rostos.push(rosto);
      ultimo.fim = ano;
    } else grupos.push({ inicio: ano, fim: ano, rostos: [rosto] });
  }
  return grupos.map(({ inicio, fim, rostos: doGrupo }) => ({ inicio, fim, centro: centro(doGrupo) }));
}

const perfis = new WeakMap();

function montarPerfil(rostos) {
  let lidos = null;
  return {
    rostos,
    fotos: new Set(rostos.map((rosto) => rosto.foto.sha)),
    get periodos() {
      lidos ??= periodos(rostos);
      return lidos;
    },
    prepararPeriodos() {
      lidos ??= periodos(rostos);
    },
  };
}

export function perfilDe(pessoa, porId) {
  const guardado = perfis.get(pessoa);
  if (guardado?.porId === porId && guardado.quantos === porId.size) return guardado;
  const rostos = rostosDe(pessoa, porId);
  const perfil = Object.assign(montarPerfil(rostos), { porId, quantos: porId.size });
  perfis.set(pessoa, perfil);
  return perfil;
}

const mudou = (pessoa) => perfis.delete(pessoa);

function acertar(estado, pessoa, porId) {
  mudou(pessoa);
  const { rostos, fotos } = perfilDe(pessoa, porId);
  if (!pessoa.capa?.escolhida || !pessoa.rostos[pessoa.capa.rosto]) pessoa.capa = { rosto: melhorCapa(rostos), escolhida: false };
  if (!pessoa.nome && fotos.size > 0) pessoa.numero ??= ++estado.ultimo_numero;
}

export function numerar(estado) {
  for (const pessoa of estado.pessoas) if (!pessoa.nome) pessoa.numero ??= ++estado.ultimo_numero;
}

function distanciaEmAnos(a, b) {
  if (a.inicio === null || b.inicio === null) return 0;
  return Math.max(0, a.inicio - b.fim, b.inicio - a.fim);
}

export function comparar(periodosA, periodosB) {
  let nota = -1;
  let menor = Infinity;
  for (const a of periodosA) {
    for (const b of periodosB) {
      nota = Math.max(nota, semelhanca(a.centro, b.centro));
      menor = Math.min(menor, distanciaEmAnos(a, b));
    }
  }
  return { nota, separados: menor >= ANOS_DE_DISTANCIA };
}

function misturado({ rostos, periodos: doGrupo }) {
  const comVetor = rostos.filter((rosto) => rosto.vetor);
  if (comVetor.length < MENOR_GRUPO_MEDIDO) return false;
  const passo = Math.max(1, Math.ceil(comVetor.length / ROSTOS_PARA_MEDIR));
  const medidos = comVetor.filter((_, i) => i % passo === 0);
  const soma = medidos.reduce((total, { vetor }) => total + Math.max(...doGrupo.map((periodo) => semelhanca(vetor, periodo.centro))), 0);
  return soma / medidos.length < MINIMA_DE_COESAO;
}

export function muitoDiferentes(fica, saem, porId) {
  const doDestino = perfilDe(fica, porId);
  if (doDestino.periodos.length === 0) return [];
  const destinoMisturado = misturado(doDestino);
  const ligados = [doDestino];
  let faltam = saem.filter((pessoa) => perfilDe(pessoa, porId).periodos.length > 0 && (pessoa.nome || !destinoMisturado));
  for (let achou = true; achou; ) {
    const parecidas = faltam.filter((pessoa) => ligados.some((perfil) => comparar(perfil.periodos, perfilDe(pessoa, porId).periodos).nota >= MINIMA_ENTRE_IDADES));
    ligados.push(...parecidas.map((pessoa) => perfilDe(pessoa, porId)));
    faltam = faltam.filter((pessoa) => !parecidas.includes(pessoa));
    achou = parecidas.length > 0;
  }
  return faltam;
}

export function fotosJuntas(a, b) {
  return [...a.fotos].filter((sha) => b.fotos.has(sha)).length;
}

export function mesmaFoto(a, b) {
  const [poucas, muitas] = a.fotos.size < b.fotos.size ? [a.fotos, b.fotos] : [b.fotos, a.fotos];
  for (const sha of poucas) if (muitas.has(sha)) return true;
  return false;
}

function soltarAvulsos(estado, porId, intocaveis, ano) {
  const citados = new Set(estado.pessoas.flatMap((pessoa) => pessoa.diferente_de));
  const distancia = (pessoa) => Math.abs((anoDo(porId.get(Object.keys(pessoa.rostos)[0])) ?? ano) - ano);
  return estado.pessoas
    .filter((pessoa) => {
      const ids = Object.keys(pessoa.rostos);
      return !pessoa.nome && ids.length === 1 && pessoa.rostos[ids[0]] === 'sugerido' && porId.has(ids[0]) && pessoa.diferente_de.length === 0 && !citados.has(pessoa.id) && !intocaveis.has(pessoa.id);
    })
    .sort((a, b) => distancia(a) - distancia(b))
    .slice(0, MAXIMO_DE_SOLTOS);
}

function incluirParte(estado, parte, porId, intocaveis) {
  const soltos = soltarAvulsos(estado, porId, intocaveis, anoDo(parte[0]) ?? new Date().getFullYear());
  const donoDe = new Map(soltos.map((pessoa) => [Object.keys(pessoa.rostos)[0], pessoa]));
  const reserva = new Set(soltos);
  const existentes = estado.pessoas.filter((pessoa) => !reserva.has(pessoa) && perfilDe(pessoa, porId).rostos.length > 0);
  estado.pessoas = estado.pessoas.filter((pessoa) => !reserva.has(pessoa));
  const todos = [...soltos.map((pessoa) => porId.get(Object.keys(pessoa.rostos)[0])), ...parte];
  const passos = juncoes(todos.map((rosto) => rosto.vetor), todos.map((rosto) => rosto.foto.sha));
  for (const { membros } of agrupar(todos.length, passos, MINIMA_DO_GRUPO)) {
    const grupo = membros.map((i) => todos[i]);
    const perfil = montarPerfil(grupo);
    let destino = null;
    let melhor = MINIMA_AUTOMATICA;
    for (const pessoa of existentes) {
      const outro = perfilDe(pessoa, porId);
      const { nota } = comparar(outro.periodos, perfil.periodos);
      if (nota >= melhor && !mesmaFoto(outro, perfil)) {
        melhor = nota;
        destino = pessoa;
      }
    }
    const sugeridos = Object.fromEntries(grupo.map((rosto) => [rosto.id, 'sugerido']));
    if (destino) Object.assign(destino.rostos, sugeridos);
    else {
      const donos = grupo.map((rosto) => donoDe.get(rosto.id)).filter(Boolean);
      destino = novaPessoa(donos[0]?.id ?? novoId(), sugeridos);
      destino.numero = donos.reduce((menor, { numero }) => (numero && (!menor || numero < menor) ? numero : menor), null);
      estado.pessoas.push(destino);
    }
    acertar(estado, destino, porId);
  }
}

export function sobreposicao([ax, ay, al, aa], [bx, by, bl, ba]) {
  const comum = Math.max(0, Math.min(ax + al, bx + bl) - Math.max(ax, bx)) * Math.max(0, Math.min(ay + aa, by + ba) - Math.max(ay, by));
  return comum / (al * aa + bl * ba - comum);
}

export const mesmoLugar = (a, b) => sobreposicao(a, b) >= MESMO_ROSTO;

const centroPerto = ([ax, ay, al, aa], [bx, by, bl, ba]) => Math.abs(ax + al / 2 - bx - bl / 2) < Math.min(al, bl) / 2 && Math.abs(ay + aa / 2 - by - ba / 2) < Math.min(aa, ba) / 2;

export const mesmoRosto = (a, b) => mesmoLugar(a, b) || centroPerto(a, b);

export const maisForte = (novo, atual) => !Number.isFinite(atual.forca) || novo.forca > atual.forca * GANHO_DE_FORCA;

export function unirRostos(atuais, novos) {
  const unidos = [...atuais];
  for (const novo of novos) {
    if (rostoFraco(novo)) continue;
    const onde = unidos.findIndex(({ caixa }) => mesmoRosto(caixa, novo.caixa));
    if (onde < 0) unidos.push(novo);
    else if (rostoFraco(unidos[onde]) || maisForte(novo, unidos[onde])) unidos[onde] = novo;
  }
  return unidos;
}

function reconhecerMarcados(estado, novos, porId) {
  const porFoto = new Map();
  for (const [id, marca] of Object.entries(estado.marcados ?? {})) {
    if (!porFoto.has(marca.foto)) porFoto.set(marca.foto, []);
    porFoto.get(marca.foto).push([id, marca]);
  }
  if (porFoto.size === 0) return novos;
  return novos.filter((rosto) => {
    const achado = porFoto.get(rosto.foto.sha)?.find(([, marca]) => mesmoLugar(marca.caixa, rosto.caixa));
    if (!achado) return true;
    const [id, marca] = achado;
    if (!marca.vetor) darVetor(estado, id, rosto.vetorEmTexto, porId);
    estado.ocultos.push(rosto.id);
    return false;
  });
}

function darVetor(estado, id, vetor, porId) {
  estado.marcados[id].vetor = vetor;
  const dono = estado.pessoas.find((pessoa) => pessoa.rostos[id]);
  if (dono) mudou(dono);
  porId.get(id)?.receberVetor(vetor);
}

export function incluirNovos(estado, porId, intocaveis = new Set()) {
  const conhecidos = new Set([...estado.ocultos, ...estado.pessoas.flatMap((pessoa) => Object.keys(pessoa.rostos))]);
  const achados = [...porId.values()].filter((rosto) => rosto.vetor && !conhecidos.has(rosto.id) && !rostoFraco(rosto));
  const novos = reconhecerMarcados(estado, achados, porId).sort((a, b) => (a.foto.dia < b.foto.dia ? 1 : a.foto.dia > b.foto.dia ? -1 : a.id < b.id ? -1 : 1));
  for (let i = 0; i < novos.length; i += ROSTOS_POR_VEZ) incluirParte(estado, novos.slice(i, i + ROSTOS_POR_VEZ), porId, intocaveis);
  numerar(estado);
  return achados.length > 0;
}

const semFracos = new WeakMap();
const abrirVetores = (rostos) => rostos.every((rosto) => rosto.vetor !== undefined);

function perfilDaPergunta(pessoa, porId) {
  const perfil = perfilDe(pessoa, porId);
  if (pessoa.nome || !perfil.rostos.some(rostoFraco)) return perfil;
  if (!semFracos.has(perfil)) semFracos.set(perfil, montarPerfil(perfil.rostos.filter((rosto) => !rostoFraco(rosto))));
  return semFracos.get(perfil);
}

const comparados = new WeakMap();
let ultimosSemNome = new Set();
let chegadas = { antes: null, agora: null, lista: [] };

function ladosDaPergunta(estado, porId) {
  const itens = estado.pessoas.map((pessoa) => ({ pessoa, perfil: perfilDaPergunta(pessoa, porId) })).filter((item) => item.perfil.rostos.length > 0);
  const comNome = itens.filter(({ pessoa }) => pessoa.nome);
  const semNome = itens.filter(({ pessoa }) => !pessoa.nome);
  const perfisSemNome = new Set(semNome.map(({ perfil }) => perfil));
  const mesmos = perfisSemNome.size === ultimosSemNome.size && [...perfisSemNome].every((perfil) => ultimosSemNome.has(perfil));
  if (!mesmos) ultimosSemNome = perfisSemNome;
  return { comNome, semNome, perfisSemNome: ultimosSemNome };
}

function chegaramDepois(antes, agora) {
  if (chegadas.antes !== antes || chegadas.agora !== agora) chegadas = { antes, agora, lista: [...agora].filter((perfil) => !antes.has(perfil)) };
  return chegadas.lista;
}

function parecidosCom(perfil, perfisSemNome) {
  const guardado = comparados.get(perfil);
  if (guardado?.contra === perfisSemNome) return guardado.achados;
  const achados = new Map(guardado ? [...guardado.achados].filter(([outro]) => perfisSemNome.has(outro)) : []);
  for (const outro of guardado ? chegaramDepois(guardado.contra, perfisSemNome) : perfisSemNome) {
    const { nota, separados } = comparar(perfil.periodos, outro.periodos);
    if (nota >= (separados ? MINIMA_DA_DUVIDA_ENTRE_IDADES : MINIMA_DA_DUVIDA)) achados.set(outro, { nota, separados });
  }
  comparados.set(perfil, { contra: perfisSemNome, achados });
  return achados;
}

const ROSTOS_POR_PASSO = 100;

export function* adiantarPerguntas(estado, porId) {
  const { comNome, semNome, perfisSemNome } = ladosDaPergunta(estado, porId);
  if (comNome.length === 0 || semNome.length === 0) return;
  for (const { perfil } of [...comNome, ...semNome]) {
    for (let i = 0; i < perfil.rostos.length; i += ROSTOS_POR_PASSO) {
      abrirVetores(perfil.rostos.slice(i, i + ROSTOS_POR_PASSO));
      yield;
    }
    perfil.prepararPeriodos();
    yield;
  }
  for (const { perfil } of comNome) {
    parecidosCom(perfil, perfisSemNome);
    yield;
  }
}

export function perguntas(estado, porId) {
  const { comNome, semNome, perfisSemNome } = ladosDaPergunta(estado, porId);
  const ordem = new Map(semNome.map((item, posicao) => [item.perfil, { item, posicao }]));
  const achadas = [];
  const semResposta = new Set(estado.sem_resposta ?? []);
  const conferir = (a, b, { nota, separados }) => {
    if (a.pessoa.diferente_de.includes(b.pessoa.id) || b.pessoa.diferente_de.includes(a.pessoa.id)) return;
    if (semResposta.has(chaveDoPar(a.pessoa.id, b.pessoa.id))) return;
    if (mesmaFoto(a.perfil, b.perfil)) return;
    achadas.push({ a: a.pessoa.id, b: b.pessoa.id, nota, idades: separados });
  };
  for (const a of comNome) {
    const parecidos = [...parecidosCom(a.perfil, perfisSemNome)].sort(([um], [outro]) => ordem.get(um).posicao - ordem.get(outro).posicao);
    for (const [perfil, medida] of parecidos) conferir(a, ordem.get(perfil).item, medida);
  }
  achadas.sort((x, y) => y.nota - x.nota);
  const quantas = new Map();
  return achadas.filter((pergunta) => {
    if (!pergunta.idades) return true;
    const vezes = quantas.get(pergunta.b) ?? 0;
    quantas.set(pergunta.b, vezes + 1);
    return vezes < LIMITE_DE_IDADES;
  });
}

const acharPessoa = (estado, id, rosto) => estado.pessoas.find((pessoa) => pessoa.id === id) ?? (rosto ? estado.pessoas.find((pessoa) => pessoa.rostos[rosto]) : null) ?? null;

const confirmar = (pessoa) => {
  for (const id of Object.keys(pessoa.rostos)) pessoa.rostos[id] = 'confirmado';
};

const MUDANCAS = {
  juntar(estado, { a, b, rosto_a: rostoA, rosto_b: rostoB }, porId) {
    const fica = acharPessoa(estado, a, rostoA);
    const sai = acharPessoa(estado, b, rostoB);
    if (!fica || !sai || fica === sai) return;
    fica.nome ??= sai.nome;
    fica.nascimento ??= sai.nascimento;
    fica.numero ??= sai.numero;
    if (sai.principal) fica.principal = true;
    if (!fica.capa?.escolhida && sai.capa?.escolhida) fica.capa = sai.capa;
    Object.assign(fica.rostos, sai.rostos);
    confirmar(fica);
    fica.diferente_de = [...new Set([...fica.diferente_de, ...sai.diferente_de])].filter((id) => id !== fica.id && id !== sai.id);
    estado.pessoas = estado.pessoas.filter((pessoa) => pessoa !== sai);
    for (const pessoa of estado.pessoas) {
      if (pessoa !== fica && pessoa.diferente_de.includes(sai.id)) pessoa.diferente_de = [...new Set(pessoa.diferente_de.map((id) => (id === sai.id ? fica.id : id)))];
    }
    const pares = (estado.sem_resposta ?? []).map((par) => par.split(' ').map((id) => (id === sai.id ? fica.id : id)));
    estado.sem_resposta = [...new Set(pares.filter(([uma, outra]) => uma !== outra).map(([uma, outra]) => chaveDoPar(uma, outra)))];
    acertar(estado, fica, porId);
  },
  pular(estado, { a, b, rosto_a: rostoA, rosto_b: rostoB }) {
    const uma = acharPessoa(estado, a, rostoA);
    const outra = acharPessoa(estado, b, rostoB);
    if (uma && outra && uma !== outra) estado.sem_resposta = [...new Set([...(estado.sem_resposta ?? []), chaveDoPar(uma.id, outra.id)])];
  },
  diferentes(estado, { a, b, rosto_a: rostoA, rosto_b: rostoB }) {
    const uma = acharPessoa(estado, a, rostoA);
    const outra = acharPessoa(estado, b, rostoB);
    if (uma && outra && uma !== outra && !uma.diferente_de.includes(outra.id)) uma.diferente_de.push(outra.id);
  },
  separar(estado, { pessoa: id, rostos, nova: idDaNova }, porId) {
    const tirados = new Set(rostos);
    const origem = acharPessoa(estado, id, rostos[0]);
    if (estado.pessoas.some((pessoa) => pessoa.id === idDaNova)) return;
    for (const pessoa of estado.pessoas) {
      const saem = Object.keys(pessoa.rostos).filter((rosto) => tirados.has(rosto));
      for (const rosto of saem) delete pessoa.rostos[rosto];
      if (saem.length > 0) acertar(estado, pessoa, porId);
    }
    estado.pessoas = estado.pessoas.filter((pessoa) => Object.keys(pessoa.rostos).length > 0);
    const nova = novaPessoa(idDaNova, Object.fromEntries(rostos.map((rosto) => [rosto, 'confirmado'])), origem ? [origem.id] : []);
    estado.pessoas.push(nova);
    acertar(estado, nova, porId);
  },
  nomear(estado, { pessoa: id, rosto, nome, nascimento }) {
    const pessoa = acharPessoa(estado, id, rosto);
    if (!pessoa) return;
    pessoa.nome = nome;
    pessoa.nascimento = nascimento;
    confirmar(pessoa);
  },
  marcar(estado, { rosto, foto, tamanho, caixa, pessoa: id, nome, referencia }, porId) {
    estado.marcados ??= {};
    estado.marcados[rosto] = { foto, tamanho, caixa, vetor: null };
    let pessoa = acharPessoa(estado, id, referencia);
    if (!pessoa) {
      pessoa = novaPessoa(id, {});
      pessoa.nome = nome;
      estado.pessoas.push(pessoa);
    }
    pessoa.rostos[rosto] = 'confirmado';
    acertar(estado, pessoa, porId);
  },
  vetor(estado, { rosto, vetor }, porId) {
    if (estado.marcados?.[rosto]) darVetor(estado, rosto, vetor, porId);
  },
  principal(estado, { pessoa: id, rosto, marcada }) {
    const pessoa = acharPessoa(estado, id, rosto);
    if (!pessoa) return;
    for (const uma of estado.pessoas) delete uma.principal;
    if (marcada) pessoa.principal = true;
  },
  capa(estado, { pessoa: id, rosto }) {
    const pessoa = acharPessoa(estado, id, rosto);
    if (pessoa?.rostos[rosto]) pessoa.capa = { rosto, escolhida: true };
  },
  ocultar(estado, { rostos }, porId) {
    const fora = new Set(rostos);
    estado.ocultos = [...new Set([...estado.ocultos, ...rostos])];
    tirarRostos(estado, (id) => fora.has(id), porId, { tambemOcultos: false });
  },
};

export function tirarRostos(estado, sai, porId, { tambemOcultos = true } = {}) {
  let quantos = 0;
  for (const pessoa of estado.pessoas) {
    const saem = Object.keys(pessoa.rostos).filter(sai);
    if (saem.length === 0) continue;
    quantos += saem.length;
    for (const id of saem) delete pessoa.rostos[id];
    acertar(estado, pessoa, porId);
  }
  if (tambemOcultos) {
    const antes = estado.ocultos.length;
    estado.ocultos = estado.ocultos.filter((id) => !sai(id));
    quantos += antes - estado.ocultos.length;
    for (const id of Object.keys(estado.marcados ?? {})) if (sai(id)) delete estado.marcados[id];
  }
  if (quantos === 0) return false;
  estado.pessoas = estado.pessoas.filter((pessoa) => Object.keys(pessoa.rostos).length > 0);
  const ficam = new Set(estado.pessoas.map((pessoa) => pessoa.id));
  for (const pessoa of estado.pessoas) pessoa.diferente_de = pessoa.diferente_de.filter((id) => ficam.has(id));
  estado.sem_resposta = (estado.sem_resposta ?? []).filter((par) => par.split(' ').every((id) => ficam.has(id)));
  return true;
}

export function aplicar(estado, mudanca, porId) {
  MUDANCAS[mudanca.tipo]?.(estado, mudanca, porId);
}
