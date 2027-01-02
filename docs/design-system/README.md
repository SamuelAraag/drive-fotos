# Design system do Drive Fotos

Referência visual do app. Comece por aqui antes de criar ou mudar um botão. Para ver, rode o app
localmente e abra `/docs/design-system/`.

A página compara o antes e o depois da tela de uma pessoa. O Depois usa `src/style.css`, então
acompanha o app. O Antes é uma cópia do CSS antigo, em `antes.css`.

## Botões

| Tipo | Classe | Quando usar |
| --- | --- | --- |
| Principal | `botao--primario` | A ação mais importante. No máximo um por tela |
| Apoio | `botao--secundario` | Ações que ajudam, com ícone quando facilita reconhecer |
| Navegação | `botao--fantasma` | Voltar, atualizar, cancelar e abrir menus |
| Só ícone | `botao--fantasma botao--so-icone` | Lápis e três pontos. Exige `aria-label` e `title` |
| Perigo | `botao--perigo` | Só para apagar e sair |

## Posição

1. Na tela, as ações ficam à direita, com a principal depois das de apoio.
2. Os três pontos ficam na ponta direita, depois da principal.
3. Em diálogo e folha, a principal fica à esquerda e Cancelar à direita.
4. No celular, Atualizar e Mais mostram só o ícone (`botao--encolhe`).

## Folha no celular

Até 560 px de largura, uma ação abre em folha: sobe da base, ocupa a largura toda e acompanha o
teclado. Acima disso, continua como diálogo no centro ou menu ao lado do botão.

| Peça | Classe | Onde já vale |
| --- | --- | --- |
| Diálogo | `dialogo dialogo--folha` | Nome, trocar rosto, juntar, aviso de rostos diferentes, separar e papel de parede, na página da pessoa |
| Menu | `mais mais--folha` | Três pontos e papel de parede, na página da pessoa |

As outras telas ainda usam o diálogo comum. A troca nelas vem depois.

## Buscar

1. No computador, o botão `buscar` fica no centro do topo e mostra as teclas. A janela `busca` abre no
   centro, com até 600 px de largura.
2. Abaixo de 900 px, a classe `lupa` põe o botão no canto de baixo, à direita, no lugar do botão de
   voltar ao início. A busca ocupa a tela toda, com Cancelar ao lado do campo.
3. Sem texto, aparecem as pessoas com mais fotos e três páginas. O nome do arquivo entra na busca a
   partir de 3 letras, com até 5 fotos.
4. Setas escolhem, Enter abre e Esc fecha. Ao fechar, o campo perde o foco.
5. Os nomes das fotos vêm de `indices/`. A busca não lê os registros um a um.
6. Em um aparelho sem pessoas guardadas, a busca lê o que já está no GitHub, como a tela Pessoas faz.
7. No computador, a janela nasce do botão `buscar` e volta para ele ao fechar. A abertura leva 440 ms.
8. Os resultados não mostram quantidade de fotos nem data.

## Lista de fotos

1. `src/janela-da-grade.js` divide os dias em blocos e monta só os que estão a até 1.500 px da tela. Os
   outros viram espaço vazio com a altura calculada. Um bloco montado sai quando fica a mais de 3.000 px.
2. A conta lê da tela a largura, os espaços, as colunas e o tamanho do título do dia. Ao mudar
   o CSS de `dias`, `bloco`, `dia` ou `grade`, confira se as fotos continuam no mesmo lugar depois de rolar.
3. O bloco com o foco do teclado não é desmontado.
4. Ao mudar a lista, como na volta de Favoritas, no máximo cerca de 400 fotos já montadas são mantidas.
5. Com toque, a página tem cerca de 600 fotos por vez. Um dia grande é dividido em partes, e a faixa pode
   começar no meio dele, com o título repetido no começo. Essa faixa anda quando a rolagem para. O motivo está em `docs/memoria-no-celular.md`. Com mouse, a lista fica inteira.
