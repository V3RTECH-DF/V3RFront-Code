# Changelog — @v3rtech/v3r-front

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/); versionamento [SemVer](https://semver.org/lang/pt-BR/).
Até a v0.8.0 o histórico do pacote está no índice de componentes da família (`V3RCore-Code/docs/componentes-da-familia.md`) e nas issues de cada versão.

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
