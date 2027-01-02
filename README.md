# Drive Fotos

App simples para guardar fotos, sem servidor, sem build e sem dependências.

![Tela Fotos do Drive Fotos, com o botão Buscar, a área de envio, as favoritas e a grade por dia](docs/tela-fotos.jpg)

## Telas

| Buscar | Favoritas |
| --- | --- |
| ![Busca aberta com o resultado de uma pessoa](docs/tela-busca.jpg) | ![Tela Favoritas com três fotos](docs/tela-favoritas.jpg) |

| Foto aberta | Página da pessoa |
| --- | --- |
| ![Foto aberta com o painel de informações](docs/tela-foto-aberta.jpg) | ![Página de uma pessoa com papel de parede e fotos](docs/tela-pessoa.jpg) |

| Fotos sem data | Backup |
| --- | --- |
| ![Fotos sem data, com um campo de data em cada uma](docs/tela-sem-data.jpg) | ![Tela de backup com a escolha de pasta ou arquivos](docs/tela-backup.jpg) |

| Novidades |
| --- |
| ![Lista de versões do app](docs/tela-novidades.jpg) |

## Armazenamento

Este repositório só tem a interface. As fotos ficam em outro repositório, privado, de outra
conta do GitHub, e o app lê e grava nele pela API do GitHub. O plano está em
`docs/planos/plano-inicial.md` e os requisitos em `docs/requisitos.md`.

## Base oficial e base de testes

O repositório de dados tem duas branches:

- `main`: a base oficial. É a que o app usa quando está publicado.
- `testes`: a base de testes. É a que o app usa quando roda em `localhost`, e a tela mostra
  "base de testes" ao lado do nome.

A escolha é pelo endereço da página, em `src/github.js`. O mesmo token serve para as duas.

## Login

Você entra com um token pessoal do GitHub, que fica guardado só no navegador.

1. Na conta dona do repositório de dados, abra Settings > Developer settings > Personal
   access tokens > Fine-grained tokens.
2. Clique em "Generate new token" e dê acesso apenas ao repositório de dados.
3. Em Contents, escolha "Read and write".
4. Copie o token e cole na tela de login do app.

O botão "Sair" apaga o token e as fotos guardadas no navegador.

## Rodar localmente

O app não tem build nem dependências. Na raiz do repositório, rode:

```
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`.

## Mapa das telas

Consulte este mapa antes de planejar uma mudança. Ele diz o que o app já tem e em quais arquivos
olhar. Mudou uma tela, atualize o mapa no mesmo PR.

### Páginas e rotas

| Tela | Endereço | O que dá para fazer | Onde olhar |
| --- | --- | --- | --- |
| Fotos | `index.html` | Enviar, colar ou arrastar fotos. Ver a grade por dia, abrir, selecionar, favoritar e apagar várias. Reenviar de uma vez as que falharam. Sem conexão, mostra um aviso e atualiza sozinha quando ela volta | `src/app.js`, `src/ui.js`, `src/janela-da-grade.js` |
| Favoritas | `#favoritas` | Ver só as favoritas. A faixa com elas também aparece na tela Fotos | `src/app.js`, `src/ui.js` |
| Foto aberta | `?foto=<id>` | Passar, ampliar, favoritar, baixar, copiar link, renomear, girar, apagar, ver dados e marcar rosto | `src/app.js`, `src/ui.js`, `src/gestos.js` |
| Fotos sem data | `#sem-data` | Dar data a uma foto ou a um bloco | `src/app.js`, `src/ui.js` |
| Pessoas | `#pessoas` | Analisar rostos, pausar e ver quem tem nome e quem falta | `src/tela-pessoas.js`, `src/analise-de-rostos.js` |
| É a mesma pessoa? | `#pessoas/duvidas` | Responder por botão, gesto ou tecla, corrigir rostos e desfazer | `src/tela-pessoas.js`, `src/deslize-de-duvida.js` |
| Página da pessoa | `#pessoas/<id>` | Ver as fotos, da mais recente para a mais antiga. Dar nome, trocar rosto, juntar, separar, marcar como principal e escolher papel de parede | `src/tela-pessoas.js`, `src/papel-de-parede.js` |
| Backup de uma pasta | `backup.html` | Enviar pasta, arquivos ou Fototeca, pausar, retomar e baixar relatório | `backup.html`, `src/backup-app.js` |
| Baixar | `baixar.html#u=<link>` | Baixar uma foto por um link temporário, sem entrar no app | `baixar.html`, `src/baixar.js` |
| Novidades | `novidades.html` | Ler o que mudou em cada versão | `src/novidades.js`, `src/novidades.dados.js` |

