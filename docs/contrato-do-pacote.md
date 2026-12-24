# Contrato do pacote de front da família

> O que o pacote entrega, o que o plugin fornece, e o que **não** se negocia por
> plugin. Decisões fechadas em 05–06/09/2026; issues `V3RCore-Code#35`
> (componente de navegação da família), `#25` (posição, nome e ícone da entrada
> no menu) e `#26` (a biblioteca não distribui peça de interface).

## 1. A divisão

**A biblioteca fixa geometria, comportamento e fonte. O plugin fornece a cor e o
conteúdo.**

Os números são do pacote justamente porque são o que faz produtos diferentes
parecerem a mesma casa — plugin escolhendo a própria altura dissolve a família
mesmo com todos usando a peça. A cor de destaque é do produto porque ela é
deliberadamente diferente em cada um.

## 2. A régua de tamanhos — densidade "confortável"

| Elemento | Altura | Fonte |
| --- | --- | --- |
| Cabeçalho | 64px | título 18px, versão 12px, ações 13px |
| Barra de grupos | 40px | 14px |
| Barra de abas do grupo ativo | 36px | 13px |
| **Total antes do conteúdo** | **140px** | |

Espaçamento entre itens: 24px na barra de grupos, 20px na de abas. Estado ativo:
traço de 2px na base do item, na cor de destaque. Logo com **40px de altura**
(largura livre, teto para marca muito comprida), divisor vertical de 1px por 40px.
Largura cheia, colada ao topo — **não** cartão centralizado.

Descartadas: compacta (118px) e ampla (168px). A ampla consome mais de um quarto
da altura útil somada à barra do WordPress, e os produtos da casa são cadastros e
listas, onde a altura faz falta.

### Cabeçalho estreito (a partir da v0.7.0)

Abaixo de 600px de largura, o cabeçalho quebra em duas linhas — a marca (logo +
divisor + título/versão) numa linha, as ações (manual, feedback) na linha
seguinte — em vez de manter os 64px de uma linha só. Medido no V3RLGPD em
375px (`V3RCore-Code#43`): com os dois grupos disputando uma única linha,
`.v3r-header__logo` e `.v3r-header__actions` não cedem espaço (`flex-shrink:
0`), e quem encolhe até desaparecer é `.v3r-header__titles` — o botão de ação
chega a cobrir o fim do logo. Em 768px e acima, nada muda: 64px, uma linha,
igual a antes desta versão.

**Título quebra em vez de truncar dentro deste bloco (a partir da v0.7.2).**
Mesmo com a marca já na própria linha, um logo largo (~170px) ainda deixa
pouco espaço para `.v3r-header__titles` — e a regra de base de
`.v3r-header__title` (`white-space: nowrap` + `text-overflow: ellipsis`,
pensada para a linha única do cabeçalho largo) truncava o título mesmo
quando ele cabia em duas linhas. Medido no RIT360 Premiado em 375px: com
logo de ~170px e título "Configurações da Organização", o título saía
truncado (`scrollWidth` 258 × `clientWidth` 148, uma linha de ~22px).
Dentro de `@media (max-width: 600px)` o título agora quebra em linha
(`white-space: normal`, `overflow-wrap: break-word` para não vazar quando
uma palavra isolada excede o espaço disponível) em vez de truncar — o mesmo
título passa a ocupar duas linhas (~43px) com o texto inteiro visível, e a
versão, abaixo dele na mesma coluna, continua visível. Em 768px e acima
nada muda: a regra de base (nowrap/ellipsis, linha única) segue valendo.

## 3. Tipografia

**Exo 2**, embarcada no pacote (`assets/fonts/exo2-variable-latin.woff2`, fonte
variável, latin + latin-ext).

### A fonte é arquivo, não base64 (a partir da v0.9.0, V3RCore-Code#48)

Até a v0.8.0 a fonte (~55KB) ia embutida em base64 no CSS do pacote, e cada
folha de cada bundle que importava o pacote carregava a própria cópia: medido no
V3REvent, cada folha passou de ~7 kB para ~65 kB gzip. A partir da v0.9.0 o CSS
publicado (`dist/v3r-front.css`) referencia a fonte por **caminho relativo**
(`url(./assets/exo2-variable-latin.woff2)`) e o arquivo viaja em
`dist/assets/`. O build do **consumidor** resolve esse caminho, **copia a fonte
para o `dist` dele** e reescreve a `url()` — nenhum plugin depende de arquivo
servido por outro (o isolamento da fronteira com a v3r-core, ver `README.md`).
O nome do arquivo leva o hash do conteúdo, então painel e site do mesmo plugin
que saiam na mesma pasta `dist` compartilham o arquivo no cache do navegador; o CSS volta ao tamanho das regras (medido no fixture do
`verify-consumers`: 78 KB com a fonte embutida → 6,6 KB).

⚠️ **O consumidor precisa de `base: './'` no Vite.** Com a `base` padrão (`/`) a
`url()` sai absoluta (`/assets/exo2-...woff2`) e no WordPress aponta para a raiz
do site, onde a fonte não está: a requisição dá 404 e a tela cai na fonte do
sistema, **sem erro nenhum** (medido em Chromium: base `./` → 200 em
`/wp-content/plugins/x/dist/assets/...`; base `/` → 404 em `/assets/...`). Com
`base: './'` o caminho é relativo ao **arquivo CSS que o plugin enfileira**, que é
onde o navegador o resolve — painel no wp-admin ou página pública, o arquivo da
fonte fica na mesma pasta que o CSS. O `cascadeFix` **falha o build** quando vê o
CSS do pacote com `base: '/'` (aviso passaria despercebido, e a fonte trocaria em silêncio no site). `base: ''` também é relativo e passa.

⚠️ Consumidor que sobe o `build.assetsInlineLimit` acima do tamanho da fonte (~55 KB) volta a
embutir a fonte no CSS dele (a escolha é do consumidor; o pacote não a impede).

O `cascadeFix` não toca no `@font-face` (só reescreve regras de seletor), então a
fonte funciona igual com ou sem ele.

O **chrome do pacote** (`FamilyHeader`, `FamilyNav`, `AdminNotices`) usa a Exo 2
sempre, sem o consumidor fazer nada — é o CSS próprio das classes `.v3r-header`,
`.v3r-nav-*` e `.v3r-admin-notices`.

Para valer na **tela inteira**, que é o objetivo (duas tipografias na mesma tela
é o que se evita), o consumidor põe a classe `.v3r-typography` na raiz da própria
aplicação. O pacote não alcança essa raiz sozinho sem invadir o `body` do
wp-admin, o que seria pior — então essa classe é a fronteira, e em tela de
painel **não é opcional**: é parte da adoção do pacote, não um acabamento
opcional.

⚠️ **"Na raiz" significa num elemento DENTRO do contêiner que o `cascadeFix`
recebe — nunca no próprio contêiner.** O `cascadeFix('#raiz')` (§13) reescreve
a regra para `#raiz .v3r-typography`, que só casa com **descendente** da raiz.
Pondo a classe no próprio `#raiz`, nada casa: cabeçalho e navegação saem em
Exo 2 (o CSS próprio deles não depende da classe) e **o conteúdo inteiro sai na
fonte do sistema, sem erro nenhum**. A forma certa é um `div` interno:

```tsx
<div id="meu-plugin-app">
  <div className="v3r-typography">{/* a aplicação */}</div>
</div>
```

Medido no wp-admin real pelo GE Associados em 12/09/2026; o V3RLGPD já usava a
forma certa.

⚠️ **Exceção deliberada:** superfície que exibe a **identidade de uma
organização cliente** — caso do V3RLGPD, que renderiza a gestão numa página
pública com a marca, as cores e a fonte que a própria organização configurou —
**não** recebe `.v3r-typography`. Ali a regra da casa é "estrutura da família,
identidade da organização": a geometria e o comportamento são nossos, a
identidade visual é de quem hospeda. Forçar a nossa fonte nessa superfície
contrariaria a decisão de produto.

## 4. Cor

Uma única variável CSS, fornecida pelo plugin:

```css
#meu-plugin-root { --v3r-accent: #602098; }
```

