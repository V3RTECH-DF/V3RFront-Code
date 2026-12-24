# @v3rtech/v3r-front

Peça de tela compartilhada pelos plugins WordPress da família V3RTECH/RIT:
**cabeçalho**, **barra de navegação** e **área de avisos do painel**.

Não é biblioteca de uso geral: existe para que a próxima tela da família nasça
igual às outras, em vez de ser padronizada depois.

## Por que é um pacote de front, e não parte da v3r-core

A `v3rtech/v3r-core` é biblioteca **PHP**, embutida em cada plugin pelo Strauss.
Esse encanamento resolve um problema do PHP, e empurrar tela por ele custa caro
de duas formas: no empacotamento dos plugins a tela é compilada **antes** de a
biblioteca chegar, e um componente entregue como arquivo solto não compõe com o
React de quem já tem tela própria.

Como pacote de front, cada plugin declara a dependência e **embute a própria
cópia** no pacote dele. Dois produtos nossos com versões diferentes na mesma
instalação do WordPress não se enxergam — o mesmo isolamento que a prefixação dá
ao PHP, sem nada inventado por nós.

## A fronteira com a v3r-core é dado, não código

A **v3r-core governa**: declara telas, resolve permissão e entrega a árvore de
navegação já filtrada (ver `docs/navegacao-do-painel.md` lá).
Este pacote **desenha**: recebe essa árvore como dado e a apresenta.

Os dois versionam separado, e um não arrasta o outro.

## Instalação

A partir da **v0.8.0**, cada versão traz o pacote pronto anexado ao release do
GitHub. Instale por ele, não por git:

```
npm install https://github.com/V3RTECH-DF/V3RFront-Code/releases/download/v0.9.0/v3rtech-v3r-front-0.9.0.tgz
```

e no `.npmrc` do plugin, ao lado do `allow-git=root` da casa:

```
allow-remote=root
```

