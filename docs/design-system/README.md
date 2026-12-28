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

## Ícones

Os ícones vêm do Lucide, copiados como SVG no HTML, com a classe `icone`. O de juntar pessoas foi
desenhado para o app, no mesmo traço. A licença está em `lucide-licenca.txt`.

## Como manter

Botão novo ou tipo novo entra nesta tabela e na página no mesmo PR que muda o app.