Ela pinta o estado ativo da navegação e o que mais precisar de destaque. **O
pacote não traz paleta** — a cor é deliberadamente diferente por produto (âmbar
no GE Associados e no Premiado, vermelho no V3REvent e no V3RLicense, roxo no
Flow, laranja no Solidário), e uma peça que trouxesse a própria cor apagaria a
identidade de cinco produtos.

⚠️ **`--v3r-accent` nunca pinta texto — só o traço de 2px na base do item
ativo.** Várias cores de marca da família são claras (âmbar `#f2a603` no GE
Associados e no Premiado, laranja `#F49E27` no Solidário, `#da8c1c` no
V3RLGPD), e como cor de texto de 14px sobre fundo branco têm contraste
insuficiente — o item selecionado ficaria menos legível que os inativos, que
usam um cinza escuro. E o pacote não escolhe a cor para evitar esse problema:
ela é do produto, por definição arbitrária. O item ativo usa um neutro escuro
fixo do pacote como texto, e a cor de marca fica só no traço — elemento
gráfico, não texto, onde qualquer cor funciona. O item continua inequívoco
pela combinação traço colorido + texto mais escuro + peso. Esta é a regra que
impede reintroduzir `--v3r-accent` como `color` do item ativo.

### ⚠️ Declare a cor com valor, ou não declare — nunca vazia

O pacote usa `var(--v3r-accent, <neutro>)`, e esse valor de reserva protege
contra **a variável não existir**. Ele **não** protege contra ela existir vazia.

Variável declarada sem valor faz o `var()` resolver para nada, e a declaração
inteira vira inválida — a propriedade cai no valor inicial, **não** no valor de
reserva. Efeito prático: o traço do item ativo **some**, e a navegação para de
indicar onde a pessoa está. Sem erro nenhum.

⚠️ **A regra geral, que vale para qualquer variável de configuração:** valor de
reserva é mecanismo para *ausência*, não para *padrão*. Consumidor que escreva a
variável **incondicionalmente** — ainda que vazia, ainda que só para "deixar o
lugar pronto" — desliga o valor de reserva para sempre, e quem lê o código vê um
`var()` com reserva e conclui que está coberto.

**O dever do consumidor, em uma frase:** *não escreva a variável quando não
tiver valor válido — omita.* Valor inválido, em branco ou desconhecido não pode
virar variável vazia; tem de não virar variável nenhuma, que é o único estado em
que o valor de reserva funciona.

⚠️ **Valide no ponto de escrita, não no de leitura.** Quem escreve a variável
decide se a reserva de quem lê vive ou morre — e nenhuma revisão do lado do
pacote pega isso. Um consumidor que "deixe o lugar pronto" escrevendo vazio
desliga a reserva de tudo que estiver abaixo.

Trazido pela adoção no V3RLGPD, que bateu na mesma classe de problema no CSS
deles: uma variável sempre presente fazia o valor de reserva nunca entrar em
vigor, e "tem reserva" parecia "a reserva é usada". A defesa que funcionou lá
foi exatamente esta: cor só é emitida se casar com o formato esperado, opções
saem de um mapa fechado, e o bloco só é escrito se sobrou algum valor.

### Como auditar as reservas que você já tem

**A régua:** para cada reserva declarada, uma das duas tem de ser verdade **e
estar explícita** — ou a variável *pode* faltar, e o comentário diz **quando**;
ou ela *nunca* falta, e a reserva sai, ou fica marcada como documentação do
valor esperado, **nunca parecendo proteção**.

**O que decide entre as duas não está no `var()`.** Está em **quem escreve a
variável, e se escreve sempre ou às vezes** — a informação que resolve mora
sempre do outro lado.

⚠️ **O cuidado, sem o qual a régua vira estrago: não é para sair apagando
reserva.** Onde a variável de fato pode faltar, a reserva é o que segura a tela
— apagar troca dívida de leitura por defeito real. Reserva cuja ausência é o
caso **comum** é a mais legítima que existe, e é a que mais parece supérflua.

⚠️ **E a validação, que é onde quase todo mundo erra:** para cada reserva
mantida, prove que ela **entra em vigor** no cenário de ausência. Provar que o
valor final está certo **não serve** — passa igual se a reserva for decoração.

Régua, cuidado e validação vieram da adoção no V3RLGPD (`V3RLGPD-Code#106`).

## Adotar numa superfície que exibe a identidade de uma organização

Quando a tela carrega a marca de um cliente — o caso da gestão embutida no site,
onde vale **"estrutura da família, identidade da organização"** —, confira as
**três** dimensões da identidade ao adotar, e não só a que já deu problema:

1. **cor de destaque**;
2. **logo**, inclusive o caso "nenhum";
3. **fonte**.

⚠️ **As três, sempre — mesmo as que parecem obviamente intactas.** Na adoção que
originou esta seção, só a cor tinha medição pronta, e ela existia porque um
defeito já havia acontecido ali. Fonte e logo não tinham equivalente. **Mede-se
onde já doeu**, e é assim que a segunda dimensão é descoberta por acidente, meses
depois, por um cliente.

### O critério que discrimina

**Troque o tema da organização e exija que o valor MUDE.** Verificar que o valor
é o esperado passa igual se ele estiver fixo naquele valor por acaso.

⚠️ **Com controle negativo:** o valor de reserva do pacote **não pode coincidir**
com nenhum dos dois temas medidos — senão "seguiu o tema" e "caiu na reserva"
ficam indistinguíveis, e a medição não distingue nada.

E prove por **mutação**: injete o defeito que você teme (uma regra do pacote
alcançando o conteúdo, um valor fixo no lugar da variável) e confirme que a
medição **falha**. Passar não é informação enquanto ninguém mostrou que ela
saberia reprovar.

## 5. Estilo próprio, sem depender do hospedeiro

O CSS do pacote é **próprio, sem `@layer`, com nomes de classe próprios**, e não
depende do Tailwind de ninguém.

⚠️ O motivo é concreto: o Tailwind 4 emite tudo dentro de `@layer`, e na cascata
do CSS **a origem sem camada vence a origem em camada antes de a especificidade
ser comparada**. O CSS do wp-admin não usa camadas — então, em plugin com
Tailwind "cru", o painel derrota o estilo do plugin sem ninguém ter escolhido
isso (é a `V3RCore-Code#36`). Um componente que dependesse do Tailwind do
hospedeiro herdaria esse defeito; escrevendo o próprio CSS sem camada, ele vence
de forma previsível em qualquer plugin, tenha ele corrigido a cascata ou não.

## 6. A árvore de navegação — a fronteira com o PHP

`FamilyNav` recebe a árvore **exatamente** como a v3r-core a entrega
(`V3R\Core\Admin\Nav\Navigation::tree()`), sem transformação no meio:

```ts
type ScreenNode = { type: 'screen'; slug: string; label: string }
type GroupNode  = { type: 'group'; key: string; label: string; screens: ScreenNode[] }
type NavTree    = Array<ScreenNode | GroupNode>
```

Regras que o **PHP** já garante e que o componente NÃO deve reimplementar:
grupo vazio não vem na árvore; grupo com uma tela só continua sendo grupo; sem
grupos declarados a árvore vem plana. O componente desenha o que recebe.

**Navegação plana é caso de primeira classe**: recebendo só nós de tela, o
componente desenha uma barra só, sem barra de grupos e sem caso especial em quem
consome.

## 7. Comportamento da navegação

- **Duas barras**: grupos em cima, abas do grupo ativo embaixo. Descartado o menu
  suspenso — trocar de tela dentro do grupo é o trajeto frequente, e com menu
  suspenso ele custa um clique a mais toda vez.
- **A barra de abas quebra em duas ou mais linhas** quando não couber. Nada é
  escondido, nada exige clique para ser descoberto, a ordem é sempre a mesma.
  ⚠️ Descartado o botão "mais": o que ficaria escondido dependeria da largura da
  tela de cada pessoa — a mesma aba visível num monitor e oculta num notebook.
  Isso atrapalha instrução ao usuário e atrapalha o manual, que é feito de
  capturas de tela.
  ⚠️ **Requisito de acabamento:** o alinhamento entre as linhas precisa ficar
  visualmente resolvido — não basta deixar quebrar.
- **Celular** (abaixo da largura em que o próprio WordPress colapsa a coluna do
  painel): a barra vira um botão de menu único. Fica para uma versão seguinte —
  administrar estes plugins pelo telefone é raro o bastante para tratar como
  exceção.

## 8. A área de avisos do painel

