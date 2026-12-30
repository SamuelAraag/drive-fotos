export const NOVIDADES = [
  {
    versao: '1.35.0',
    quando: '2026-12-30T12:00',
    titulo: 'Rostos em pé em qualquer aparelho',
    mudancas: [
      'Em Pessoas e nas perguntas, o rosto de uma foto deitada agora aparece em pé em todos os aparelhos.',
      'O papel de parede da pessoa acompanha o giro da foto.',
    ],
  },
  {
    versao: '1.34.0',
    quando: '2026-12-30T11:00',
    titulo: 'Fotos deitadas e juntar pessoas',
    mudancas: [
      'Depois do envio, o app já procura os rostos das fotos novas, sem você abrir Pessoas. Em um aparelho novo, faça a primeira análise em Pessoas, que baixa o leitor de rostos.',
      'A segunda análise de rostos agora começa sozinha quando a primeira termina.',
      'Se o app fechar ou a internet cair no meio da análise, ela continua sozinha em Pessoas, de onde parou.',
      'A segunda análise também deixa em pé as fotos deitadas, quando um rosto mostra a posição certa.',
      'Ao abrir uma foto girada pelo app, escolha Manter ou Desfazer. A resposta vale em todos os aparelhos. Foto que você girou ou desfez não muda sozinha.',
      'Apagar uma foto também apaga o giro dela. Se você enviar a mesma foto de novo, ela começa sem giro.',
      'Uma pessoa deitada pode enganar o app. Já estamos resolvendo; até lá, use Desfazer.',
      'Em Juntar com outra, a primeira pessoa da busca já vem marcada, e Enter confirma.',
      'Depois de juntar uma pessoa sem nome, você volta para a lista, no mesmo lugar.',
    ],
  },
  {
    versao: '1.33.1',
    quando: '2026-12-30T09:30',
    titulo: 'Pessoas em um aparelho novo',
    mudancas: [
      'Na primeira visita a Pessoas, uma roda de rostos mostra quais anos já foram lidos.',
      '"Nenhuma pessoa ainda" só aparece quando não há ninguém cadastrado. Antes, a frase aparecia enquanto os rostos ainda estavam chegando.',
      'Se a conexão falhar, o app avisa e continua de onde parou quando você tocar em "Tentar de novo".',
    ],
  },
  {
    versao: '1.33.0',
    quando: '2026-12-30T08:10',
    titulo: 'Girar fotos',
    mudancas: [
      'A foto aberta tem o botão Girar. Cada toque vira a foto 90 graus no sentido horário.',
      'O giro é salvo sozinho e aparece na lista, em Favoritas, em Pessoas e nos outros aparelhos.',
      'No computador, o atalho é Shift+R. R continua abrindo Renomear.',
      'Baixar e Copiar link ainda entregam a foto como foi enviada. Os rostos recortados também não giram.',
    ],
  },
  {
    versao: '1.32.0',
    quando: '2026-12-29T22:43',
    titulo: 'Rostos em fotos deitadas',
    mudancas: [
      'Em Pessoas, a segunda análise gira cada foto para achar quem está deitado ou de cabeça para baixo. Ela também procura rostos pequenos e só começa quando você tocar em "Fazer segunda análise".',
      'Rostos pequenos de fotos novas, como os de grupo, agora aparecem depois da segunda análise.',
      '"Ler de novo" confere as fotos com rosto sem nome. Os nomes e as respostas que você já deu não mudam.',
      'Rostos com leitura fraca saem de "É a mesma pessoa?". Alguns objetos ainda podem aparecer.',
      'Durante a análise, uma linha abaixo do topo mostra quantas fotos já foram lidas.',
    ],
  },
  {
    versao: '1.31.0',
    quando: '2026-12-29T11:00',
    titulo: 'Responder arrastando a carta',
    mudancas: [
      'Em "É a mesma pessoa?", os dois rostos ficam em uma carta. Arraste para a direita se for a mesma pessoa, para a esquerda se forem diferentes e para cima se não souber. Os botões continuam na tela.',
      'Toque em quem está sem nome para dar o nome sem sair da pergunta.',
      'Se os rostos forem muito diferentes, o app pede para conferir antes de juntar.',
      'Desfazer volta até dez ações.',
      'No fim das perguntas, a tela mostra o total de respostas e quantas fotos cada pessoa ganhou.',
    ],
  },
  {
    versao: '1.30.1',
    quando: '2026-12-28T20:40',
    titulo: 'Fotos carregando sem imagem quebrada',
    mudancas: [
      'Em Pessoas e em Fotos sem data, cada foto que ainda não chegou mostra um bloco com brilho. Antes aparecia uma moldura de imagem quebrada.',
      'Se uma miniatura não abrir, o lugar dela fica com uma borda tracejada.',
    ],
  },
  {
    versao: '1.30.0',
    quando: '2026-12-28T20:29',
    titulo: 'Menos perguntas e um aviso ao juntar',
    mudancas: [
      'O app só pergunta "É a mesma pessoa?" quando uma das duas já tem nome. Ao dar nome a mais alguém, podem vir outras perguntas.',
      'Ao tocar em Mesma pessoa, os dois rostos se juntam no centro da tela antes da próxima pergunta.',
      'Se você for juntar duas pessoas com rostos muito diferentes, o app mostra os dois e pede para conferir antes.',
    ],
  },
  {
    versao: '1.29.1',
    quando: '2026-12-28T19:27',
    titulo: 'Fotos sem ninguém também ficam prontas',
    mudancas: [
      'Quando a análise termina ou é pausada, as fotos sem rosto também ficam guardadas na hora. Os outros aparelhos não pedem para ler essas fotos de novo.',
    ],
  },
  {
    versao: '1.29.0',
    quando: '2026-12-28T16:14',
    titulo: 'Pessoas prontas em todos os aparelhos',
    mudancas: [
      'A análise dos rostos agora fica guardada no seu repositório privado. Os outros aparelhos recebem tudo pronto, sem ler as fotos de novo.',
      'Quem já analisou só precisa abrir Pessoas uma vez no navegador em que fez a análise e esperar cerca de um minuto.',
      'Se a análise ainda não chegou, o aviso em Pessoas explica o que fazer.',
    ],
  },
  {
    versao: '1.28.0',
    quando: '2026-12-28T13:54',
    titulo: 'Juntar com outra começa pela busca',
    mudancas: [
      'Juntar com outra abre com o cursor no campo de busca. É só digitar o nome.',
      'Nos três pontos da página da pessoa, Marcar como pessoa principal vem depois de Separar rostos.',
    ],
  },
  {
    versao: '1.27.0',
    quando: '2026-12-28T11:15',
    titulo: 'Quantidade de fotos em Falta dar nome',
    mudancas: [
      'Em Falta dar nome, cada pessoa mostra em quantas fotos aparece. Antes, a etiqueta dizia Sem nome.',
      'Quem aparece em mais fotos continua no começo da lista.',
    ],
  },
  {
    versao: '1.26.0',
    quando: '2026-12-28T11:10',
    titulo: 'Pessoa principal',
    mudancas: [
      'Em Pessoas, dá para marcar quem é a pessoa principal das fotos. Uma coroa aparece no rosto, na página da pessoa e na lista.',
      'O selo fica com uma pessoa por vez e aparece igual no computador e no celular. Para tirar ou passar para outra, use os três pontos.',
      'No celular, o nome e os três pontos da página da pessoa agora ficam alinhados ao alto do rosto.',
      'Na janela privada do Safari, os rostos aparecem mesmo quando o navegador não deixa guardar a imagem.',
    ],
  },
  {
    versao: '1.25.0',
    quando: '2026-12-28T08:30',
    titulo: 'Tela Pessoas mais leve',
    mudancas: [
      'Em Falta dar nome, as pessoas carregam aos poucos, conforme você rola a tela.',
      'Os rostos que apareceram em uma foto só começam fechados e só carregam quando você abre a lista.',
      'Em Juntar com outra, quem já tem nome aparece primeiro.',
      'Em É a mesma pessoa?, dá para tirar um rosto pequeno que entrou no grupo errado antes de responder.',
    ],
  },
  {
    versao: '1.24.0',
    quando: '2026-12-28T08:00',
    titulo: 'Juntar várias pessoas',
    mudancas: [
      'Em Juntar com outra, dá para marcar mais de uma pessoa e juntar todas de uma vez. O app mostra qual nome fica antes de juntar, e Desfazer separa todas de novo.',
      'A mesma janela tem um campo para procurar pelo nome. Quem você já marcou continua marcado quando a busca muda.',
    ],
  },
  {
    versao: '1.23.0',
    quando: '2026-12-27T20:00',
    titulo: 'Pessoas',
    mudancas: [
      'O menu Mais tem a tela Pessoas. Ela reúne as fotos em que a mesma pessoa aparece.',
      'Analisar agora procura os rostos nas fotos. A leitura acontece no navegador, dá para pausar, e ela continua de onde parou.',
      'Em foto de grupo, quando os rostos ficam pequenos na miniatura, o app lê a foto original para achar todo mundo que der.',
      'Quem ainda não tem nome aparece como Pessoa 1, Pessoa 2 e assim por diante. Ao escrever um nome que já existe, o app completa e junta as duas.',
      'Quando fica em dúvida, o app mostra dois rostos e pergunta se é a mesma pessoa. De vez em quando a pergunta também aparece na tela principal.',
      'Os botões mudaram: azul cheio para a ação principal, azul suave para as de apoio e sem fundo para voltar e cancelar. Muitos ganharam ícone.',
      'Em cada pessoa, o lápis ao lado do nome edita, e os três pontos guardam Separar rostos e Não é uma pessoa. No celular, o menu Mais virou só o ícone.',
      'No celular, editar nome, trocar rosto, juntar e separar abrem em uma folha que sobe da parte de baixo da tela.',
      'As telas entram com um movimento curto, e as fotos que ainda não carregaram mostram um bloco com brilho.',
      'Pergunta respondida não volta. As respostas ficam guardadas no repositório das fotos.',
      'Cada pessoa pode ter um papel de parede no topo da página. Ele começa com a foto do rosto. Você pode escolher outra e ajustar a posição, e ele aparece igual no computador e no celular.',
      'Em cada pessoa dá para trocar o rosto, separar rostos, juntar com outra e ver as fotos por ano, com a idade.',
      'A foto aberta mostra quem está nela. Tocar em um nome abre as fotos daquela pessoa, e o rosto cresce na tela antes de ir para o topo da página.',
      'Se o app não achou um rosto, o botão de mais na foto aberta deixa marcar esse rosto e dizer quem é.',
      'O que você faz em Pessoas fica guardado junto das fotos: nomes, rostos trocados, quem você juntou ou separou. Em outro computador ou celular, tudo aparece pronto.',
    ],
  },
  {
    versao: '1.22.0',
    quando: '2026-12-17T11:00',
    titulo: 'Backup pela Fototeca do celular',
    mudancas: [
      'No celular, a página de backup tem o botão Escolher da Fototeca. Ele abre a Fototeca e aceita várias fotos de uma vez.',
      'O iPhone converte as fotos para JPEG antes de enviar, como no envio da tela inicial.',
      'As fotos passam pelo mesmo resumo do backup de uma pasta, com a conferência de repetidas e a retomada se o envio parar.',
    ],
  },
  {
    versao: '1.21.1',
    quando: '2026-12-17T10:00',
    titulo: 'A tela inicial não conta mais as fotos sem data',
    mudancas: [
      'O aviso com o número de fotos sem data saiu da tela inicial. Ele aparecia alguns segundos depois de abrir e empurrava a grade para baixo.',
      'Ao abrir, o app não lê mais os dados de cada foto para fazer essa conta.',
      'Fotos sem data fica sempre no menu Mais, sem número. Ao abrir essa tela, o total de fotos sem data aparece ao lado do título, depois que a leitura termina.',
    ],
  },
  {
    versao: '1.21.0',
    quando: '2026-12-15T18:00',
    titulo: 'Atalhos de teclado no computador',
    mudancas: [
      'Na grade, as setas andam entre as fotos e Enter abre a foto em destaque. Home e End vão para a primeira e a última foto, e PgUp e PgDn andam uma tela.',
      'Com a foto aberta, Shift+F favorita, Shift+D baixa, C copia o link, R renomeia, Delete pede para apagar e Z amplia. Com a foto ampliada, as setas movem a imagem.',
      'U abre a escolha de fotos para enviar, e ? mostra a lista com todos os atalhos. A lista também está no menu Mais.',
      'Na primeira vez no computador, um tutorial curto mostra os atalhos principais. Dá para pular, e ele volta pelo botão Ver o tutorial, na lista.',
    ],
  },
  {
    versao: '1.20.0',
    quando: '2026-10-31T10:00',
    titulo: 'Agora dá para colar uma foto',
    mudancas: [
      'Com uma imagem copiada, Cmd+V no Mac e Ctrl+V no Windows mandam a foto para o envio, sem precisar escolher o arquivo.',
      'A foto colada entra na mesma fila do botão Enviar fotos, com o mesmo progresso.',
      'Print de tela não tem nome de arquivo, então a foto recebe a data e a hora em que foi colada.',
    ],
  },
  {
    versao: '1.19.2',
    quando: '2026-10-20T10:00',
    titulo: 'O app abre com o logo girando',
    mudancas: [
      'Enquanto as fotos carregam, o logo do Drive Fotos gira no meio da tela. Antes aparecia só o cabeçalho e o rodapé com a versão.',
      'Quando as fotos chegam, o logo encolhe e vai para o lugar dele no cabeçalho.',
      'Se as fotos abrem em menos de 0,3 segundo, o logo nem aparece.',
    ],
  },
  {
    versao: '1.19.1',
    quando: '2026-10-20T09:00',
    titulo: 'O coração das favoritas não cobre mais o espaço usado',
    mudancas: [
      'O coração de uma foto favorita aparecia por cima do quadro de espaço usado, no canto de baixo da tela, e escondia o número. O quadro agora fica na frente de tudo na lista de fotos.',
      'O quadro de espaço usado ganhou sombra para se separar das fotos que passam por baixo.',
    ],
  },
  {
    versao: '1.19.0',
    quando: '2026-10-15T22:00',
    titulo: 'A foto aberta fica no endereço',
    mudancas: [
      'Com uma foto aberta, o endereço da página passa a ter o código dela. Recarregar a página abre a mesma foto.',
      'O endereço também guarda se a foto foi aberta pelas favoritas. Ao recarregar, as setas continuam passando só por elas.',
      'Fechar a foto ou voltar pelo navegador tira a foto do endereço.',
    ],
  },
  {
    versao: '1.18.1',
    quando: '2026-10-15T21:00',
    titulo: 'Favoritas abertas navegam só entre elas',
    mudancas: [
      'Ao abrir uma foto pela faixa de favoritas ou por "Ver todas", as setas e o deslizar passam só pelas favoritas. A contagem mostra a posição entre elas, como "2 de 13".',
      'Aberta pela faixa, a foto sai dela e volta para ela ao fechar.',
    ],
  },
  {
    versao: '1.18.0',
    quando: '2026-10-15T10:00',
    titulo: 'Fotos favoritas',
    mudancas: [
      'Na foto aberta, o coração na barra de ações marca a foto como favorita. Tocar de novo desmarca.',
      'As favoritas aparecem numa faixa no alto da tela inicial, a última marcada primeiro, e "Ver todas" mostra a grade só com elas.',
      'A foto marcada surge na faixa com um brilho vermelho enquanto as outras abrem espaço. Ao desmarcar, ela encolhe e sai.',
      'Na grade, a favorita ganha borda vermelha e o coração vermelho no canto, e tocar no coração desmarca. No computador, o coração vazio aparece ao passar o mouse e marca sem abrir a foto. Em "Selecionar", o botão Favoritar marca várias de uma vez.',
      'As favoritas ficam guardadas no repositório e aparecem iguais em qualquer aparelho. Se faltar internet na hora, a marcação é gravada na próxima vez que o app abrir.',
    ],
  },
  {
    versao: '1.17.1',
    quando: '2026-10-14T18:50',
    titulo: 'Barra e porcentagem de progresso melhoradas',
    mudancas: ['A barra de progresso e a porcentagem agora são mais visíveis e informativas. Mostrando o progresso e tempo estimado para conclusão'],
  },
  {
    versao: '1.16.1',
    quando: '2026-10-14T13:20',
    titulo: 'Sem o aviso de espaço no topo',
    mudancas: ['O aviso de que as fotos passaram do tamanho que o GitHub recomenda saiu da tela inicial.'],
  },
  {
    versao: '1.16.0',
    quando: '2026-10-14T13:00',
    titulo: 'O app acha a data da foto em mais lugares',
    mudancas: [
      'Além do EXIF de JPEG, o app lê a data gravada em PNG e WebP e o bloco XMP que o Lightroom e o Photoshop gravam ao exportar.',
      'O nome do arquivo também conta quando vem como dia-mês-ano (09_07_2016) ou como número de milissegundos (1692646049361).',
      'Quando o arquivo traz mais de uma data, vale a mais antiga, que costuma ser a de quando a foto foi tirada.',
    ],
  },
  {
    versao: '1.15.2',
    quando: '2026-10-14T12:10',
    titulo: 'A grade abre mais rápido',
    mudancas: [
      'Ao abrir, o app desenha só os primeiros dias da grade. Os outros entram conforme você rola. Com 11.955 fotos, montar a tela caiu de 1,6 s para menos de 0,1 s no computador.',
    ],
  },
  {
    versao: '1.15.1',
    quando: '2026-10-14T11:20',
    titulo: 'Arquivo que não é foto fica de fora do envio',
    mudancas: [
      'Arquivos que começam com "._", que o Mac cria ao copiar para um HD, não sobem mais. Eles não são fotos e apareciam como quadro vazio na grade.',
      'Foto do iPhone em HEIC com nome terminado em .jpg agora é recusada no envio e no backup, com o aviso de converter para JPEG.',
    ],
  },
  {
    versao: '1.15.0',
    quando: '2026-10-13T15:53',
    titulo: 'Zoom e arrastar para fechar na foto aberta, no celular',
    mudancas: [
      'No celular, a foto aberta ocupa a tela inteira. Um toque esconde e mostra os botões.',
      'Pinça e duplo toque ampliam a foto, e o botão "Ampliar" faz o mesmo. Ampliada, dá para arrastar e ver o resto.',
      'Arrastar a foto para baixo fecha e volta para a grade.',
      'Ao passar para a foto ao lado, ela acompanha o dedo.',
      'Baixar, copiar link, renomear e apagar viraram quatro ícones numa barra no pé da foto. Apagar fica separado, em vermelho.',
    ],
  },
  {
    versao: '1.14.0',
    quando: '2026-10-13T13:57',
    titulo: 'Acerte a data de uma foto sem mexer nas outras',
    mudancas: [
      'Em "Fotos sem data", cada foto tem o botão "Salvar esta", que grava só a data dela.',
      'A tela carrega as miniaturas conforme você rola. Antes pedia todas de uma vez.',
    ],
  },
  {
    versao: '1.13.1',
    quando: '2026-10-13T13:52',
    titulo: 'Só sobe foto em formato que todo navegador mostra',
    mudancas: [
      'O envio comum e o backup aceitam JPEG, PNG, WebP, GIF, AVIF e BMP.',
      'HEIC, TIFF e RAW ficam de fora, com um aviso dizendo o motivo. Antes o envio comum ainda deixava HEIC passar.',
    ],
  },
  {
    versao: '1.13.0',
    quando: '2026-10-13T13:40',
    titulo: 'Fundo mais claro e fotos com respiro',
    mudancas: [
      'O fundo saiu do azul-marinho para um tom de ardósia, mais claro, com mais diferença entre a página e os blocos.',
      'As fotos da grade ganharam cantos arredondados e um espaço maior entre elas.',
      'A zona de envio tem a borda e o ícone em azul.',
      'O topo ganhou o menu "Mais", com o backup de uma pasta, as fotos sem data, as novidades e o "Sair". Antes as novidades ficavam no rodapé, depois de todas as fotos.',
    ],
  },
  {
    versao: '1.12.1',
    quando: '2026-10-13T13:32',
    titulo: 'O botão de voltar ao início foi para a direita',
    mudancas: [
      'O botão de voltar ao início agora fica no canto de baixo, à direita.',
      'O indicador de espaço usado e de quantidade de fotos passou para a esquerda.',
    ],
  },
  {
    versao: '1.12.0',
    quando: '2026-10-13T11:31',
    titulo: 'Volte ao início da grade com um toque',
    mudancas: [
      'Depois de rolar duas telas, aparece um botão com uma seta no canto de baixo, à esquerda. Um toque leva de volta ao topo.',
      'Ele vale também na tela "Fotos sem data" e some enquanto você seleciona fotos.',
    ],
  },
  {
    versao: '1.11.3',
    quando: '2026-10-13T11:25',
    titulo: 'A grade guarda só as miniaturas por onde você passou há pouco',
    mudancas: [
      'A grade mantém até mil miniaturas carregadas. Passando disso, as que ficaram para trás saem da tela e voltam quando você rola de volta.',
      'No aparelho ficam guardadas as duas mil mais recentes. Antes ficavam todas as que você já tinha visto.',
    ],
  },
  {
    versao: '1.11.2',
    quando: '2026-10-13T11:15',
    titulo: 'A lista de fotos guardada no aparelho não tem mais teto',
    mudancas: [
      'Para abrir na hora, o app guarda a lista de fotos no aparelho. O lugar onde ela ficava tem um limite pequeno, e quando a lista não cabia o app abria com uma lista antiga.',
      'A lista passou para o mesmo lugar das miniaturas, que comporta o acervo inteiro. Num teste com 30 mil fotos ela foi gravada em 85 milésimos de segundo.',
    ],
  },
  {
    versao: '1.11.1',
    quando: '2026-10-12T23:28',
    titulo: 'O backup deixa as fotos HEIC de fora',
    mudancas: [
      'Fotos HEIC e HEIF da pasta escolhida não sobem mais no backup. Elas aparecem na lista do que fica de fora, com o motivo.',
      'No Chrome essas fotos subiam sem miniatura e ficavam como um quadro vazio na grade.',
    ],
  },
  {
    versao: '1.11.0',
    quando: '2026-10-12T23:21',
    titulo: 'Ao abrir, a tela já mostra o formato da grade',
    mudancas: [
      'Enquanto as fotos carregam, aparece o contorno da tela: a zona de envio e os quadros da grade, no lugar onde vão ficar.',
      'Quando as fotos chegam, elas entram nesses lugares. Antes aparecia só um girador no meio da tela.',
    ],
  },
  {
    versao: '1.10.3',
    quando: '2026-10-12T23:12',
    titulo: 'A grade deixa de animar o que está fora da tela',
    mudancas: [
      'Cada foto ainda não carregada piscava, mesmo fora da tela. Com 4.312 fotos eram mais de 4 mil animações ao mesmo tempo. Agora só pisca a que está carregando.',
      'A página só se desloca durante o gesto de puxar para atualizar. Antes ficava preparada para isso o tempo todo.',
      'No celular, a rolagem não espera mais o app a cada movimento do dedo.',
    ],
  },
  {
    versao: '1.10.2',
    quando: '2026-10-12T22:58',
    titulo: 'Ícone novo: um cata-vento vermelho',
    mudancas: [
      'O ícone do app, da aba do navegador e da tela inicial do celular agora é um cata-vento vermelho e grafite.',
    ],
  },
  {
    versao: '1.10.1',
    quando: '2026-10-12T22:39',
    titulo: 'A grade só baixa o que você está vendo',
    mudancas: [
      'O app baixava a foto original de tudo o que passava pela tela. Agora a original só é baixada quando você abre a foto.',
      'Rolando depressa, as miniaturas do que já saiu da tela deixam a fila, e as que você está vendo carregam primeiro.',
    ],
  },
  {
    versao: '1.10.0',
    quando: '2026-10-12T22:23',
    titulo: 'O app abre sem ler os dados de foto por foto',
    mudancas: [
      'Ao abrir, o app lia os dados de cada foto guardada, uma a uma. Agora lê uma lista por ano, e só os anos que mudaram.',
      'O aviso de fotos sem data e a tela "Fotos sem data" saem dessa lista, sem abrir cada foto.',
      'Enviar, renomear, apagar e acertar a data atualizam a lista junto com a foto.',
    ],
  },
  {
    versao: '1.9.0',
    quando: '2026-10-12T21:32',
    titulo: 'Todas as fotos aparecem, mesmo com um acervo grande',
    mudancas: [
      'Com milhares de fotos, o GitHub corta a lista que o app pede. Agora o app lê pasta por pasta e mostra todas.',
      'Se nem assim a lista vier inteira, o app avisa. Antes mostraria só uma parte, sem dizer que faltavam fotos.',
      'Ao voltar para a aba ou tocar em "Atualizar", o app primeiro confere se algo mudou. Sem novidade, não baixa a lista de novo.',
      'Quando algo muda, relê só as pastas dos anos que mudaram.',
    ],
  },
  {
    versao: '1.8.2',
    quando: '2026-10-12T20:58',
    titulo: 'O backup não trava mais acima de 4 GB',
    mudancas: [
      'Quando a pasta faz o Drive Fotos passar de 4 GB, a tela de backup avisa e deixa enviar.',
    ],
  },
  {
    versao: '1.8.1',
    quando: '2026-10-12T19:57',
    titulo: 'O backup confere a pasta bem mais rápido',
    mudancas: [
      'A tela de backup guarda uma lista do que já foi enviado e confere a pasta por ela.',
      'Só a primeira conferência lê as fotos uma a uma. Num teste com 68 fotos guardadas, ela levou 6 segundos e a seguinte, 2.',
    ],
  },
  {
    versao: '1.8.0',
    quando: '2026-10-12T19:32',
    titulo: 'Traga uma pasta inteira de fotos do computador',
    mudancas: [
      '"Backup de uma pasta" lê a pasta que você escolher, com as subpastas. Antes de enviar, mostra quantas fotos vão subir.',
      'Foto que já está no Drive Fotos não sobe de novo, e cada arquivo que fica de fora aparece com o motivo.',
      'Três fotos sobem ao mesmo tempo, e você pode pausar, retomar ou cancelar.',
      'No fim, um relatório para baixar diz o que aconteceu com cada arquivo.',
    ],
  },
  {
    versao: '1.7.0',
    quando: '2026-10-12T17:52',
    titulo: 'Apague várias fotos de uma vez',
    mudancas: [
      'Selecione fotos de dias diferentes e remova todas com uma confirmação e um único commit.',
      'No celular, mantenha o dedo sobre uma foto para começar a seleção.',
      'O botão de cada dia marca ou desmarca todas as fotos daquele dia.',
    ],
  },
  {
    versao: '1.6.0',
    quando: '2026-10-12T16:36',
    titulo: 'Veja o que mudou em cada versão',
    mudancas: [
      'A página "Novidades" lista o que entrou em cada versão, com data e hora.',
      'O rodapé mostra a versão que você está usando e leva para essa página.',
    ],
  },
  {
    versao: '1.5.0',
    quando: '2026-10-12T16:30',
    titulo: 'Mande uma foto para qualquer pessoa com um link',
    mudancas: [
      '"Copiar link", na foto aberta, põe o link na área de transferência com um toque.',
      'Quem recebe abre o link e a foto baixa com o nome certo. A pessoa não precisa de conta, do app nem de token.',
      'O link vale por pouco tempo. Quando vence, a página avisa, e você gera outro.',
      '"Link copiado" aparece no meio da foto e no botão, para confirmar.',
    ],
  },
  {
    versao: '1.4.0',
    quando: '2026-10-12T16:14',
    titulo: 'Enviar várias fotos ficou bem mais rápido',
    mudancas: [
      'O app guarda as fotos em lotes de até dez. Antes guardava uma por vez.',
      'A foto e a miniatura dela sobem ao mesmo tempo.',
      'Num teste com quatro fotos, o envio caiu de 19,9 para 8,5 segundos.',
      'Numa leva, as fotos entram na grade em bloco.',
    ],
  },
  {
    versao: '1.3.0',
    quando: '2026-10-12T16:00',
    titulo: 'Atualize as fotos sem recarregar a página',
    mudancas: [
      'O botão "Atualizar", no topo, relê as fotos na hora e mostra quando foi a última atualização.',
      'Puxar a tela para baixo faz o mesmo, e o conteúdo desce junto com o dedo.',
      'Quando a atualização falha, um aviso diz o motivo e oferece "Tentar de novo".',
      'No celular, o topo cabe em uma linha.',
      'A foto aberta ganhou folga no topo, para a barra de status do iPhone não ficar por cima.',
    ],
  },
  {
    versao: '1.2.0',
    quando: '2026-10-12T15:45',
    titulo: 'Cada foto no dia em que foi tirada',
    mudancas: [
      'A data vem da própria foto (EXIF) ou, na falta dela, do nome do arquivo. Uma imagem de 2015 enviada hoje aparece em 2015.',
      'Quando a foto não traz data nenhuma, o app pergunta o dia, com hoje já preenchido.',
      'A tela "Fotos sem data" junta as que subiram sem data, para acertar depois: um dia para o envio inteiro ou um por foto.',
      'A foto aberta mostra quando foi tirada e quando foi enviada.',
      'O site foi publicado pelo GitHub Pages.',
    ],
  },
  {
    versao: '1.1.0',
    quando: '2026-10-12T15:14',
    titulo: 'O app avisa antes de guardar uma foto repetida',
    mudancas: [
      'Antes de enviar, o app confere se a foto já está guardada, pelo conteúdo e pelo nome.',
      'A foto guardada e a nova aparecem lado a lado, cada uma com o tamanho do arquivo.',
      'Você decide par a par se envia ou se mantém as duas. A cópia sobe como "nome (2)".',
      'A cópia de uma foto idêntica não é enviada de novo nem ocupa espaço novo.',
    ],
  },
  {
    versao: '1.0.0',
    quando: '2026-10-12T14:39',
    titulo: 'Primeira versão completa, com o espaço usado sempre à vista',
    mudancas: [
      'Já dá para entrar, enviar, ver, renomear, baixar e apagar.',
      'Uma pílula no canto mostra o espaço ocupado e o total de fotos.',
      'O app avisa quando o espaço passa de 4 GB.',
      'Ao voltar para a aba, o app confere se algo mudou em outro aparelho.',
      'As margens ficaram maiores em telas largas.',
    ],
  },
  {
    versao: '0.5.0',
    quando: '2026-10-12T14:23',
    titulo: 'Renomeie, baixe e apague sem sair da foto',
    mudancas: [
      'Renomear muda o nome e não mexe no arquivo.',
      'Baixar traz a original com o nome da foto. No celular, abre o compartilhar do sistema.',
      'Apagar pede confirmação e mostra qual foto vai sair.',
    ],
  },
  {
    versao: '0.4.0',
    quando: '2026-10-12T14:09',
    titulo: 'Abra a foto em tela cheia e passe de uma para outra',
    mudancas: [
      'A foto cresce do quadro dela na grade até a tela cheia, com o fundo desfocado.',
      'Para ver a anterior e a próxima, use as setas, o teclado ou deslize o dedo.',
      'Um painel mostra nome, dimensões, tamanho, data e as cores da foto.',
      'Fotos e miniaturas ficam guardadas no aparelho, e por isso abrem sem esperar.',
    ],
  },
  {
    versao: '0.3.0',
    quando: '2026-10-12T13:00',
    titulo: 'Envie fotos tocando ou arrastando',
    mudancas: [
      'Toque na zona de envio ou arraste as fotos para qualquer canto da página.',
      'Uma barra mostra o percentual de cada foto.',
      'A foto que acabou de subir pousa na grade em destaque. Se ela cai fora da tela, um atalho leva até lá.',
      'Só as fotos que falharam ficam na lista, com "Tentar de novo".',
    ],
  },
  {
    versao: '0.2.0',
    quando: '2026-10-12T12:24',
    titulo: 'Suas fotos em uma grade, dia por dia',
    mudancas: [
      'As miniaturas aparecem da mais recente para a mais antiga, agrupadas por dia.',
      'Cada miniatura carrega quando chega perto da tela.',
      'Rodando na própria máquina, o app usa uma base de testes separada.',
    ],
  },
  {
    versao: '0.1.0',
    quando: '2026-10-12T12:12',
    titulo: 'Entre com um token que fica só no seu navegador',
    mudancas: [
      'O login é um token do GitHub.',
      'Token inválido, falta de permissão e repositório ausente têm cada um a sua mensagem.',
      '"Sair" pede confirmação e apaga o token e as fotos guardadas no aparelho.',
    ],
  },
];

export const VERSAO_ATUAL = NOVIDADES[0].versao;
