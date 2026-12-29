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
5. Quando a semelhança não basta para juntar, a tela pergunta, só se uma das duas pessoas já tem nome. Pergunta respondida não volta:
   "Pessoas diferentes" guarda o par em `diferente_de`, e "Não sei" guarda em `sem_resposta`.
6. Ao juntar pelo nome repetido ou por "Juntar com outra", o app compara as assinaturas antes. Abaixo de
   0,35 de semelhança, mostra os rostos e pede confirmação. "Voltar" reabre a tela anterior sem juntar.
   Uma idade pode ligar as outras: se a criança parece com o adolescente e ele com o adulto, não há aviso.
   Quem não tem assinatura junta sem aviso, porque não há o que comparar.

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
* mostra até 3 perguntas, sempre com uma pessoa que já tem nome;
* não aparece com foto aberta, seleção, envio, menu ou diálogo aberto;
* nenhuma pergunta respondida volta.

A listagem não analisa nada. A tela Pessoas deixa uma fila de até 30 perguntas em `fila-da-folha`, no
IndexedDB, e o código da folha só é baixado na hora de abrir.

## Respostas no repositório

As respostas ficam em `pessoas/respostas.json`. Cada uma é um par de rostos (12 caracteres do SHA da
foto e a posição do rosto), a resposta (`mesma`, `diferentes` ou `pular`) e a data. Não há nome nem
vetor. O arquivo é lido ao abrir Pessoas ou a folha, só quando o SHA mudou, e é gravado 10 segundos
depois da última resposta. Outro navegador aplica as respostas ao abrir Pessoas.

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
| `pessoas/pessoas.json` | pessoas, rostos confirmados e sugeridos, rostos escondidos e marcados à mão |
| `pessoas/rostos/AAAA.json` | posição dos rostos em cada foto analisada |
| `pessoas/assinaturas/AAAA.json` | assinatura (vetor) de cada rosto, na mesma ordem de `rostos` |

O vetor, que é a descrição numérica do rosto, fica no repositório de dados, que é privado. Decisão de
2026-12-28: antes ele ficava só no navegador que analisou, e cada aparelho novo precisava ler tudo de novo.
O repositório de dados não pode ficar público, e nenhum vetor entra neste repositório.

Na assinatura, `null` é rosto em que a leitura não achou o que descrever, e texto vazio é rosto que ainda
falta ler. As assinaturas ficam em arquivos separados para uma versão antiga do app, aberta em outro
aparelho, não apagar nada ao gravar as posições.

Grava quando alguém muda alguma coisa em Pessoas, quando a análise para ou termina, e ao abrir Pessoas se
este navegador tiver leitura ou assinatura que falta no repositório. Vale também para foto sem ninguém. É um commit 5 segundos depois, só com os
arquivos que mudaram. Se outro aparelho gravou antes, o
app lê a versão dele e reaplica as mudanças locais por cima.

Outro aparelho mostra as pessoas e reconhece gente em fotos novas sem analisar nada, porque a posição e a
assinatura dos rostos vêm dos arquivos. Se faltar alguma assinatura, a tela avisa, e nenhum rosto novo é
agrupado até ela chegar.

A ordem dos rostos em uma foto pode mudar de um aparelho para outro. Ao ler o arquivo, o app compara as
posições e acerta os ids locais.

A tela confere o repositório ao abrir Pessoas, ao voltar para a aba e ao trocar de página, no máximo uma
vez a cada 10 segundos.

## Papel de parede

O escolhido fica em `pessoas/papeis-de-parede.json`, ligado ao rosto da pessoa naquela foto. O último
arquivo lido também fica no navegador, para aparecer na hora ao recarregar.

Sem escolha, a faixa usa a foto do rosto, e nada é gravado. Se a foto escolhida for apagada, a faixa volta
para a foto do rosto e a referência sai do arquivo, mesmo quando a foto foi apagada em outro aparelho. Se
a foto do rosto também sair, o app escolhe outro rosto da pessoa.

## Falta

1. Avaliar domínio próprio.
2. Mostrar pessoas na tela inicial, quando houver nomes.