6. Fora do começo da lista, a tela recebe a classe `longe-do-inicio`, que esconde o envio e as Favoritas.
   Na página da pessoa, a classe esconde o papel de parede e o cabeçalho.
7. Ao abrir uma foto fora da faixa, a lista troca de faixa por trás dela. Ao fechar, a foto está na tela.
8. Tocar no topo da tela ou no nome do app leva às fotos mais recentes. A página vai direto, e só o que
   aparece na tela entra com animação.
9. A página de uma pessoa usa a mesma lista, dividida por ano, com `src/janela-de-rostinhos.js`.

## Barra de anos

1. A classe `barra-de-anos` fica na lateral direita da tela Fotos e da página de uma pessoa. Ela aparece ao rolar e some depois de
   2 segundos. Listas com menos de 12 telas não têm a barra.
2. `src/percurso.js` é o único lugar que calcula o ano e o mês de cada ponto. O botão, o desenho e o
   teclado só mostram o que ele responde. O ponto de leitura começa no alto da tela e desce até a base
   conforme a lista avança, para o último ano sempre poder ser escolhido. Arrastar percorre a lista inteira, mesmo com a faixa de
   600 fotos. Ao soltar, a lista abre no ponto escolhido.
3. Durante o arraste, `src/viagem-no-tempo.js` desenha uma estrada com o ano mais recente no horizonte. A
   cor vai de azul, nas fotos recentes, a âmbar, nas antigas. O desenho é um `canvas` do tamanho da tela.
   O ano escolhido fica em branco, e o último para no centro.
4. No teclado, as setas trocam de ano, Home vai ao começo e End ao fim.
5. Com movimento reduzido, os anos trocam sem deslizar.
6. A barra do navegador continua visível. No celular, ela percorre só as fotos da faixa.

## Aviso

A classe `alerta`, junto de `dialogo dialogo--folha`, pede atenção antes de uma ação que costuma ser engano.

1. O sinal de atenção vem no topo, em âmbar (`--atencao`), acima do título. Tudo fica centralizado.
2. O texto é uma frase curta com o motivo. O que a imagem já mostra não vira texto.
3. O botão principal é o seguro, à esquerda, e recebe o foco. Seguir mesmo assim fica à direita, só com
   borda, para parecer botão sem chamar mais que o seguro.
4. Usa `role="alertdialog"`. Hoje vale para juntar rostos muito diferentes, com o sinal de diferente entre os dois.

## Entrada das telas

1. Toda tela entra em 200 ms, com opacidade e subindo 12 px. Não há ícone girando nessa troca.
2. A foto que ainda não carregou mostra um bloco com a classe `brilho`. A foto entra com opacidade.
   Quando a `img` já está na tela antes do arquivo, ela usa a classe `miniatura` e as funções de
   `src/imagem.js`. O endereço só entra depois que o arquivo abre. Se falhar, fica o quadro tracejado.
3. Da foto aberta para a página da pessoa, o rosto tocado cresce no centro até quase encher a tela,
   enquanto a foto desfoca e escurece até o preto. A troca de tela acontece no escuro. Depois o preto
   sai e o rosto vai para o lugar dele no topo. Leva cerca de 1,4 s. O rosto grande é recortado da
   foto original. Os quatro primeiros são preparados com a foto aberta, menos na economia de dados.
4. Com movimento reduzido, nada disso anima.

## Girar a foto aberta

1. Cada toque em Girar vira a foto 90° no sentido horário, em 360 ms. O botão não sai do lugar.
2. O giro é salvo sozinho 0,8 s depois do último toque. Toques seguidos viram uma gravação só.
3. "Salvando..." e "Salvo" aparecem ao lado da posição da foto. Se falhar, um aviso diz que o app tenta
   de novo em 1 minuto, e a foto continua girada.
4. As imagens usam o atributo `data-giro`. O arquivo original não muda.
5. Com movimento reduzido, a foto troca de posição sem animação.

