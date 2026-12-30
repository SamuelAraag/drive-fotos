# Drive Fotos

App simples para guardar fotos, no mesmo molde do `beba-agua`: sem servidor, sem
build e sem dependências.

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
src/atalhos.js   atalhos de teclado, lista de atalhos e tutorial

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
src/papel-de-parede.js         faixa do papel de parede na página da pessoa
src/pessoas.js                 regras para agrupar, juntar, separar e perguntar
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