O WordPress realoca cada aviso do painel para depois de um marcador que as nossas
telas não têm, e ele acaba desenhado no meio do cabeçalho, entre o título e a
versão.

Hoje isso tem **três implementações independentes** na casa (GE Associados;
V3REvent/RIT360 Flow; RIT360 Premiado) e **três ausências totais** (V3RHelp,
V3RLGPD, RIT360 Solidário), onde o aviso cai no meio da tela e ninguém corrigiu.
A peça compartilhada não unifica um detalhe: **conserta um defeito em metade da
família.**

O componente adota os avisos existentes, planta o marcador que falta e observa a
tela para adotar os que aparecerem depois — os avisos são inseridos por outros
plugins em momentos que não controlamos.

**Onde a área fica (regra da família, 13/09/2026): abaixo da barra de
navegação, logo acima do conteúdo** — nunca entre o cabeçalho e a barra.
Aviso só aparece em algumas telas; posto acima da barra, ele a empurra para
baixo nessas telas e a navegação muda de lugar de uma tela para a outra.
Abaixo da barra, cabeçalho e navegação ficam sempre na mesma altura, e o aviso
continua sendo a primeira coisa do conteúdo. Os adotantes anteriores à regra
divergiam (V3RLGPD acima da barra, GE Associados abaixo).

**O desenho do `.notice`/`.updated`/`.error` dentro desta área é restaurado
pelo pacote quando o consumidor usa o `cascadeFix`** (contrato §13,
`V3RCore-Code#46`) — borda esquerda de 4px, padding e a cor de cada variante
(`notice-success`/`-warning`/`-error`/`-info`). Sem isso, o mesmo reset que o
`cascadeFix` ancora para vencer o wp-admin também apaga o desenho nativo do
próprio aviso do wp-admin dentro da raiz.

⚠️ **Essa restauração só vale DENTRO do wp-admin (a partir da v0.7.3, contrato
§13, `V3RCore-Code#49`).** A área de avisos pode existir fora do wp-admin
também (consumidor que monta a raiz numa página pública) — e ali não há
`forms.css`/`common.css` para restaurar; sem a condição, a réplica impunha o
desenho do wp-admin numa superfície onde ele nunca existiu.

## 9. Fora desta versão

O **atalho de busca de tela** (`Ctrl+K`) e o **botão de menu único no celular**.
Nenhum dos dois bloqueia o primeiro consumidor, e ambos são acréscimo sem quebrar
quem já adotou.

## 10. O que o plugin ainda faz por conta própria

Montar a própria tela dentro do container, rotear, e **avisar o cabeçalho quando
a tela muda** — o título é governado pelo roteador do plugin, não pelo pacote.

## 11. Superfície de API (implementação v0.1.0)

Três componentes, exportados de `src/index.ts`. Nenhum deles importa CSS
diretamente — quem embarca `import './styles.css'` (side-effect, contrato §5)
é `src/entry.ts`, a entrada real do bundle Vite; `index.ts`/`index.d.ts` ficam
livres de qualquer referência a arquivo de CSS, para o `.d.ts` publicado não
apontar para um módulo que não existe em `dist/` sob esse nome.

⚠️ **O import da folha de estilo não é mais obrigatório (a partir da
v0.4.0).** Quem constrói para o navegador — o caso normal, hoje todo
consumidor usa Vite — já recebe o CSS do pacote junto, sem precisar importar
a folha. Quem quiser controlar o carregamento (por exemplo, para adiar ou
isolar o CSS) continua podendo importar `@v3rtech/v3r-front/styles.css`
explicitamente: é o mesmo arquivo, e importar os dois não duplica regra
nenhuma no resultado construído.

⚠️ **Duas variantes do JS publicado, escolhidas pela condição de resolução
(a partir da v0.5.0).** `dist/index.browser.js` embarca `import
'./v3r-front.css'` e é servido pela condição `"browser"` do `package.json` —
a que bundlers como Vite aplicam por padrão em build de cliente.
`dist/index.js` **não** importa CSS e é servido pelas condições
`"import"`/`"default"` — as que o Node aplica quando resolve `import`
diretamente, sem bundler. Antes da v0.5.0 havia um único `dist/index.js` com
o CSS injetado, e quem importava o pacote num executor de teste em Node sem
processamento de CSS (Vitest/Jest em ambiente Node puro, por exemplo)
recebia `TypeError: Unknown file extension ".css"` na subida — as duas
variantes existem para que nenhum consumidor precise contornar isso.

⚠️ Os campos legados `main` e `module` apontam para a variante **com** o CSS, de
propósito. Ferramenta antiga que ignore `exports` e caia neles recebe o estilo;
se por acaso for um executor Node, estoura na hora — alto e visível. O contrário
(apontar para a variante sem CSS) devolveria a tela desmontada em silêncio, que é
o defeito que esta versão existe para fechar.

### Subcaminho `@v3rtech/v3r-front/pure` — funções puras sem CSS (a partir da v0.9.0, V3RFront-Code#1)

