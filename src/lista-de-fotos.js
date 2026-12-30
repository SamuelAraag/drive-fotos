const CAMINHO = /^(fotos|miniaturas|registros)\/(\d{4})\/((\d{8})T(\d{6})-[0-9a-z]+)\.([0-9a-z]+)$/i;

export const porIdDecrescente = (a, b) => (a.id < b.id ? 1 : -1);

export function montarFotos(arvore) {
  const porId = new Map();
  for (const arquivo of arvore) {
    const partes = CAMINHO.exec(arquivo.caminho);
    if (!partes) continue;
    const [, pasta, ano, id, dia, hora, ext] = partes;
    if (!id.startsWith(ano)) continue;
    const item = porId.get(id) ?? { id, dia, hora, sha: null, miniatura: null, registro: null, tamanho: 0, peso: 0, ext: null };
    item.peso += arquivo.tamanho ?? 0;
    if (pasta === 'fotos') {
      item.sha = arquivo.sha;
      item.tamanho = arquivo.tamanho ?? 0;
      item.ext = ext.toLowerCase();
    } else if (pasta === 'miniaturas') item.miniatura = arquivo.sha;
    else item.registro = arquivo.sha;
    porId.set(id, item);
  }
  return [...porId.values()].filter((item) => item.sha).sort(porIdDecrescente);
}
