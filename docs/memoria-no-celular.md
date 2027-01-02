# Memória no celular

No iPhone, uma página que usa memória demais é fechada pelo sistema. A tela recarrega sozinha
ou o Safari desiste dela. O Mac não reproduz o problema: com 16 mil fotos simuladas, a mesma
rolagem usa menos de 200 MB no motor do Safari do computador.

## O que aconteceu

Em 1º de janeiro de 2027, num iPhone com iOS 27.3.1, a tela Fotos fechava quando a pessoa
tocava no topo da tela para voltar ao início da lista.

| Hora | Memória da página | Situação |
|---|---|---|
| 15:47 a 16:56 | 3,6 a 4,1 GB | antes do limite de percurso |
| 17:02 | 1,5 GB no aviso, 1,8 GB ao fechar | já com a primeira versão do limite |

O sistema avisa a página em 1.536 MB e pode fechá-la logo depois. No registro das 17:02, só
126 MB eram código, dados e fotos abertas. O resto, perto de 1,4 GB, não aparece nas
categorias comuns de memória. A explicação mais provável são as superfícies de desenho, que
guardam a página já pintada.

A lista tem centenas de milhares de pixels de altura. O toque no topo faz o iPhone percorrer
tudo em cerca de um segundo, e cada trecho é pintado no caminho.

## Onde pode acontecer de novo

Qualquer tela com página muito alta está sujeita: Fotos, a página de uma pessoa, Pessoas,
Fotos sem data, Favoritas e resultados de busca. Outros celulares também têm limite, e ele
muda conforme o aparelho. Não medimos em Android.

## Regras

1. Nunca animar um elemento que contém a lista. Usar `animarOQueAparece`, de
   `src/volta-ao-inicio.js`, que anima só os pedaços visíveis.
2. Não repetir animação em cada item da lista no celular. Com 60 fotos carregando, o brilho
   levou de 7 para 66 superfícies no motor do Safari do computador.
3. Evitar `will-change`, `filter`, `backdrop-filter` e `transform` permanente em itens de
   lista.
4. A página precisa ser curta. Montar só o que está perto da tela não basta, porque a altura
   continua a mesma. No celular, a tela Fotos e a página de uma pessoa têm cerca de 600 fotos
   por vez (`src/janela-da-grade.js`). Essa faixa anda quando a rolagem para. Para ir a uma foto
   fora dela, trocar a faixa com `trazerFoto` antes de rolar.
5. O limite conta fotos. Um dia ou ano com mais de 90 fotos é dividido em partes de cerca de 60
   por `partirGrupos`, e a faixa pode começar no meio dele. O título aparece na primeira parte
   e no começo da faixa.
6. Lista longa nova usa `criarJanela`. Rolagem suave do próprio app até um item distante
   percorre tudo. Nesse caso, saltar.
7. Não esconder a barra de rolagem com `scrollbar-width` na página. No iPhone, ela não voltou ao
   sair da tela Fotos.
8. Endereço criado com `URL.createObjectURL` precisa ser descartado quando a foto sai da tela,
   mesmo se ela ainda estava baixando.
9. O Safari não informa à página quanta memória ela usa. Um limite precisa contar outra coisa,
   como a distância percorrida.
10. O toque no topo não gera evento de toque na página. `src/volta-ao-inicio.js` só o aceita quando a
    lista estava parada e ninguém encostou na tela. Não tentar reconhecê-lo durante o embalo do
    dedo: no iPhone, rolagens fortes andaram 20 mil pixels em 2 segundos, e a tela engasga até 0,3 s
    ao montar fotos.
11. Parada quer dizer posição igual por cerca de 0,4 s, sem atraso entre as conferências. A faixa
    também só troca nessa hora. No meio do embalo, o iPhone segue a posição antiga e a tela pula
    centenas de fotos.
12. Não usar `scrollbar-width: none` na página inteira. O Safari do iPhone desliga a barra naquela aba
    e não a liga de novo, nem quando a regra sai ou a página recarrega. Só uma aba nova resolve.
13. No celular, `scrollY` vale só dentro da faixa. Para guardar um lugar, guardar a foto e a altura
    dela na tela. Para ir ao começo da lista, chamar `voltarAoInicio` ou `irAoInicio` da janela;
    `scrollTo(0, 0)` sozinho para no começo da faixa.

## Como testar

Testar num iPhone de verdade, com a base cheia, e repetir pelo menos cinco vezes:

1. Ir até uma foto antiga e tocar no topo da tela.
2. Rolar com o dedo e tocar no topo antes de a rolagem parar.
3. Arrastar o botão do ano até o final, até o meio e de volta. Repetir na página da pessoa com
   mais fotos.
4. Rolar rápido para cima e para baixo. A tela não pode pular sozinha para o início.

Passar no computador não prova que o problema acabou.

## Como ler os registros do iPhone

Com o aparelho no cabo e desbloqueado. A opção `-k` copia sem apagar do aparelho.

```sh
idevicecrashreport -k -f JetsamEvent pasta-de-destino
idevicesyslog archive historico.tar --start-time $(date -v-10M +%s)
mkdir historico.logarchive && tar -xf historico.tar -C historico.logarchive
log show historico.logarchive --info --predicate 'eventMessage CONTAINS "memorystatus" OR category == "MemoryPressure"'
```

Nos arquivos `JetsamEvent`, procurar `com.apple.WebKit.WebContent` e multiplicar `rpages` por
`pageSize`. No histórico, `phys_footprint_mb` é a memória total e `internal_mb` é a parte
comum. Uma diferença grande entre as duas aponta para superfícies de desenho.

Nem toda queda gera `JetsamEvent`. A das 17:02 só apareceu no histórico. Esses arquivos têm
dados do aparelho: não publicar nem guardar no repositório.

## Estado

Na tela Fotos, a lista curta foi testada no iPhone com 8 toques no topo, sem queda e sem aviso
de memória. Com a lista inteira, foram 2 quedas em 2 toques no mesmo dia. Em outro teste, com
8 toques no topo e a página de uma pessoa, também não houve queda nem aviso crítico. O pico de memória
ao arrastar a barra de anos ainda não foi medido. As tarefas
são a #85 e a #86.