A busca abre pelo botão Buscar, pela lupa no celular ou por Command+K (Ctrl+K no Windows). Ela leva às
páginas do app, às pessoas com nome e às fotos pelo nome do arquivo.

Para ir a outro ano, role a tela Fotos ou a página de uma pessoa e arraste o botão do ano, na lateral direita.

O menu Mais leva a Pessoas, Backup, Fotos sem data, Novidades, Atalhos de teclado e Sair.

### Janelas e folhas

O HTML de todas fica em `index.html`.

| Janela | `id` | Abre quando | Onde olhar |
| --- | --- | --- | --- |
| Entrar | `login` | Não há token ou ele venceu | `src/ui.js` |
| Sair | `confirmar-sair` | Toca em Sair | `src/ui.js` |
| Renomear | `renomear` | Toca em Renomear na foto aberta | `src/ui.js` |
| Apagar uma | `apagar` | Toca em Apagar na foto aberta. A foto sai na hora, o GitHub grava depois e, se falhar, ela volta | `src/app.js`, `src/ui.js` |
| Apagar várias | `apagar-selecao` | Toca em Apagar com fotos selecionadas. Elas saem na hora, como ao apagar uma | `src/app.js`, `src/ui.js` |
| Fotos repetidas | `repetidas` | Uma foto do envio já está guardada | `src/ui.js` |
| Envio sem data | `sem-data` | Uma foto do envio não traz data | `src/ui.js` |
| Buscar | `busca` | Toca em Buscar ou na lupa, ou usa Command+K | `src/busca.js` |
| Atalhos | `ajuda` | Tecla ? ou menu Mais | `src/atalhos.js` |
| Tutorial | `tutorial` | Primeira vez no computador, ou pela lista de atalhos | `src/atalhos.js` |
| Quem é? | `quem` | Dá nome a uma pessoa ou a um rosto marcado | `src/tela-pessoas.js` |
| Marque o rosto | `marcar` | Adiciona um rosto na foto aberta | `src/marcar-rosto.js` |
| Escolha | `escolha` | Troca rosto, junta, separa ou escolhe papel de parede | `src/tela-pessoas.js` |
| Rostos diferentes | `diferentes` | Vai juntar rostos muito diferentes | `src/tela-pessoas.js` |
| Corrigir rostos | `corrigir` | Toca em Corrigir rostos em uma pergunta | `src/tela-pessoas.js` |
| Pergunta na tela inicial | `folha` | Há dúvida de rosto e a tela Fotos está livre | `src/folha-de-pessoas.js`, `src/convite-de-pessoas.js` |
| Recado | `recado` | Uma ação em Pessoas terminou, quase sempre com Desfazer | `src/tela-pessoas.js` |

### Dados gravados

Tudo isto fica no repositório de dados, na branch da base em uso.

| Caminho | O que guarda | Onde olhar |
| --- | --- | --- |
| `fotos/<ano>/` | Arquivo original | `src/foto.js` |
| `miniaturas/<ano>/` | Imagem pequena da grade | `src/foto.js` |
| `registros/<ano>/` | Nome, data, tamanho e medidas de cada foto | `src/foto.js` |
| `indices/<ano>.json` | Registros do ano reunidos, para abrir rápido | `src/indice.js` |
| `favoritas.json` | Fotos favoritas | `src/app.js` |
| `giros.json` | Quantos graus cada foto foi girada, à mão ou pelo app (`sozinha`). O arquivo original não muda | `src/giros.js` |
| `pessoas/` | Pessoas, rostos, assinaturas, respostas, papéis de parede e fotos para reler | `src/pessoas-arquivos.js` |

