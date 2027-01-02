const PASSO_ALEM_DO_COMECO = 2;
const limitar = (valor) => Math.min(1, Math.max(0, valor));

export function criarPercurso({ marcos, total, tela }) {
  const extensao = total + tela;
  const pontos = marcos.map(({ y, texto }, qual) => {
    const partes = texto.split(' ');
    return { em: qual === 0 ? 0 : y / extensao, texto, ano: partes.at(-1), mes: partes.length > 2 ? partes[0] : '' };
  });
  const anos = pontos.filter(({ ano }, qual) => ano !== pontos[qual - 1]?.ano).map(({ ano, em }) => ({ ano, em }));

  function lugarEm(fracao) {
    const { texto, ano, mes } = pontos.findLast(({ em }) => em <= fracao) ?? pontos[0];
    const qual = Math.max(0, anos.findLastIndex(({ em }) => em <= fracao));
    const fim = anos[qual + 1]?.em ?? 1;
    const andado = limitar((fracao - anos[qual].em) / Math.max(fim - anos[qual].em, 1e-6));
    return { texto, ano, mes, qual, andado };
  }

  function anoVizinho(fracao, passo) {
    const alvo = lugarEm(fracao).qual + passo;
    if (alvo <= 0) return 0;
    return limitar(anos[Math.min(anos.length - 1, alvo)].em + PASSO_ALEM_DO_COMECO / extensao);
  }

  return { anos: anos.map(({ ano }) => ano), total, lugarEm, anoVizinho };
}
