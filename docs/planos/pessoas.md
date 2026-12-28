# Pessoas

Reconhece rostos no navegador e reúne as fotos de cada pessoa. Tarefa: #56.

## Como funciona

1. A análise lê a miniatura de cada foto, da mais nova para a mais antiga. O detector é o YuNet
   e o descritor é o SFace, os dois rodando no ONNX Runtime Web dentro de um worker.
2. O motor e os modelos (54 MB) são baixados na primeira análise, em versões fixas. Cada
   arquivo só é usado se o SHA-256 bater com o que está no código.
3. Rostos com menos de 36 px na miniatura são lidos na foto original (ver Rostos pequenos).
4. Os rostos novos são agrupados e comparados com as pessoas que já existem, por períodos de
   quatro anos. Dois rostos da mesma foto nunca viram a mesma pessoa.
5. Quando a semelhança não basta para juntar, a tela pergunta. Pergunta respondida não volta:
   "Pessoas diferentes" guarda o par em `diferente_de`, e "Não sei" guarda em `sem_resposta`.

A API do GitHub aceita 5.000 pedidos por hora, e cada miniatura é um pedido. A análise guarda
500 para o resto do app e espera a hora virar.

## Rostos pequenos

A miniatura tem 400 px no lado menor. Em foto de grupo os rostos ficam com menos de 36 px, e o vetor
deles não serve para reconhecer ninguém. Quando a leitura da miniatura encontra rosto assim, o app
baixa a foto original, reduz para 1200 px no lado menor e lê em pedaços de 640 px. Valem os rostos com
30 px ou mais. A leitura guarda `passe: 2`; foto lida antes disso volta para a fila, e os rostos que
já tinham número continuam com ele.

## Folha na tela principal

A pergunta "É a mesma pessoa?" sobe em uma folha na listagem, no mesmo padrão do SongFrame. Regras:

* aparece depois de 10 segundos de uso, quando a pessoa para de mexer, e no máximo uma vez a cada 4 horas;
* mostra até 3 perguntas, e só as importantes: uma das duas já tem nome, ou as duas aparecem em mais de uma foto;
* não aparece com foto aberta, seleção, envio, menu ou diálogo aberto;
* nenhuma pergunta respondida volta.

A listagem não analisa nada. A tela Pessoas deixa uma fila de até 30 perguntas em `fila-da-folha`, no
IndexedDB, e o código da folha só é baixado na hora de abrir.

## Respostas no repositório

As respostas ficam em `pessoas/respostas.json`, mesmo com a gravação do resto de Pessoas desligada. Cada
uma é um par de rostos (12 caracteres do SHA da foto e a posição do rosto), a resposta (`mesma`,
`diferentes` ou `pular`) e a data. Não há nome nem vetor. O arquivo é lido ao abrir Pessoas ou a folha, só
quando o SHA mudou, e é gravado 10 segundos depois da última resposta. Outro navegador aplica as
respostas quando termina de analisar as fotos.

## Rosto marcado à mão

Na foto aberta, o botão de mais abre um quadro para marcar um rosto que o app não achou e dizer
quem é. O app procura o rosto de novo só dentro do quadro, na foto original. Se achar, guarda o
vetor, e o rosto passa a ajudar a reconhecer a pessoa. Se não achar, o rosto fica na pessoa sem
vetor e não entra nas comparações. Isso só roda se o leitor já estiver baixado no navegador.
A marca fica em `pessoas/pessoas.json`, em `marcados`. Se a análise achar o mesmo rosto depois,
vale a marca.

## Dados

Os rostos são ligados ao SHA da foto. Mudar a data ou o nome da foto não desfaz a ligação.

| Arquivo | Conteúdo |
|---|---|
| `pessoas/resumo.json` | nome, capa e total de fotos de cada pessoa |
| `pessoas/pessoas.json` | pessoas, rostos confirmados e sugeridos, rostos escondidos |
| `pessoas/rostos/AAAA.json` | posição dos rostos em cada foto analisada |
| `pessoas/vetores/AAAA.json` | descrição numérica de cada rosto |

Só os arquivos que mudaram entram no commit. Durante a análise é um commit a cada 500 fotos, e
nas edições é um commit 5 segundos depois da última mudança. Se outro aparelho gravou antes, o
app lê a versão dele e reaplica as mudanças locais por cima.

A gravação no repositório está desligada em `src/acervo-de-pessoas.js`, na constante
`GRAVA_NO_REPOSITORIO`. Enquanto isso, só as respostas vão para o repositório. O resto fica no navegador, e Sair apaga.

## Falta

1. Confirmar e ligar a gravação, primeiro na branch `testes` do repositório de dados.
2. Testar em um celular de verdade.
3. Avaliar domínio próprio.
4. Mostrar pessoas na tela inicial, quando houver nomes.