### Até onde olhar

1. O app inteiro está nas quatro páginas HTML da raiz e em `src/`. Não há servidor nem build.
2. Toda leitura e gravação do acervo passa por `src/github.js`. A página Baixar lê direto o link que
   recebeu. A análise de rostos baixa os próprios arquivos em `src/trabalhador-de-rostos.js`.
3. O que fica no aparelho está em `src/armazem.js` e, no caso dos rostos, em `src/rostos-guardados.js`.
4. Cores, botões e movimento estão em `src/style.css`, com as regras em `docs/design-system/README.md`.
5. `docs/memoria-no-celular.md` explica por que uma lista longa pode fechar o app no celular e o que evitar.
6. `docs/planos/` guarda o histórico e as decisões. Confira no código antes de tratar um item como pendente.

### Análise de rostos

A análise tem duas etapas, e essa divisão vem antes de qualquer recurso novo.

1. **Primeira, rápida:** lê cada foto uma vez, como ela está. Nada que gire a foto ou leia de novo entra aqui.
2. **Segunda, demorada:** recebe só foto sem rosto, com rosto em dúvida, com rosto pequeno ou em que
   nenhum rosto chega à nitidez 9, sinal de foto que pode estar virada. Lê a foto nas
   quatro posições, procura rostos pequenos no original e deixa em pé a foto deitada. Começa sozinha
   quando a primeira termina. Foto nova que chega no meio dela é lida antes, pela primeira.
3. Depois de um envio, a análise começa sozinha só com as fotos novas, se o leitor já estiver no aparelho.
   O envio sempre vem antes, também o do Backup em outra aba: enquanto ele roda, a análise espera.
4. A página Backup analisa as fotos que enviou, na própria tela, assim que o envio termina. Se ela fechar
   antes do fim, o app continua ao abrir. Se faltar o leitor no aparelho, ela o baixa sozinha.
5. Ao abrir Pessoas, o app lê sozinho toda foto que nunca foi lida, como as que vieram do Backup ou de outro
   aparelho. Antes ele confere o repositório, para não ler de novo o que outro aparelho já leu. Se o leitor
   não estiver no aparelho, espera o botão "Analisar agora".
6. As fotos que esperam a segunda e as que falharam ficam em `pessoas/fotos-para-reler.json`, com o motivo.
   A segunda pode continuar em outro aparelho. A foto sai do arquivo quando a leitura termina ou quando é
   apagada. Esse arquivo sobe sempre antes das leituras; na ordem contrária, outro aparelho acharia que a foto terminou.
   Foto que falhou só volta pelo botão "Tentar de novo".
7. Se o app fechar ou a rede cair, a análise retoma sozinha em Pessoas, na etapa e na foto em que parou.
   Se a pessoa pausar, ela só volta pelo botão "Continuar análise".
8. A escolha do que vai para a segunda está em `motivoDaSegunda`, em `src/analise-de-rostos.js`.

### O que o app ainda não faz

1. Girar sozinho uma foto deitada em que nenhum rosto aparece bem. Para essas, use o botão Girar.
2. Mudar a data de uma foto que já tem data.
3. Guardar fotos apagadas em uma lixeira.
4. Enviar vídeo, HEIC ou arquivo acima de 25 MB.
5. Copiar o acervo para fora do GitHub. A página Backup envia fotos para o repositório.
6. Baixar ou copiar o link da foto já girada. Os dois entregam o arquivo original.
7. Girar o quadro de marcar rosto.

## Estrutura