Importar `canOpen` do import principal, no navegador, leva junto o CSS inteiro dos
componentes (`import './v3r-front.css'` incondicional na variante `browser`) —
medido no V3RHelp: o CSS final do painel foi de 38,45KB para 114,35KB só por
adotar a guarda de rota. O subcaminho **`@v3rtech/v3r-front/pure`** exporta só as
funções puras — `canOpen` (+ `AccessMap`) e `buildRestUrl` (+ `RestParams`,
`RestParamValue`) —, mais as funções de CEP (`digitosDoCep`, `formatarCep`,
`validarFormatoCep`, `buscarEnderecoPorCep`; V3RFront-Code#5) e as de moeda e
telefone (ver `/campos`), e **nunca** importa
CSS, React ou componente. Quem adota só a guarda de rota, a montagem de chamada
REST ou as funções de CEP importa dele.

O nome é `pure` (e não `access`) porque o subcaminho abriga também a montagem de
URL REST, que nada tem a ver com acesso. Função pura nova do pacote entra em
`src/pure.ts` **e** em `src/index.ts`.

O import principal **não mudou**: continua exportando tudo (inclusive as funções
puras) e continuando a levar o CSS, como antes. Quem importa só `/pure` não
recebe CSS nem fonte; o `scripts/verify-consumers.mjs` reprova o build se isso
deixar de valer (e confere que os tipos resolvem num consumidor TypeScript).

### Subcaminho `@v3rtech/v3r-front/endereco` — endereço pelo CEP (V3RFront-Code#5)

Busca o endereço pelo CEP, **sem tela**: o plugin tem os próprios campos. Exporta
`useBuscaCep` (hook) e as funções puras `digitosDoCep`, `formatarCep`,
`validarFormatoCep` e `buscarEnderecoPorCep`. **Não leva CSS** — pode ser usado na
página pública de um shortcode. React é o do consumidor. O import principal também
exporta tudo isso; o `/pure` exporta só as funções puras.

As funções puras são cópia fiel de `@v3rtech-df/brasil` (V3RLib): ViaCEP,
tempo-limite de 4000 ms, até 200 CEPs guardados, **só o CEP sai** (sem cookie,
referência da página ou corpo) e nunca lançam. Plugin cujo site restrinja
conexões por política de conteúdo precisa liberar `viacep.com.br` ou passar
`opcoes.url`.

```ts
useBuscaCep<T extends { cep; logradouro; bairro; cidade; uf }>({
  valor: T,
  aoMudar: (novoValor: T) => void,
  opcoes?: { fetch?, tempoLimiteMs?, url?, cache? },
  aoEncontrar?: (endereco: EnderecoPorCep) => void,
  refNumero?: { current: { focus(): void } | null },
  refCep?: { current: Element | null },
}): {
  estado: 'ocioso' | 'buscando' | 'encontrado' | 'nao_encontrado' | 'invalido' | 'falha'
  mensagem: string   // para região aria-live; vazia quando ocioso
  aoMudarCep: (texto: string) => void
  marcarEditado: (campo: 'logradouro' | 'bairro' | 'cidade' | 'uf') => void
  sugestao: { [campo]?: { atual: string, novo: string } } | null
  aplicarSugestao: () => void
  descartarSugestao: () => void
}
```

Regras:

- `valor.cep` fica **formatado** (`70040-010`); para gravar só os números, use
  `digitosDoCep`. `endereco.cep` (em `aoEncontrar`) vem com os 8 dígitos.
- Com o CEP encontrado, é preenchido o campo vazio ou que a pessoa não digitou
  (inclusive o que veio de um registro carregado ou do CEP anterior). Campo
  digitado com valor diferente vira `sugestao`; `aplicarSugestao` aplica todas.
- **CEP geral de cidade** (encontrado sem logradouro e/ou bairro): o logradouro
  e o bairro que o hook preencheu por um CEP anterior são limpos. Ficam, sem
  sugestão, o que a pessoa digitou e o que nunca veio de um CEP nesta montagem
  (inclusive o de um registro carregado).
- "Digitado" é o que o plugin informou por `marcarEditado`. O registro vale
  enquanto o componente estiver montado: ao trocar de cadastro no mesmo
  formulário, remonte-o (`key`).
- Resposta de CEP anterior, ou que chega depois de desmontar, é ignorada. Não
  encontrado, demora ou falha só mudam `estado` e `mensagem`.
- Ao encontrar, `aoEncontrar` é chamado sempre. O foco vai para `refNumero`
  **só se ainda estiver no campo do CEP** quando a resposta chega. O campo é
  `refCep`; sem ele, vale o elemento que tinha o foco na última chamada de
  `aoMudarCep` (sem foco nenhum naquele momento, o foco não é movido).

### Subcaminho `@v3rtech/v3r-front/campos` — moeda, telefone e aviso de saída

Sem tela e **sem CSS**; React é o do consumidor. O `verify-consumers` reprova o
build se isso deixar de valer. O aviso de saída mora aqui porque tem o mesmo
consumidor (quem tem formulário) e a mesma garantia. Também sai pelo import
principal; as funções puras, também por `/pure`.

```ts
parseMoedaBRL(entrada: string): number        // centavos; lança se não for "1.234,56"
formatarMoedaBRL(centavos: number): string    // "R$ 1.234,56"
aplicarMascaraBRLComCursor(anterior, novo, cursor): { texto, cursor, centavos }
digitosDoTelefone(texto: string): string      // até 11, sem +55
formatarTelefone(texto: string): string
aplicarMascaraTelefoneComCursor(anterior, novo, cursor): { texto, cursor, digitos }
validarTelefone(texto: string): boolean

useCampoMoeda({ valor: number | null, aoMudar: (centavos) => void, ref? }): { texto, centavos, propsDoInput }
useCampoTelefone({ valor: string | null, aoMudar: (digitos) => void, ref? }): { texto, digitos, propsDoInput }
useAvisoDeSaida(sujo: boolean): { liberar(): void }
```

**Origem:** `@v3rtech-df/brasil` e `packages/ui` da V3RLib 0.195.0. Diferenças:

- **Cursor da moeda** contado pela direita. Na origem é pela esquerda, e digitar
  num campo vazio embaralha os dígitos (123456 vira R$ 20.345,61).
- **Aviso de saída** só com `beforeunload`. O diálogo de três saídas da origem
  depende de roteador; no wp-admin o menu é navegação de página inteira.
  `liberar()` existe porque envio clássico de formulário também dispara o aviso.
- **Hook de moeda** recusa número grande demais para ser exato (a origem não tem
  campo de moeda no kit).

**Servidor:** `V3R\Core\Brasil\Telefone` e `Moeda` (v3r-core). O vetor comum é
`src/__tests__/brasil-cases.json`, cópia idêntica do
`src/Assets/data/brasil-cases.json` da v3r-core; o original é o de lá.

### Subcaminho `@v3rtech/v3r-front/verificacao` — verificação contra robô

Prova de trabalho no navegador para formulário público, sem terceiro e **sem
CSS**. Cliente copiado fiel da V3RLib (`VerificacaoHumana`); o servidor é a
v3r-core. O formato é o mesmo nos dois lados:

- Desafio: `GET <rota do plugin>/prova-humana/desafio?finalidade=...`, sem
  cookie nem cache, respondendo `{ desafio, dificuldade, expiraEm }` (`expiraEm`
  em milissegundos).
- Prova: `"<desafio>:<numero>"` tal que o SHA-256 dela comece com `dificuldade`
  bits zerados. Vale uma vez.
- Envio: cabeçalho `X-V3R-Prova-Humana` ou campo `provaHumana`.

```ts
useProvaHumana({
  finalidade: string,
  urlDesafio?: string,   // endereço pronto (buildRestUrl); a finalidade é acrescentada se faltar
  obterDesafio?: (finalidade) => Promise<{ desafio, dificuldade, expiraEm }>,
  aoProva?: (prova: string | null) => void,
}): { fase: 'verificando' | 'pronto' | 'falhou', prova: string | null, mensagem: string, renovar(): void }

<VerificacaoHumana {...os mesmos} nome="provaHumana" className="..." />

resolverProvaHumanaNoNavegador(desafio, dificuldade, sinal?): Promise<string>
buscarDesafioProvaHumana(urlDesafio, finalidade, { fetch? }?): Promise<Desafio>
CABECALHO_PROVA_HUMANA, CAMPO_PROVA_HUMANA
```

- Calcula em lotes, na própria página, sem worker. Desmontar interrompe.
- A 5 s do vencimento pede outro desafio; enquanto verifica, `prova` é `null`.
- Sem Web Crypto (página sem HTTPS), desafio indisponível ou fora do formato:
  `falhou`, com "Tentar de novo". `renovar()` também serve depois de cada envio.
- O componente não tem CSS próprio: só a disposição em linha, em `style`; texto
  e botão herdam o tema. A classe é `v3r-verificacao-humana`.


### `FamilyHeader`

```ts
interface FamilyHeaderProps {
  title: string
  version?: string
  logo?: ReactNode
  actions?: ReactNode
  className?: string
}
```

Sem `logo`, o divisor vertical some junto (não faz sentido separar o nada da
marca). `version` é só o número — o componente antepõe o "v".

**O pacote dimensiona o logo** — o consumidor passa a marca (imagem ou SVG,
em qualquer formato e proporção) e não precisa, nem deve, dar tamanho a ela.
O espaço do logo restringe altura (40px), não largura: a marca ocupa a altura
do espaço mantendo a própria proporção, com um teto de largura para uma marca
muito comprida não empurrar o título.

### `FamilyNav`

```ts
interface FamilyNavProps {
  tree: NavTree          // exatamente o tipo do contrato §6
  activeSlug: string
  onNavigate: (slug: string) => void
  className?: string
}
```

- Árvore sem nenhum `GroupNode`: uma barra só, classe `.v3r-nav-flat`, com a
  densidade da **barra de grupos** (40px/14px). A densidade acompanha a
  posição na hierarquia, não o que o item aponta: sendo a barra do topo da
  tela, ela tem o tamanho da barra do topo em toda a família. O contrário
  faria dois produtos da mesma casa exibirem navegação principal de tamanhos
  diferentes.
- Árvore com `GroupNode`: barra de grupos (`.v3r-nav-groups`) sempre visível,
  listando cada nó de primeiro nível (grupo OU tela solta — a árvore pode
  misturar os dois). Barra de abas (`.v3r-nav-tabs`) só existe quando
  `activeSlug` pertence a um grupo, e lista as telas desse grupo.
- Clicar num grupo navega para a **primeira tela dele** (mesma escolha já
  em produção no `Layout.tsx` do GE Associados). Clicar numa tela navega
  para o slug exato dela.
- Quebra de linha é comportamento do CSS do pacote (`flex-wrap: wrap` +
  `row-gap`), não uma prop — não há como desligar.

### `AdminNotices`

```ts
interface AdminNoticesProps {
  className?: string
}
```

Sem props de comportamento: adota avisos automaticamente, no mount e por
`MutationObserver` depois. O plugin só decide onde posicionar o componente na
própria tela (contrato §10) — a união das três implementações da casa está
comentada no cabeçalho de `src/components/AdminNotices.tsx`.

### Tipos reexportados

`ScreenNode`, `GroupNode`, `NavNode`, `NavTree` — os mesmos do contrato §6,
reexportados de `src/types.ts` para quem monta a árvore do lado do plugin (em
geral, o código que converte a resposta PHP em objeto JS) não precisar
redeclarar o formato.

### Decisão registrada: densidade da barra única (`.v3r-nav-flat`)

O contrato fixa os números de duas barras (grupos 40px/14px, abas 36px/13px)
mas não dizia qual densidade vale quando existe **uma barra só** — caso de
árvore sem grupos. Adotado: **densidade de grupos (40px/14px)**.

A densidade acompanha a **posição na hierarquia**, não o que o item aponta.
Sendo a barra do topo da tela, ela tem o tamanho da barra do topo em toda a
família; o contrário faria dois produtos da mesma casa exibirem navegação
principal de tamanhos diferentes — exatamente o que a peça compartilhada
existe para impedir.

## 12. Guarda de rota no cliente — `canOpen` (a partir da v0.2.0)

Medido na adoção do RIT360 Flow (06/09/2026): plugin que roteia no cliente —
painel numa tela só, rota depois do `#`, que **nunca chega ao servidor** — não
é protegido pela camada 1 da guarda do WordPress. Nesse desenho, a conferência
do roteador **é a única guarda daquelas rotas**.

```ts
type AccessMap = Record<string, boolean>

function canOpen(map: AccessMap | null | undefined, slug: string): boolean
```

`AccessMap` é o formato exato em que `V3R\Core\Admin\Nav\Navigation::accessMap()`
entrega o mapa de acesso: um slug de tela para um booleano dizendo se a pessoa
logada pode abri-la.

A regra:

- slug presente no mapa → devolve o valor do mapa;
- **slug ausente do mapa → nega.** Desconhecido é negado.
- mapa ausente, nulo ou não-objeto → **nega**, sem lançar exceção.

É a mesma decisão que a biblioteca PHP já toma (`Navigation::canView()`
responde negativo para tela desconhecida). O custo do erro é assimétrico:
falhar fechado custa uma tela que não abre até alguém declará-la, visível na
hora; falhar aberto custa uma tela de configuração aberta para quem não devia,
e ninguém percebe.

⚠️ `canOpen` lê **o mapa de acesso**, nunca a árvore de navegação (`NavTree`,
contrato §6): uma tela pode estar autorizada no mapa sem aparecer em nenhum
grupo da navegação (tela oculta, acessível só por link direto), e precisa
continuar abrindo. Guarda que checar presença em `NavTree` em vez de em
`AccessMap` recusaria essa tela por engano — é o erro que a próxima pessoa
cometeria de boa-fé.

Pura: mesma entrada, mesma saída, sem efeito nenhum. Exportada junto com o
tipo `AccessMap` de `src/index.ts`.

### Montagem de chamada REST — `buildRestUrl` (a partir da v0.9.0, V3RCore-Code#42)

```ts
import { buildRestUrl } from '@v3rtech/v3r-front/pure'

buildRestUrl(restRoot, 'meu-plugin/v1', 'itens', { page: 2 })
// permalink bonito:  https://site/wp-json/meu-plugin/v1/itens?page=2
// permalink simples: https://site/?rest_route=/meu-plugin/v1/itens&page=2
```

A raiz (`restRoot`) é a que o WordPress entrega (`rest_url()`, `wpApiSettings.root`);
o namespace, o caminho e os parâmetros são do plugin. Pura: sem DOM, sem efeito.

⚠️ **O defeito que a peça fecha.** Com permalink simples a raiz já tem `?`;
concatenar a consulta com outro `?` joga tudo para o valor de `rest_route` e a
resposta é 404. **Só falha em chamada com parâmetro e só com permalink simples**
— configuração do site, que não é nossa —, por isso atravessou oito plugins da
casa (quatro defeituosos) sem ninguém ver. O comentário em `src/rest.ts` explica
isso e **faz parte da peça**: quem "simplificar" a montagem de volta passa em todo
teste que não exercite parâmetro e as duas formas de permalink juntos.

A regra: pergunta-se à **URL já montada** (raiz + namespace + caminho) se ela
contém `?` — se sim `&`, se não `?`. Não se pergunta pelo formato (`rest_route=`)
nem pela raiz sozinha: a URL montada é a única fonte de verdade sobre onde a
consulta já começou.

**Decisão: mais de um `?` na URL montada lança erro** (ex.: caminho com consulta
embutida no permalink simples). Não se conserta (não há como saber qual `?` o
chamador quis) nem se devolve como veio (seria o 404 silencioso que a peça existe
para impedir). Um só `?` nunca é recusado — consulta embutida no caminho com
permalink bonito recebe `&`. Passe a consulta em `params`.

Parâmetros: `null`/`undefined` são omitidos (`0`, `false` e `''` são enviados);
lista vira `chave[]` repetida (como o WordPress lê); chave e valor são codificados.

**Prova (`src/__tests__/rest.test.ts`):** o teste exercita chamada COM parâmetro
nas duas formas e confere o que o servidor veria (rota e parâmetros), com controle
negativo que mostra a concatenação ingênua falhando no permalink simples.

## 13. Ferramenta de build — `@v3rtech/v3r-front/vite` (a partir da v0.6.0)

Correção da cascata do wp-admin, hoje reimplementada em cada plugin, movida
para peça instalável — subcaminho **separado** da entrada dos componentes,
porque é ferramenta de build em JavaScript (Vite/PostCSS), não peça de
interface: importar `@v3rtech/v3r-front` para desenhar a navegação nunca
carrega Vite nem PostCSS, e importar `@v3rtech/v3r-front/vite` no
`vite.config.ts` do plugin nunca carrega React.

### O defeito

O Tailwind 4 emite tudo dentro de `@layer`, e na cascata do CSS **a origem
sem camada vence a origem em camada antes de a especificidade ser
comparada** — o CSS do wp-admin não usa camadas, então ele derrota o CSS do
plugin mesmo quando o plugin "parece" mais específico. Corrigir exige
desembrulhar as camadas do bundle final e ancorar as regras no id da raiz da
aplicação do plugin, elevando a especificidade o suficiente para vencer
qualquer seletor de atributo/classe único que o wp-admin declare.

### As duas responsabilidades, e por que nenhuma resolve sozinha

1. **Ancorar o CSS do próprio plugin.** `base` e `utilities` (Tailwind) são
   desembrulhados de `@layer` **e** re-escopados no id da raiz. `theme`
   (variáveis `:root`/`:host`) e `properties` (reset de `--tw-*`) são só
   desembrulhados, **sem** re-escopo — re-escopá-los quebraria a herança
   (`:root` nunca casa como descendente de um id).
2. **Ancorar o CSS deste pacote na mesma raiz.** Consequência direta da
   primeira: uma vez que o plugin ancora o próprio reset no id, esse reset
   passa a vencer também o CSS do pacote compartilhado (`.v3r-nav__item` e
   companhia), que é publicado sem camada e sem escopo. O sintoma medido ao
   vivo (V3RLGPD): o componente de navegação aparece, monta, e só não marca
   o estado ativo — o traço de 2px na base do item some, porque
   `#raiz *`/`#raiz button` (1,0,0)/(1,0,1), ancorados para vencer o
   wp-admin, agora também vencem `.v3r-nav__item` (0,1,0), sem escopo. A
   correção dá ao CSS do pacote a MESMA âncora: uma vez em `#raiz
   .v3r-nav__item` (1,1,0), ele volta a vencer o reset ancorado pela regra
   normal da cascata — mais específico ganha.

### A responsabilidade 2 também restaura o desenho nativo do wp-admin (a partir da v0.7.0)

A mesma âncora que faz `.v3r-nav__item` voltar a vencer o reset também alcança
CSS deste pacote que **não é da família**, mas do próprio wp-admin: checkbox,
radio e `.notice`/`.updated`/`.error`. Medido no V3RLicense (`V3RCore-Code#46`):
`input[type="checkbox"] { border: 1px solid #1e1e1e; ... }` e `.notice {
border-left: 4px solid ...; padding: 8px 12px; }` do `wp-admin/css/forms.css`
e `common.css` não têm ID, então perdem para `#raiz *`/`#raiz input,...`
assim que o reset é ancorado — mesmo defeito da seção acima, noutro alvo. O
controle continua funcional (o estado muda no DOM), só fica invisível na
tela; o aviso vira uma faixa colorida sem borda nem respiro, com o texto
colado.

`src/styles.css` passou a declarar os valores exatos que o wp-admin já usa
para esses dois casos, cobrindo ao menos os seis estados que as duas
implementações independentes já escritas à mão (GE Associados, V3RLGPD)
cobriam: desmarcado, marcado, `::before` do marcado, desabilitado, foco, e o
respiro ao lado do rótulo. `rescopeVendorCss` varre **todas** as regras deste
arquivo, então as novas saem ancoradas na mesma raiz que `.v3r-nav__item` —
sem exigir mudança nenhuma no `unwrapCssLayers.ts`/`rescopeVendorCss.ts`: a
responsabilidade 2 já cobria qualquer regra nova do pacote, só faltava o
pacote declarar estas. Em quem não usa o `cascadeFix`, essas regras ficam sem
escopo e replicam exatamente o que o wp-admin já aplica — nenhum efeito
observável muda.

⚠️ **As duas cópias do GE Associados e do V3RLGPD ficam redundantes a partir
desta versão** — ao atualizar para v0.7.0, os respectivos CSS de restauração
de checkbox/radio (`src/admin/src/index.css` no GE,
`src/admin/src/front/front.css` no V3RLGPD) podem ser removidos. Ver "O que a
peça NÃO cobre" abaixo antes de remover.

### Tamanho em tela estreita (a partir da v0.7.1)

A v0.7.0 fixava `width/height: 1rem` do controle com a MESMA especificidade
usada fora de qualquer media query — mas o próprio `wp-admin/css/forms.css`
também **aumenta** checkbox e radio dentro de `@media screen and
(max-width: 782px)`, para dar alvo de toque maior em celular
(`width/height: 1.5625rem`, e o tique/ponto do `::before` marcado
proporcionais). Sem essa segunda camada, o bloco desktop ganhava da media
query do wp-admin pela ordem normal da cascata (mesma especificidade) e
prendia o controle em 16px também no celular — regressão medida no GE
Associados em 375px (`V3RCore-Code#46`).

`src/styles.css` replica agora a MESMA media query e os MESMOS valores do
wp-admin dentro dela — largura/altura da caixa e tamanho/margem do `::before`
marcado, que é o que o wp-admin muda nesse breakpoint. `rescopeVendorCss`
ancora essas regras na mesma raiz, igual às de cima. Fora do breakpoint
(desktop), nada muda em relação à v0.7.0. Continuam fora do escopo os ajustes
de margem restritos a `.wp-admin p`/`.widefat` (mesma exceção já registrada em
"O que a peça NÃO cobre").

Mesma classe de defeito, mesmo alvo já coberto: o `.notice` também tem
`padding` reduzido pelo wp-admin (`wp-admin/css/common.css`) dentro da mesma
`@media screen and (max-width: 782px)` (`8px 12px` no desktop, `5px 10px`
abaixo de 782px). A v0.7.0 fixava só o valor de desktop, prendendo o aviso em
`8px 12px` também no celular — regressão medida no V3RHelp em 375px. A
correção replica o valor de celular do `common.css` real na mesma media
query, ancorada na mesma raiz. A margem do aviso (`12px 0 !important`,
decisão própria do pacote, contrato §8) não é do wp-admin e não muda com a
largura.

### Controle oval dentro de linha flex estreita (a partir da v0.7.2)

Defeito medido no WordPress real em dois produtos (V3RHelp, tela de
configurações; V3REvent, detalhe do evento): checkbox/radio dentro de uma
linha flex com rótulo longo saía oval em 375px (16×25 ou 19×25, em vez de
25×25) — o item flex encolhia na largura disponível, porque o bloco acima
fixa `width`/`height` mas nada impede o **encolhimento** do item quando o
espaço falta (`flex-shrink` do elemento não tinha valor próprio declarado, e
o padrão do navegador é `1`). Fora de uma linha flex, `width`/`height` já
bastavam e o controle saía 25×25 corretamente — o defeito é só do contexto
flex.

`src/styles.css` agora declara `flex-shrink: 0` (e `min-height: 1rem`, a par
do `min-width` que já existia) no mesmo bloco base, sem media query própria:
como a propriedade não é reescrita em `@media screen and (max-width: 782px)`,
ela vale nos dois tamanhos. O V3RHelp contornava isso no próprio produto
(`flex-shrink: 0` local); a partir desta versão o CSS local correspondente
fica redundante e pode ser removido ao atualizar o pacote — mesmo cuidado de
"O que a peça NÃO cobre" antes de remover.

### A restauração só vale DENTRO do wp-admin (a partir da v0.7.3)

A v0.7.0–0.7.2 restauravam checkbox, radio e `.notice`/`.updated`/`.error`
sem nenhuma condição de superfície: a regra valia em **qualquer** página que
montasse a raiz do `cascadeFix`, dentro ou fora do wp-admin. Medido no
V3RLGPD (`V3RCore-Code#49`): a gestão do V3RLGPD roda numa página PÚBLICA do
site (a exceção deliberada do contrato §3, "estrutura da família, identidade
da organização") — e ali, sem `forms.css`/`common.css` do wp-admin para
restaurar, a réplica deixava de restaurar e passava a **impor** o desenho do
wp-admin numa superfície onde ele nunca existiu: checkbox/radio marcados
saíam azuis do wp-admin (`var(--wp-admin-theme-color, #2271b1)`), com o tique
SVG do wp-admin no lugar do tique próprio da marca do cliente.

A correção condiciona toda regra de restauração (checkbox, radio, `.notice` e
as duas media queries de celular) ao seletor `:where(body.wp-admin)` como
ancestral — a classe que o WordPress só põe no `body` do painel, nunca em
página pública. `:where()` foi escolhido por não somar especificidade
nenhuma (sempre zero): o patamar que um consumidor precisa vencer para
sobrepor a marca (o mesmo `#meu-app input[type="checkbox"]:checked` descrito
em "O que a peça NÃO cobre") não muda com esta versão.

⚠️ **Por que o marcador não pode ser re-escopado como qualquer outro
seletor:** `rescopeSelector` normalmente PREPÕE o `scopeId` na frente de todo
seletor (`${scopeId} .foo`) — a raiz do consumidor é sempre o ancestral mais
externo que o pacote conhece. Mas aqui o ancestral mais externo de verdade é
o `body`, que fica FORA da raiz (a raiz do `cascadeFix` mora dentro do
`body`, nunca ao redor dele). Prepor o id normalmente produziria `${scopeId}
:where(body.wp-admin) input[...]` — exigindo a raiz como ancestral do body,
o que nunca acontece. `rescopeSelector` (`src/vite/rescopeSelectors.ts`)
trata `:where(body.wp-admin)` como um marcador especial: quando um seletor
começa por ele, o id é inserido LOGO DEPOIS do marcador, não na frente —
`:where(body.wp-admin) ${scopeId} input[...]`. Em quem não usa o
`cascadeFix`, a regra fica sem escopo e replica exatamente o wp-admin QUANDO
o `body` tiver a classe `wp-admin` — nenhum efeito observável muda dentro do
wp-admin (dentro dele a v0.7.3 é idêntica à v0.7.2: mesmos tamanhos 16/25,
cores, tique, foco, desabilitado, `flex-shrink`, aviso e padding de celular),
e fora dele a condição nunca casa.

**O que a peça NÃO cobre, e por quê:** o GE e o V3RLGPD desenham o PRÓPRIO
tique/ponto (imagem de fundo com a cor da marca de cada produto, dimensionada
pela caixa), porque os dois já reduzem `border-radius`/tamanho do controle
para a própria identidade visual. A peça compartilhada restaura o desenho
NATIVO do wp-admin (fidelidade ao que o admin já desenha, contrato §13, não
uma nova identidade) — inclusive o SVG de tique embutido no `::before` que o
wp-admin injeta, com o tamanho fixo (`1.3125rem`) que ele já usa. Produto que
queira o próprio tique/cor de marca no controle continua precisando do
próprio CSS por cima (mais específico que o do pacote, sem escopo extra
nenhum necessário: `#meu-app input[type="checkbox"]:checked` já vence
`${scopeId} input[type="checkbox"]:checked` do pacote por ter mais um nível
de especificidade). Também não é coberto: os ajustes de margem específicos de
`.wp-admin p input[type="checkbox"]`/`label` que o wp-admin aplica em
contextos de formulário mais antigos (`options.php` etc.) — fora do escopo
das telas React da família, que não usam esse markup.

### As árvores que o WordPress desenha DENTRO da raiz (a partir da v0.8.0)

A responsabilidade 1 ancora a camada `base` (o *preflight* do Tailwind) no id
da raiz para vencer o CSS sem-camada do wp-admin. Efeito colateral medido ao
vivo (V3REvent, `V3REvent-Code#185`, corrigido localmente na v1.89.0 antes de
esta peça subir para a família): o MESMO reset também vence o CSS do PRÓPRIO
WordPress para componentes que o WordPress desenha DENTRO da raiz — o editor
de texto clássico (TinyMCE). As abas "Visual"/"Código" ficavam sem fundo nem
borda, o botão "Adicionar mídia" virava texto solto, e os botões da barra de
formatação saíam espremidos e sem separador. O campo continuava funcionando —
era só aparência —, mas parecia defeito para quem usa.

A correção EXCLUI essas árvores do reset da `base`, em vez de reestilizar
controle a controle (o que copiaria o CSS do WordPress para dentro do nosso, e
envelheceria junto com ele): `unwrapAndRescopeCss` aplica, só às regras da
camada `base` e só a elas, o seletor `:not(:where(.wp-editor-wrap,
.wp-editor-wrap *, .mce-container, .mce-container *, .wp-media-buttons,
.wp-media-buttons *, .media-modal, .media-modal *))` (`wpOwnedTrees.ts`,
constante `WP_OWNED_TREES`).

**Por que `:where()`:** especificidade ZERO, sempre — e `:not()` herda a do
argumento mais específico, que aqui é zero também. A guarda para de casar
dentro das árvores do WordPress, mas NÃO muda em uma unidade sequer a
especificidade da regra que a carrega: `*` ancorado continua `(1,0,0)` depois
da guarda, `button` ancorado continua `(1,0,1)`. Isso importa porque toda a
conta que `rescopeSelector` já faz para vencer o wp-admin (contrato, seção
acima) depende de uma especificidade exata — mudar esse número, ainda que por
uma peça que "só exclui", derrubaria regra que hoje vence por margem mínima.

**Por que só a `base`, e por que a cirurgia acontece ANTES do desembrulho:**
`components`/`utilities` são classes NOSSAS (Tailwind, ou autor do
consumidor) — não existe `.rounded-md` dentro do editor do WordPress, e
restringir milhares de regras de utilitário só engordaria a folha sem proteger
nada. E a cirurgia só pode acontecer enquanto a regra ainda está DENTRO do
`@layer base`: é o único momento do pipeline em que "esta regra é da base"
ainda é uma informação disponível — a linha seguinte do mesmo `walkRules`,
`layer.replaceWith(layer.nodes)`, desembrulha o `@layer` e apaga essa
informação para sempre. Por isso a guarda é aplicada dentro de
`unwrapAndRescopeCss`, não como um plugin separado rodando antes dele (a forma
como o V3REvent resolveu localmente, antes de esta peça subir para a
família): aqui as duas cirurgias — guarda e re-escopo — compartilham a mesma
passada sobre a mesma regra, na mesma camada, sem depender de ordem entre dois
plugins do consumidor.

**Como o consumidor acrescenta árvores próprias:** `cascadeFix`/
`unwrapCssLayersPlugin` aceitam um segundo parâmetro, `{ wpOwnedTrees }`, que
SUBSTITUI a lista padrão inteira — para acrescentar sem perder o padrão,
espalhe-o:

```ts
import { cascadeFix, WP_OWNED_TREES } from '@v3rtech/v3r-front/vite'

cascadeFix('#meu-plugin-app', { wpOwnedTrees: [...WP_OWNED_TREES, '.meu-color-picker'] })
```

Sem o segundo parâmetro, `cascadeFix('#meu-plugin-app')` continua funcionando
exatamente como antes — a lista padrão (`WP_OWNED_TREES`) é a mesma que
resolveu o caso do V3REvent: editor clássico, TinyMCE, botões de mídia e o
modal de mídia (`.media-modal` entra mesmo sendo comum ele ser anexado ao
`<body>`, fora da raiz — o custo de listá-lo é zero, e cobre o dia em que o
WordPress mudar de lugar).

**Prova em navegador real** (Chromium, fixture com `forms.css`/`common.css`/
CSS do editor reais do wp-admin): dentro da raiz, com o editor do WordPress
presente, as abas `.wp-switch-editor`, o link "Adicionar mídia"
(`.wp-media-buttons a`) e os botões da barra (`.mce-btn button`) saem com os
MESMOS valores computados (padding, borda, fundo, `box-sizing`) que teriam sem
o `cascadeFix` — em 1440px e em 375px. O controle do PRÓPRIO produto dentro da
raiz (`button.button`, `ul`, `td`) não muda nada em relação à versão anterior
do pacote: continua zerado pelo reset, exatamente como sempre esteve.

### Recomendação ao consumidor: um caso fino que prova a guarda no bundle

**O consumidor mantém um caso fino que prova que a guarda chegou ao bundle
dele.** Não é para reconferir o conteúdo de `WP_OWNED_TREES` — isso é
responsabilidade do pacote, coberta pela suíte dele. É para proteger o elo que
o pacote não alcança: a versão fixada pelo consumidor no próprio
`package.json`/lockfile e o bundle que sai da máquina dele.

Forma sugerida: sobre o CSS construído, afirmar que as regras da camada base
ancoradas na raiz trazem `:not(:where(` no seletor, e que um seletor de
`utilities` NÃO traz.

⚠️ **Unidade de contagem: `:not(:where(`, o número de guardas — nunca o nome
de uma árvore da lista.** Contar pelo nome (`wp-editor-wrap`, por exemplo) sai
errado: cada guarda cita a árvore **e** o descendente (`.a, .a *`), então essa
contagem sempre dá o dobro, e muda sozinha a cada alteração de tamanho de
`WP_OWNED_TREES` — vira falso alarme numa atualização do pacote que não
quebrou nada. Caso real: duas medições da mesma entrega chegaram a 87 e a 174
no mesmo arquivo, só por contarem coisas diferentes, e quase viraram
investigação de defeito inexistente. E o CSS construído sai minificado numa
linha só — contar LINHAS dá 1 e não diz nada; a contagem é sempre de
ocorrências da string.

**O teste prende o MÉTODO, não o número exato de guardas.** Congelar a
contagem faria qualquer regra nova da camada `base` — legítima, sem relação
com o defeito original — reprovar o teste: falso alarme pela porta oposta à
que a padronização da unidade (acima) fechou. O que o teste afirma: um piso
de guardas (nunca menos que isso); a identidade "ocorrências do nome da
árvore no seletor = guardas × 2"; e que toda guarda presente na folha é
exatamente uma das que `wpOwnedTreesGuard()` do pacote instalado devolve —
nunca uma lista copiada à mão. O número exato observado fica como referência
em comentário, não como asserção.

Se a guarda sumir numa atualização futura do pacote ou numa mudança de build,
o bundle sai sem ela e ninguém percebe até um cliente abrir o editor do
WordPress dentro do painel.

⚠️ **Armadilha de medição: o CSS construído tem hash no nome do arquivo**
(`main-*.css`). Reabrir a mesma URL depois de atualizar o pacote pode servir
o bundle **anterior** vindo do cache do navegador, e a medição sai "não
corrigido" com o código certo já instalado — aconteceu numa medição real.
Antes de concluir qualquer coisa a partir do CSS servido ao navegador,
compare o hash desse arquivo com o do arquivo presente na cópia instalada.

### Por que o filtro é por caminho de módulo, e não por classe/propriedade

A responsabilidade 2 intercepta **só** o CSS cujo caminho do módulo resolvido
contém `/@v3rtech/v3r-front/` — nunca por nome de classe ou de propriedade.
Uma lista de propriedades descolaria na primeira versão nova do pacote, em
silêncio. E o adversário nem sempre é o Tailwind: no V3RLGPD, quem apagava o
pacote num dos bundles era um reset de elemento escrito à mão pelo próprio
plugin (`button { border: 0; }` ancorado), não o preflight do Tailwind — uma
ferramenta que só soubesse desembrulhar camadas não teria corrigido aquele
caso. Filtrando por caminho, a correção funciona **sem saber quem é o
adversário**: qualquer CSS ancorado na mesma raiz que vença por
especificidade é, por definição, coberto.

### O que a ferramenta NÃO toca

**Nenhuma folha do próprio plugin** é alterada pela parte que ancora o pacote
(responsabilidade 2) — ela só intercepta o módulo cujo caminho é o do pacote
compartilhado. E CSS de terceiro qualquer (outra biblioteca em
`node_modules`, sem `@layer` e fora do caminho do pacote) atravessa as duas
responsabilidades sem alteração: a responsabilidade 1 só reescreve o que
estiver dentro de `@layer base/components/utilities`; a responsabilidade 2 só
o que vier do caminho do pacote.

### Uso — uma chamada resolve as duas

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cascadeFix } from '@v3rtech/v3r-front/vite'

export default defineConfig({
  plugins: [react(), tailwindcss(), ...cascadeFix('#meu-plugin-app')],
})
```

`scopeId` é o id da raiz da aplicação — o mesmo elemento em que
`--v3r-accent` é declarada (contrato §4). **A mesma peça serve mais de um
bundle do mesmo plugin**: um plugin com painel e área pública em builds
separados (dois `vite.config.ts`, duas raízes) chama `cascadeFix` uma vez
para cada `vite.config.ts`, passando o id de cada raiz — cada chamada ancora
só naquela raiz, sem as duas se confundirem.

### Várias entradas no mesmo build — raiz por entrada (a partir da v0.9.0, V3RCore-Code#47)

Painel e página pública no mesmo `vite build` (duas entradas, duas raízes):
passe ao `cascadeFix` um **mapa nome-da-entrada → raiz** em vez de uma string. O
nome é a chave de `build.rollupOptions.input`:

```ts
export default defineConfig({
  base: './',
  plugins: [react(), ...cascadeFix({ painel: '#meu-plugin-admin', publico: '#meu-plugin-site' })],
  build: { rollupOptions: { input: { painel: 'src/painel.tsx', publico: 'src/publico.tsx' } } },
})
```

- Cada CSS é ancorado **só** na raiz da própria entrada (descoberta pelo que a
  entrada importa, estática e dinamicamente).
- **Entrada ausente do mapa fica intocada**: o CSS dela sai idêntico, byte a byte,
  ao build sem `cascadeFix` — é o caso da página pública sem o pacote (provado no
  `scripts/verify-consumers.mjs`, com controle negativo: o `cascadeFix` global de
  antes alterava esse CSS).
- Falha alto, em vez de corrigir errado em silêncio: chave que não é entrada do
  build (erro de digitação); CSS do pacote numa entrada sem raiz declarada; e um
  mesmo arquivo de CSS alcançado por entradas com raízes diferentes (CSS
  compartilhado só tem uma raiz — nesse caso, um `vite.config` por raiz).
- Vale só no **build**: no servidor de desenvolvimento nada é re-escopado (o
  desembrulho de `@layer` também é só de build).

A forma antiga — uma string, um `vite.config` por raiz — **continua valendo e não
mudou**; um build de uma entrada produz o mesmo CSS pelas duas formas.

⚠️ `cascadeFix` cobre o caso comum (bundle único, que importa e re-escopa o
CSS do pacote). Um bundle que **não** importa `@v3rtech/v3r-front` não
precisa da responsabilidade 2 — as peças `unwrapCssLayersPlugin` e
`rescopeVendorCssPlugin` também são exportadas individualmente para quem
precisar compor de outro jeito.

### Proteção do artefato de componentes

`scripts/verify-dist.mjs` reprova o build se `dist/index.js` ou
`dist/index.browser.js` (a entrada dos componentes) contiverem qualquer
rastro da ferramenta de build — `postcss` ou os nomes dos plugins Vite da
correção da cascata. `@v3rtech/v3r-front/vite` é gerado por uma passada de
build **separada** (`vite.config.tooling.ts`, entrada `src/vite/index.ts`),
com `vite` e `postcss` externos.

### A guarda alcança só o que está em camada (a partir das adoções da v0.8.0)

A guarda das árvores do WordPress (acima) opera sobre a camada `base` do
Tailwind — é o único lugar do pipeline onde ela consegue agir. Reset escrito à
mão pelo próprio produto, **fora de `@layer`**, nunca passa por ali, e por
isso fica de fora dela.

Medido no V3RLGPD depois de subir para a v0.8.0: o editor clássico continuava
sem borda e sem fundo dentro da raiz. Quem zerava não era o preflight do
Tailwind — já excluído pela guarda —, era o reset próprio do produto
(`#raiz :where(button) { border: 0; }` e equivalentes), escrito fora de
`@layer`.

Dois caminhos, nesta ordem:

1. **O bloco que PUDER entrar em `@layer base` entra.** A mesma passada do
   pacote desembrulha, ancora e aplica a guarda de graça — é a solução sem
   custo de manutenção.
2. **O bloco que precisar ficar fora de camada de propósito mantém guarda
   própria, mas DERIVADA da lista do pacote** — nunca copiada à mão. `WP_OWNED_TREES`
   e `wpOwnedTreesGuard()` são exportados (`@v3rtech/v3r-front/vite`) exatamente
   para isso: gere o seletor de exclusão no build a partir deles, ou escreva-o à
   mão com um teste que compare a string com a que `wpOwnedTreesGuard()` devolve
   e reprove quando as duas descolarem. Lista copiada sem esse elo é o que não
   pode existir: descola na primeira versão nova do pacote e falha em silêncio.

No V3REvent há blocos que dependem de ficar fora de camada de propósito — é
por isso que o caminho 2 existe, e não só o 1.

### Limite da guarda: ela devolve o que o RESET apagava, não o que a HERANÇA carrega

A guarda (acima) neutraliza o preflight da `base` dentro das árvores do
WordPress — mas herança de propriedade não se filtra por seletor, e a guarda
não tenta fazer isso.

Medido na gestão embutida do V3RLGPD: uma árvore do WordPress dentro da raiz
herda `font-family` e `line-height` da própria raiz, que os fixa por causa do
`all: initial` (responsabilidade 1, acima). Por isso essa árvore sai com
altura e fonte diferentes de uma cópia dela mesma fora da raiz — sem que isso
seja defeito da guarda nem do produto: a guarda existe para desfazer o que o
*reset* apaga, e fonte/altura de linha ali não chegam por reset, chegam por
herança do ancestral.

Consequência prática: produto que embuta um componente do WordPress DENTRO de
uma raiz (ou um ancestral dentro dela) que fixe `font-family` — seja pelo
`all: initial` do painel embutido, seja pela classe `.v3r-typography` do §3 — é
quem precisa neutralizar essa herança naquela árvore, se quiser a fonte
original do WordPress ali dentro. No painel do V3RLGPD isso não aparece,
porque a raiz de lá não fixa `font-family`.

**O pacote não é API de geometria.** O que ele promete é devolver, dentro do
wp-admin, o desenho que o próprio wp-admin já dava — nunca uma medida própria
para o consumidor se apoiar fora dali. Produto que precise de uma medida (por
exemplo `min-width`, para o controle não encolher dentro de uma linha flex)
declara essa medida no próprio CSS, e não na expectativa de que a restauração
do pacote continue fornecendo-a.

Caso real: um consumidor tinha o invariante de geometria do checkbox apoiado
no `min-width` que vinha da restauração do pacote (`flex-shrink: 0`/
`min-width`, a partir da v0.7.2, acima). Quando a v0.7.3 escopou a
restauração ao wp-admin, o controle passou a encolher para 13px de largura no
bundle do FRONTEND (fora do wp-admin), em 375px — comportamento correto pela
regra da seção "A restauração só vale DENTRO do wp-admin" acima, mas quebra
para quem dependia do efeito colateral.

⚠️ **No bundle do painel pode não existir bloco próprio de
`appearance`/`width`/`height` onde pendurar essa declaração** — lá tudo vinha
da restauração do pacote. Nesse caso, o consumidor cria o bloco.

**Como medir controle nativo (`appearance: auto`):** o navegador desenha a
borda dele fora do que o estilo computado revela — `border-width` sai `0`
mesmo com a borda visível na tela. Contraste desses controles se mede por
amostragem de pixel, nunca por estilo computado. E a amostragem exige
cuidado com o recorte: numa caixa de 13px (o caso real acima), as linhas da
própria borda caem dentro da janela de amostragem, e o "marcador" medido
passa a ser a borda — aconteceu numa medição real, e quase virou regressão
inexistente.