## Fotos deitadas

1. O app gira uma foto quando um rosto aparece bem em uma só posição. A regra está em
   `src/posicao-das-fotos.js`: força 9 ou mais, e 1,5 vez a força da segunda melhor posição.
2. Foto girada ou desfeita à mão nunca muda sozinha. O giro 0 fica guardado em `giros.json` para isso.
   Ao apagar a foto, o giro sai junto, se não houver outra cópia do arquivo. Foto reenviada começa sem giro.
3. O giro é decidido só na segunda análise, com as quatro posições que ela já lê. A primeira lê cada foto
   uma vez, como ela está, e não recebe trabalho extra. As duas etapas estão no README, em "Análise de rostos".
4. O andamento no topo, `analise-global`, some na lista de Pessoas, onde o cartão já mostra o mesmo.
   Nas outras telas ele continua e leva de volta a Pessoas.
5. O cartão da análise mostra as fotos giradas que ainda esperam essa resposta.
6. Ao abrir a foto girada, o `recado` pergunta: Desfazer ou Manter. Ele não some sozinho e volta a cada
   abertura até ter resposta. A resposta fica em `giros.json` e vale em todos os aparelhos.
7. Quem aparece deitado em uma foto em pé pode ser confundido com foto deitada.
8. O recorte do rosto já nasce em pé, sem `data-giro`. Ele usa a posição lida na segunda análise, guardada
   com o rosto em `pessoas/rostos/`. Rosto sem essa posição segue o giro da foto.

## Juntar com outra

1. Ao digitar o nome, a primeira pessoa da lista fica marcada. O que foi marcado à mão continua marcado.
2. Tocar em outra pessoa troca a marcação automática. Enter confirma.
3. Depois de juntar uma pessoa sem nome, a tela volta para a lista, na mesma altura.

## Papel de parede

A classe `faixa` põe uma foto no topo da página da pessoa, de ponta a ponta da tela.

1. Voltar fica à esquerda e Papel de parede à direita, por cima da foto, com fundo escuro para
   dar leitura em qualquer imagem.
2. O rosto da pessoa entra um pouco na faixa, sem moldura em volta, e a base da foto fica reta. Nome e ações ficam sempre abaixo dela.
3. O ajuste de posição acontece na própria faixa, com arraste, botões ou setas do teclado.
4. Remover não pede confirmação, porque o recado tem Desfazer.
5. Sem papel de parede escolhido, a faixa usa a foto do rosto e acompanha a troca de rosto. Esse padrão
   não é gravado e não mostra Remover.
6. A faixa segue o giro da foto, escolhida ou padrão. Se a foto girar depois, a posição volta para o rosto.

## Pessoa principal

A classe `coroa` põe o selo no canto do rosto. Na lista, use também `coroa--cartao`.

1. Só uma pessoa tem o selo. Marcar outra passa o selo para ela, com Desfazer.
2. Na página da pessoa, "Pessoa principal" aparece escrito abaixo do nome. A coroa sozinha só vale na lista.
3. Enquanto ninguém tem o selo, a página de quem tem nome mostra Marcar como principal. Depois, a troca
   fica nos três pontos.
4. O campo `principal` fica em `pessoas/pessoas.json`, no repositório das fotos.

## Ícones

Os ícones vêm do Lucide, copiados como SVG no HTML, com a classe `icone`. O de juntar pessoas foi
desenhado para o app, no mesmo traço. A licença está em `lucide-licenca.txt`.

## Como manter

Botão novo ou tipo novo entra nesta tabela e na página no mesmo PR que muda o app.

## Troca de pergunta

Na folha da tela inicial, a resposta "Mesma pessoa" leva os dois rostos para o centro, e o segundo se
desfaz no primeiro. O que saiu continua fora da tela até a próxima pergunta estar pronta, com os rostos
já carregados. Se passar de 350 ms, ondas saem do rosto e o texto diz "Juntando os rostos...". Nas outras
respostas, a espera mostra dois quadros vagos. Com movimento reduzido, só o texto muda. O código fica em
`src/troca-de-duvida.js`.

