# Changelog — @v3rtech/v3r-front

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/); versionamento [SemVer](https://semver.org/lang/pt-BR/).
Até a v0.8.0 o histórico do pacote está no índice de componentes da família (`V3RCore-Code/docs/componentes-da-familia.md`) e nas issues de cada versão.

## [0.12.0] — 2026-12-24

### Adicionado
- **Campos de reais e de telefone sem o cursor pular** (V3RCore-Code#68), pelo caminho `@v3rtech/v3r-front/campos`, sem CSS: `useCampoMoeda` e `useCampoTelefone` aplicam a máscara enquanto a pessoa digita, apaga ou cola, sem jogar o cursor para o fim, e entregam o valor pronto para gravar (centavos e dígitos). As funções sem tela também saem pelo `/pure`.
- **Aviso ao sair sem salvar** (`useAvisoDeSaida`): enquanto houver alteração não salva, o navegador pergunta antes de fechar a aba, recarregar ou seguir um link do menu do painel; `liberar()` desliga o aviso no envio do formulário.

### Corrigido em relação à origem
- No campo de reais vazio, digitar 123456 agora dá R$ 1.234,56. Na peça original da V3RLib, a primeira tecla deixava o cursor no lugar errado.

## [0.11.0] — 2026-12-24

### Adicionado
- **Verificação contra robô** (V3RCore-Code#69), pelo caminho `@v3rtech/v3r-front/verificacao`, sem CSS: o componente `VerificacaoHumana` e o hook `useProvaHumana` resolvem o desafio da rota do plugin (v3r-core 0.31.0) e entregam a prova no campo `provaHumana`. Anuncia o andamento para leitor de tela, oferece "Tentar de novo" pelo teclado e pede outro desafio perto de vencer; `renovar()` pede outra prova depois de um envio. Exige HTTPS no site.

### Alterado
- **Endereço pelo CEP:** CEP de cidade, sem rua, agora limpa a rua e o bairro que vieram do CEP anterior; o que a pessoa digitou fica. O foco só vai ao número se a pessoa ainda estiver no campo do CEP (`refCep` opcional diz qual é ele).

## [0.10.0] — 2026-12-24

### Adicionado
- **Endereço pelo CEP** (V3RFront-Code#5, pedido do V3RProp#144): ao completar o CEP, o formulário do plugin preenche logradouro, bairro, cidade e UF, e o foco vai ao número. O que a pessoa já digitou não é trocado sem perguntar: o plugin recebe a sugestão e oferece aplicar ou descartar. CEP não encontrado, demora ou falha só mostram um aviso e não impedem digitar nem salvar. Resposta atrasada de um CEP anterior é ignorada. Só o CEP sai para o serviço público (ViaCEP), sem cookie e sem a página de origem. A busca vem separada da tela: o plugin usa os próprios campos.
- **Caminho de importação `@v3rtech/v3r-front/endereco`**, sem CSS, para usar a busca em página pública do site (shortcode) sem carregar os estilos do painel. As funções sem tela também saem pelo `/pure`.

## [0.9.1] — 2026-12-19

### Corrigido
- **Consulta escrita no caminho da chamada REST** (V3RFront-Code#4): `buildRestUrl(raiz, 'meu/v1', 'itens?status=ativo')` passa a funcionar nos dois tipos de link permanente. Antes, a chamada dava erro só em site com link permanente simples, nunca no ambiente de desenvolvimento. Quem tinha um adaptador para separar a consulta pode mantê-lo ou removê-lo.
- **Pacote pronto sem o script de compilação**: o arquivo `.tgz` anexado à versão não declara mais o `prepare`, que o npm avisava como bloqueado na instalação. O pacote já vem compilado.

## [0.9.0] — 2026-12-19

### Adicionado
- **Montagem de chamada REST do WordPress (`buildRestUrl`)** (V3RCore-Code#42): a chamada com parâmetros passa a funcionar nos dois tipos de link permanente do site, inclusive o simples, onde a montagem manual dava erro 404. Mais de um `?` na URL montada é recusado com erro explícito.
- **Caminho de importação `@v3rtech/v3r-front/pure`** (V3RFront-Code#1), só com as funções sem tela (`canOpen` e `buildRestUrl`). Quem usa só a guarda de rota ou a chamada REST deixa de carregar o CSS dos componentes. O import principal continua igual.
- **Correção de cascata para build com várias entradas** (V3RCore-Code#47): `cascadeFix({ painel: '#a', publico: '#b' })`, cada CSS ancorado só na própria raiz; a entrada sem raiz declarada sai idêntica ao build sem a correção. A forma antiga continua válida.

### Alterado
- **A fonte Exo 2 deixou de vir embutida no CSS** (V3RCore-Code#48) e passa a ser um arquivo copiado para o `dist` de cada plugin: o CSS de cada plugin volta ao tamanho das regras (de ~78 KB para ~6,6 KB no teste). **Ação do plugin:** o Vite precisa de base relativa (`base: './'` ou `''`); com a base padrão `/` o build agora **falha** com a explicação, porque a fonte não carregaria no WordPress.