```
index.html
manifest.webmanifest
icones/
src/style.css
src/app.js       estado, regras e eventos
src/github.js    leitura e gravação via API do GitHub
src/foto.js      id, miniatura e registro de cada foto
src/armazem.js   o que fica guardado no aparelho, para abrir sem esperar a rede
src/ui.js        telas
src/giros.js     giro de cada foto, em giros.json
src/posicao-das-fotos.js decide pelos rostos se uma foto está deitada
src/imagem.js    abre a imagem antes de mostrar, com quadro tracejado se falhar
src/atalhos.js   atalhos de teclado, lista de atalhos e tutorial
src/janela-da-grade.js   monta só as fotos perto da tela e, no celular, encurta a página
src/volta-ao-inicio.js   reconhece o toque no topo e leva ao início
src/percurso.js          diz o ano e o mês de cada ponto da lista, para o botão, o desenho e o teclado
src/barra-de-anos.js     botão do ano, na lateral de Fotos e da página da pessoa
src/viagem-no-tempo.js   desenho que aparece ao arrastar o botão do ano

src/tela-pessoas.js            tela Pessoas
src/roda-de-rostos.js          carregamento da tela Pessoas
src/marcar-rosto.js            quadro para marcar um rosto na foto
src/folha-de-pessoas.js        pergunta em folha na tela principal
src/troca-de-duvida.js        efeito de juntar e trocar os rostos da pergunta
src/deslize-de-duvida.js      responder às perguntas de rosto deslizando
src/convite-de-pessoas.js      quando a folha aparece
src/arquivo-do-repositorio.js  guarda pequenas escolhas em um arquivo do repositório de dados
src/respostas.js               respostas, em pessoas/respostas.json
src/papeis-de-parede.js        papéis de parede, em pessoas/papeis-de-parede.json
src/fotos-para-reler.js        fotos para a segunda análise e as que falharam, em pessoas/fotos-para-reler.json
src/analise-do-backup.js       análise das fotos novas na página Backup
src/enviadas-pelo-backup.js    fotos do Backup que ainda esperam a análise, neste navegador
src/lista-de-fotos.js          monta a lista de fotos a partir da árvore do repositório
src/vez-do-envio.js            faz a análise esperar o envio do Backup
src/papel-de-parede.js         faixa do papel de parede na página da pessoa
src/pessoas.js                 regras para agrupar, juntar, separar e perguntar
src/janela-de-rostinhos.js     lista de fotos da página da pessoa, dividida por ano
src/aos-poucos.js              divide contas longas para a tela não travar
src/acervo-de-pessoas.js       dados de pessoas em memória, no navegador e no repositório
src/pessoas-arquivos.js        formato dos arquivos de pessoas
src/rostos-guardados.js        rostos guardados no navegador
src/analise-de-rostos.js       fila da análise, com pausa e espera
src/leitor-de-rostos.js        conversa com o trabalhador
src/trabalhador-de-rostos.js   acha e descreve os rostos, fora da tela
src/rosto.js                   contas da detecção e da comparação
```

## Design system

O design system sai de `docs/design-system/README.md`: botões, posições, folhas no celular e ícones.
Mudou o app, atualiza lá no mesmo PR. Com o app rodando
localmente, a página com exemplos abre em `http://localhost:8000/docs/design-system/`.

## Estado

Já dá para entrar com o token, enviar e organizar fotos por dia, abrir em tela cheia,
renomear, baixar e apagar.

Para apagar mais de uma foto, toque em **Selecionar** acima da grade, marque as fotos e toque
em **Apagar** na barra inferior. No celular, também dá para manter o dedo sobre uma foto para
iniciar a seleção. A caixa ao lado do título de cada dia marca ou desmarca todas as fotos
daquele dia. A remoção exige confirmação e grava todas as exclusões em um único commit.

No computador, as setas andam pela grade e pela foto aberta, e a tecla ? mostra todos os
atalhos. Favoritar e baixar pedem Shift (Shift+F e Shift+D) para não disparar sem querer. Na
primeira vez, um tutorial curto mostra os principais.

As fotos apagadas deixam de aparecer no app, mas continuam no histórico do repositório e
ocupam espaço. A seleção em massa não oferece uma opção para marcar o acervo inteiro.
