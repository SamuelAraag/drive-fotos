const ANOS_NA_ESTRADA = 5;
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const entre = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

function lerCores() {
  const estilo = getComputedStyle(document.documentElement);
  const ler = (nome) => estilo.getPropertyValue(nome).trim().match(/[0-9a-f]{2}/gi).map((par) => parseInt(par, 16));
  return { fundo: ler('--fundo'), azul: ler('--azul'), rosa: ler('--erro'), ambar: ler('--atencao'), texto: ler('--texto') };
}

const cor = ([r, g, b], opacidade = 1) => `rgb(${r} ${g} ${b} / ${opacidade})`;
const misturar = (a, b, quanto) => a.map((canal, qual) => Math.round(canal + (b[qual] - canal) * quanto));

function desenharEstrada({ tela, largura, altura, ritmo, tom, cores, anos, ano }) {
  const x = largura / 2;
  const sumico = altura * 0.24;
  const chao = altura * 1.02;
  const forca = Math.abs(ritmo);
  const claro = tela.createRadialGradient(x, sumico, 0, x, sumico, altura * 0.55);
  claro.addColorStop(0, cor(tom, 0.34 + forca * 0.2));
  claro.addColorStop(1, cor(tom, 0));
  tela.fillStyle = claro;
  tela.fillRect(0, 0, largura, altura);
  tela.lineWidth = 1;
  for (let lado = -5; lado <= 5; lado++) {
    tela.strokeStyle = cor(tom, 0.26);
    tela.beginPath();
    tela.moveTo(x + lado * largura * 0.012, sumico);
    tela.lineTo(x + lado * largura * 0.3, chao);
    tela.stroke();
  }
  const resto = 1 - ((ano * 4) % 1);
  for (let linha = 0; linha < 18; linha++) {
    const y = sumico + (chao - sumico) / (1 + Math.max(0, linha + 1 - resto) * 0.45);
    tela.strokeStyle = cor(tom, entre((y - sumico) / (chao - sumico), 0, 1) * 0.45);
    tela.beginPath();
    tela.moveTo(0, y);
    tela.lineTo(largura, y);
    tela.stroke();
  }
  tela.textAlign = 'center';
  tela.textBaseline = 'middle';
  const onde = Math.max(0.5, ano);
  const maisPerto = Math.min(anos.length - 1, Math.floor(onde + 1));
  const maisLonge = Math.max(0, maisPerto - ANOS_NA_ESTRADA);
  if (maisLonge > 0) {
    tela.font = '700 15px system-ui, sans-serif';
    tela.fillStyle = cor(cores.texto, 0.75);
    tela.fillText(anos[0].texto, x, sumico - 16);
  }
  for (let qual = maisLonge; qual <= maisPerto; qual++) {
    const distancia = onde - qual - 0.5;
    if (distancia < -0.85) continue;
    const escala = 1 / (1 + distancia * 0.95);
    const visivel = distancia < -0.3 ? entre((distancia + 0.85) / 0.55, 0, 1) ** 2 : entre(1.1 - distancia * 0.2, 0, 1) * (distancia > 0.5 ? 0.55 : 1);
    tela.font = `800 ${Math.round(Math.min(entre(largura * 0.27, 80, 170) * escala ** 1.35, largura * 0.36))}px system-ui, sans-serif`;
    tela.fillStyle = cor(Math.abs(distancia) <= 0.5 ? cores.texto : tom, visivel);
    tela.fillText(anos[qual].texto, x, Math.min(sumico + altura * 0.3 * escala - altura * 0.05, altura * 0.56));
  }
}

function anosDosMarcos(marcos, total) {
  const anos = [];
  for (const { y, texto } of marcos) {
    const ano = texto.split(' ').at(-1);
    if (anos.at(-1)?.texto !== ano) anos.push({ texto: ano, em: anos.length === 0 ? 0 : y / total });
  }
  return anos;
}

function anoCorrido(anos, fracao) {
  const qual = Math.max(0, anos.findLastIndex(({ em }) => em <= fracao));
  const de = anos[qual]?.em ?? 0;
  const ate = anos[qual + 1]?.em ?? 1;
  return qual + entre((fracao - de) / Math.max(ate - de, 1e-6), 0, 1);
}

export function comecarViagem(marcos, total, fracaoInicial) {
  const anos = anosDosMarcos(marcos, total);
  const cores = lerCores();
  const casa = Object.assign(document.createElement('div'), { className: 'viagem' });
  casa.setAttribute('aria-hidden', 'true');
  const quadro = document.createElement('canvas');
  const rotuloDoMes = Object.assign(document.createElement('div'), { className: 'viagem__mes' });
  casa.append(quadro, rotuloDoMes);
  document.body.append(casa);
  const { width: largura, height: altura } = casa.getBoundingClientRect();
  quadro.width = Math.round(largura);
  quadro.height = Math.round(altura);
  const tela = quadro.getContext('2d', { alpha: false });
  let alvo = fracaoInicial;
  let atual = fracaoInicial;
  let ritmo = 0;
  let ultimo = performance.now();
  let pedido = 0;

  const escrever = () => {
    const marco = marcos.findLast(({ y }) => y <= atual * total + innerHeight / 2) ?? marcos[0];
    const [mes, , ano] = (marco?.texto ?? '').split(' ');
    const textoDoMes = ano ? mes : '';
    if (rotuloDoMes.textContent !== textoDoMes) rotuloDoMes.textContent = textoDoMes;
  };

  const pintar = (agora) => {
    const passou = entre((agora - ultimo) / 1000, 0, 0.05);
    ultimo = agora;
    const antes = atual;
    atual += (alvo - atual) * (semMovimento.matches ? 1 : 1 - Math.exp(-passou * 9));
    const veloz = passou > 0 ? (atual - antes) / passou : 0;
    ritmo += (Math.tanh(veloz * 2.5) - ritmo) * (1 - Math.exp(-passou * 8));
    tela.fillStyle = cor(cores.fundo);
    tela.fillRect(0, 0, largura, altura);
    const tom = atual < 0.5 ? misturar(cores.azul, cores.rosa, atual * 2) : misturar(cores.rosa, cores.ambar, atual * 2 - 1);
    desenharEstrada({ tela, largura, altura, ritmo: semMovimento.matches ? 0 : ritmo, tom, cores, anos, ano: anoCorrido(anos, atual) });
    escrever();
  };

  const girar = (agora) => {
    try {
      pintar(agora);
      pedido = requestAnimationFrame(girar);
    } catch (erro) {
      console.error(erro);
    }
  };

  pintar(ultimo);
  pedido = requestAnimationFrame(girar);
  if (!semMovimento.matches) casa.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });

  return {
    irPara(fracao) {
      alvo = entre(fracao, 0, 1);
    },
    async terminar() {
      try {
        if (!semMovimento.matches) await casa.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.06)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished;
      } finally {
        cancelAnimationFrame(pedido);
        casa.remove();
        quadro.width = 0;
        quadro.height = 0;
      }
    },
  };
}