## Responder por gesto

Em "É a mesma pessoa?", os dois rostos ficam numa carta, que anda inteira com o dedo. Um selo mostra a
resposta durante o gesto. As respostas vão para `pessoas/respostas.json`, e os nomes para
`pessoas/pessoas.json`.

1. Para a direita é a mesma pessoa, para a esquerda são pessoas diferentes e para cima é Não sei. Os
   botões ficam na posição do gesto e mostram a seta. As setas do teclado também respondem, e Ctrl+Z desfaz.
2. Para cima, a resposta só vale depois de 112 px. Um movimento curto, mesmo rápido, volta ao lugar.
3. O número de perguntas fica abaixo do título, e Desfazer fica à direita dos dois. Abaixo de 360 px,
   Desfazer mostra só o ícone. Ele volta até dez ações, uma por toque.
4. O resultado de cada resposta aparece na linha de dica, acima dos rostos, sem recado por cima dos botões.
5. Título, carta e botões usam a mesma largura, de até 460 px.
6. No celular em tela de até 700 px de altura, as miniaturas da carta somem para as respostas caberem
   sem rolar.
7. Quem não tem nome aparece com lápis, na classe `duvida__nomear`. Tocar no nome abre a folha "Quem é?".
   Um nome novo, ou o de outra pessoa que já existe, responde Diferentes e segue para a próxima
   pergunta. O nome da pessoa ao lado junta as duas. Desfazer volta o nome e a resposta de uma vez.
8. Corrigir rostos abre em folha, na classe `corrigir`, por cima da pergunta. Fecha em Pronto, no Voltar
   do aparelho ou arrastando o topo para baixo. No computador, é um diálogo no centro.
9. Quando as perguntas acabam, a tela mostra um cartão de concluído, na classe `duvida__fim`: rostos de quem
   apareceu com um selo verde, fotos que cada pessoa ganhou e total de cada resposta. "Todos os rostos já
   foram identificados" só aparece quando ninguém está sem nome; antes disso, o título é "Tudo resolvido".
   Os botões são Voltar para Pessoas, Desfazer última e Ver fotos. Sair e voltar mostra o mesmo
   cartão. A contagem recomeça na próxima leva de perguntas.
10. Se os rostos forem muito diferentes, "Mesma pessoa" abre o mesmo aviso de Juntar com outra. A carta
    volta ao lugar enquanto o aviso está aberto. Voltar mantém a pergunta, sem gravar resposta. Juntar
    mesmo assim grava e segue para a próxima.

O código do gesto fica em `src/deslize-de-duvida.js`.

## Buscar os rostos

Quando o navegador ainda não tem ninguém guardado, Pessoas mostra um cartão `duvida__fim carrega` até o
GitHub responder.

1. O cartão aparece depois de 350 ms. Se a busca terminar antes, ele não aparece.
2. Seis rostos giram em volta do ano que está sendo lido. O anel, os rostos azuis e o placar seguem os
   arquivos já baixados, um por ano.
3. Depois de 10 segundos, a dica diz "A conexão está lenta."
4. No fim, os rostos se empilham no centro e o último vira o selo verde. As pessoas saem do selo e vão
   para o lugar delas na lista.
5. Se a busca falhar, o cartão diz que os cadastros continuam salvos. "Tentar de novo" aproveita os anos
   já baixados.
6. "Nenhuma pessoa ainda" e o quadro da análise só aparecem depois da resposta do GitHub.
7. Quem já tem pessoas guardadas vê a lista na hora. "Atualizando..." aparece ao lado do título se a
   conferência passar de 400 ms.
8. Com movimento reduzido, a roda fica parada e a lista troca sem animação.

O check se desenha da perna menor para a maior, aqui e no cartão de concluído das dúvidas. O código fica em
`src/roda-de-rostos.js`.