**Por quê (V3RFront-Code#3):** o npm recusa, por padrão, dependência de git —
e erra ao trocar a tag de uma dependência que já está no lock (`EALLOWGIT`
"non-root packages of type git", mesmo sendo dependência da raiz). No npm 12
ele também não roda o build de instalação, então o pacote baixado por git
chega **sem** o `dist`. O `.tgz` do release já traz o `dist`, fica no lock com
a soma de integridade, e o `npm ci` funciona com `allow-remote=root`.

**Para subir de versão:** troque o número nas duas partes do endereço
(`/download/vX.Y.Z/` e `v3rtech-v3r-front-X.Y.Z.tgz`) e rode `npm install`.

**Quem ainda está na forma por git** (`github:V3RTECH-DF/V3RFront-Code#vX.Y.Z`)
e precisar trocar a tag sem migrar: rode uma vez `npm install --allow-git=all`
(grava o lock) e depois o `npm ci` volta a funcionar com `allow-git=root`. Só
vale em npm que roda o build de instalação (npm 11); no 12, migre para o `.tgz`.

Fixe sempre uma versão. Sem ela, o build de cada máquina pega um estado
diferente.

## Uso

```tsx
import { FamilyHeader, FamilyNav, AdminNotices } from '@v3rtech/v3r-front'
```

O estilo vem junto do componente — não é preciso um segundo import. Quem
quiser controlar o carregamento do CSS separadamente pode importar
`@v3rtech/v3r-front/styles.css` explicitamente; importar os dois não duplica
nada.

Só as funções puras (`canOpen`, `buildRestUrl`), sem o CSS dos componentes:
`import { canOpen, buildRestUrl } from '@v3rtech/v3r-front/pure'`. No Vite do
consumidor use `base: './'` — a fonte Exo 2 é arquivo, copiado para o `dist`
dele, e o caminho precisa ser relativo ao CSS enfileirado.

## Endereço pelo CEP

`@v3rtech/v3r-front/endereco` traz o hook `useBuscaCep` e as funções de CEP, **sem
CSS** (serve à página pública de um shortcode). Os campos são do plugin:

```jsx
import { useRef, useState } from 'react'
import { useBuscaCep } from '@v3rtech/v3r-front/endereco'

export function Endereco() {
  const [valor, setValor] = useState({ cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' })
  const numero = useRef(null)
  const campoCep = useRef(null)
  const cep = useBuscaCep({ valor, aoMudar: setValor, refCep: campoCep, refNumero: numero })

  // campos que o CEP preenche: avise o hook quando a pessoa digitar
  const preenchido = (campo, rotulo) => (
    <label>
      {rotulo}
      <input
        value={valor[campo]}
        onChange={(e) => {
          cep.marcarEditado(campo)
          setValor({ ...valor, [campo]: e.target.value })
        }}
      />
    </label>
  )
  const livre = (campo, rotulo, ref) => (
    <label>
      {rotulo}
      <input ref={ref} value={valor[campo]} onChange={(e) => setValor({ ...valor, [campo]: e.target.value })} />
    </label>
  )

  return (
    <fieldset>
      <legend>Endereço</legend>
      <label>
        CEP
        <input ref={campoCep} inputMode="numeric" autoComplete="postal-code" value={valor.cep} onChange={(e) => cep.aoMudarCep(e.target.value)} />
      </label>
      {/* a região precisa existir sempre, mesmo vazia, para o leitor de tela anunciar a mudança */}
      <p aria-live="polite">{cep.mensagem}</p>
      {cep.sugestao && (
        <div>
          <ul>
            {Object.entries(cep.sugestao).map(([campo, { atual, novo }]) => (
              <li key={campo}>{campo}: trocar "{atual}" por "{novo}"</li>
            ))}
          </ul>
          <button type="button" onClick={cep.aplicarSugestao}>Usar o do CEP</button>
          <button type="button" onClick={cep.descartarSugestao}>Manter o que digitei</button>
        </div>
      )}
      {preenchido('logradouro', 'Logradouro')}
      {livre('numero', 'Número', numero)}
      {livre('complemento', 'Complemento')}
      {preenchido('bairro', 'Bairro')}
      {preenchido('cidade', 'Cidade')}
      {preenchido('uf', 'UF')}
    </fieldset>
  )
}
```

`valor.cep` fica formatado (`70040-010`). Falha, demora ou CEP desconhecido só
mudam a mensagem: nada trava. As regras completas estão no contrato.

- **CEP geral de cidade** (vem sem rua e bairro): a rua e o bairro que o CEP
  anterior tinha preenchido são limpos; o que a pessoa digitou continua.
- **Foco:** só vai para o número se a pessoa ainda estiver no campo do CEP
  quando a resposta chega. Passe `refCep`, e não desabilite o campo do CEP
  durante a busca (campo desabilitado perde o foco; use `readOnly`).

## Dinheiro, telefone e aviso ao sair sem salvar

`@v3rtech/v3r-front/campos`, **sem CSS**: o `<input>` e o formulário são do
plugin; o hook aplica a máscara, segura o cursor e entrega o que gravar.

```jsx
import { useState } from 'react'
import { useAvisoDeSaida, useCampoMoeda, useCampoTelefone, validarTelefone } from '@v3rtech/v3r-front/campos'

export function Cadastro({ salvo, gravar }) {
  const [form, setForm] = useState(salvo) // { preco: 123456, telefone: '61987654321' }
  const [sujo, setSujo] = useState(false)
  const mudar = (parcial) => {
    setForm((f) => ({ ...f, ...parcial }))
    setSujo(true)
  }

  // preço em CENTAVOS; telefone só em dígitos
  const preco = useCampoMoeda({ valor: form.preco, aoMudar: (preco) => mudar({ preco }) })
  const telefone = useCampoTelefone({ valor: form.telefone, aoMudar: (telefone) => mudar({ telefone }) })
  useAvisoDeSaida(sujo)

  async function salvar(evento) {
    evento.preventDefault()
    await gravar(form) // o SERVIDOR valida (V3R\Core\Brasil na v3r-core)
    setSujo(false)
  }

  return (
    <form onSubmit={salvar}>
      <label>Preço <input {...preco.propsDoInput} /></label>
      <label>Telefone <input {...telefone.propsDoInput} /></label>
      {telefone.digitos !== '' && !validarTelefone(telefone.digitos) && <p>Informe o telefone com DDD.</p>}
      <button type="submit">Salvar</button>
    </form>
  )
}
```

- **Moeda:** os dígitos entram pela direita (digitar `5` dá `R$ 0,05`). Sem
  valor (`null`) o campo fica vazio; apagar tudo entrega `0`. Campo opcional:
  guarde `0` como vazio (`aoMudar: (c) => mudar({ preco: c || null })`). Não é
  para valor negativo.
- **Aviso de saída:** cobre fechar a aba, recarregar e clicar no menu do
  wp-admin; a frase é do navegador. Se o **próprio plugin** sai da página com o
  formulário ainda sujo (envio clássico, redirecionamento depois de salvar),
  chame antes `const { liberar } = useAvisoDeSaida(sujo)` → `liberar()`, depois
  da validação. Não vale para troca de tela interna do plugin (sem recarregar).
- As funções puras (`parseMoedaBRL`, `formatarMoedaBRL`, `formatarTelefone`,
  `validarTelefone`, as máscaras com cursor) também estão em `/pure`, sem React.

## Verificação contra robô

`@v3rtech/v3r-front/verificacao` protege formulário público, sem sessão: o
navegador faz um pequeno cálculo (1 a 3 s num celular comum), sem imagem, sem
script de terceiro e **sem CSS**. O servidor é a rota do plugin, montada com a
v3r-core. Exige página em HTTPS (ou `localhost`).

```jsx
import { useState } from 'react'
import { buildRestUrl } from '@v3rtech/v3r-front/pure'
import { VerificacaoHumana, CABECALHO_PROVA_HUMANA } from '@v3rtech/v3r-front/verificacao'

// `raiz` é o rest_url() que o PHP entrega à tela. buildRestUrl acerta o
// endereço com os dois tipos de link permanente; não concatene à mão.
export function Contato({ raiz }) {
  const [email, setEmail] = useState('')
  const [prova, setProva] = useState(null)
  const [envio, setEnvio] = useState(0)

  async function enviar(evento) {
    evento.preventDefault()
    await fetch(buildRestUrl(raiz, 'meu-plugin/v1', 'contato'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CABECALHO_PROVA_HUMANA]: prova },
      body: JSON.stringify({ email }),
    })
    // cada prova vale uma vez: trocar a `key` pede outra, deu certo ou não
    setEnvio(envio + 1)
  }

  return (
    <form onSubmit={enviar}>
      <label>
        Seu e-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <VerificacaoHumana
        key={envio}
        finalidade="contato-enviar"
        urlDesafio={buildRestUrl(raiz, 'meu-plugin/v1', 'prova-humana/desafio')}
        aoProva={setProva}
      />
      <button type="submit" disabled={!prova}>Enviar</button>
    </form>
  )
}
```

A prova vai no cabeçalho `X-V3R-Prova-Humana` (como acima) **ou** no campo
`provaHumana` do corpo: `JSON.stringify({ email, provaHumana: prova })`. O
componente também põe um campo oculto `provaHumana` no formulário.

Para desenhar o estado do seu jeito, use o hook no lugar do componente:

```jsx
import { useProvaHumana } from '@v3rtech/v3r-front/verificacao'

const { fase, prova, mensagem, renovar } = useProvaHumana({ finalidade: 'contato-enviar', urlDesafio })

// fase: 'verificando' | 'pronto' | 'falhou'
<p aria-live="polite">{mensagem}</p>
{fase === 'falhou' && <button type="button" onClick={renovar}>Tentar de novo</button>}
// depois de cada envio, chame renovar()
```

O contrato completo — propriedades, forma da árvore, cor de destaque e a régua
de tamanhos — está em `docs/contrato-do-pacote.md`.
