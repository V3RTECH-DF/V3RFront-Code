// Moeda (BRL) e telefone brasileiro (V3RFront-Code): formato, máscara com o
// cursor estável e validação.
//
// CÓPIA FIEL de `@v3rtech-df/brasil` 0.195.0 (V3RLib,
// `packages/brasil/src/index.ts`, blocos "Moeda BRL" e "Telefone (issue 392)"
// — as issues citadas abaixo são de lá). É cópia, e não dependência, porque
// este pacote não pode depender de `@v3rtech-df/*`. Correção feita na origem
// precisa ser trazida para cá, e vice-versa. O espelho no servidor são
// `V3R\Core\Brasil\Telefone` e `V3R\Core\Brasil\Moeda` (v3r-core), com o mesmo
// vetor de casos.
//
// Funções puras, sem React e sem CSS: entram em `pure.ts`, `campos.ts` e
// `index.ts`.

// ----------------------------------------------------------------------------
// Moeda BRL
// ----------------------------------------------------------------------------

export function parseMoedaBRL(entrada: string): number {
  if (!entrada || typeof entrada !== "string") {
    throw new Error("Entrada monetária vazia ou inválida");
  }
  const limpo = entrada.replace(/^R\$\s*/i, "").trim();
  if (limpo === "" || limpo.toUpperCase() === "N/A") {
    throw new Error("Valor monetário ilegível ou ausente");
  }

  // Formato estrito BRL: opcional separadores de milhar com ponto e exatamente 2 casas decimais com vírgula
  const regexBRL = /^(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}$/;
  if (!regexBRL.test(limpo)) {
    throw new Error(`Formato monetário inválido para o padrão BRL: '${entrada}'`);
  }

  const partes = limpo.split(",");
  const parteInteiraStr = (partes[0] ?? "").replace(/\./g, "");
  const parteCentavosStr = partes[1] ?? "00";

  // BigInt evita perder precisão antes de comparar com o limite seguro.
  const totalCentavos = BigInt(parteInteiraStr === "" ? "0" : parteInteiraStr) * 100n + BigInt(parteCentavosStr);
  if (totalCentavos > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error(`Valor acima do limite seguro (${Number.MAX_SAFE_INTEGER} centavos): '${entrada}'`);
  }

  return Number(totalCentavos);
}

export function formatarMoedaBRL(centavos: number): string {
  if (typeof centavos !== "number" || isNaN(centavos)) {
    throw new Error("Valor em centavos deve ser numérico");
  }
  const valor = centavos / 100;
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/**
 * ⚠️ DIVERGE da V3RLib: lá o cursor é posto depois do mesmo número de dígitos
 * contados da ESQUERDA. Os zeros que a máscara põe e tira ("R$ 0,05") fazem a
 * conta errar: digitar "5" num campo vazio deixa o cursor em "R$ 0|,05", e
 * digitar 123456 em seguida produz "R$ 20.345,61". Aqui a conta é pela
 * DIREITA, que a entrada de centavos não altera. Corrigir também na origem.
 */
export function aplicarMascaraBRLComCursor(
  _valorAnterior: string,
  valorNovo: string,
  cursorNovo: number
): { texto: string; cursor: number; centavos: number | null } {
  // 1. Conta dígitos depois da posição atual do cursor na entrada
  const limiteCursor = Math.max(0, Math.min(cursorNovo, valorNovo.length));
  const digitosDepois = (valorNovo.slice(limiteCursor).match(/\d/g) ?? []).length;

  const digitos = valorNovo.replace(/\D/g, "");
  if (digitos.length === 0) {
    return {
      texto: "R$ 0,00",
      cursor: 7,
      centavos: 0,
    };
  }

  const centavos = parseInt(digitos, 10);
  const texto = formatarMoedaBRL(centavos);

  // 2. Volta no texto formatado, do fim, até deixar 'digitosDepois' à direita
  let cursor = texto.length;
  let vistos = 0;
  while (vistos < digitosDepois && cursor > 0) {
    cursor--;
    if (/\d/.test(texto[cursor]!)) vistos++;
  }
  // nunca antes do primeiro dígito (dentro do "R$ ")
  cursor = Math.max(cursor, texto.search(/\d/));
  // o cursor fica colado no dígito anterior, antes do ponto ou da vírgula
  while (cursor > 0 && /[.,]/.test(texto[cursor - 1]!)) cursor--;

  return {
    texto,
    cursor,
    centavos,
  };
}

// ----------------------------------------------------------------------------
// Telefone (issue 392): só formata, não confere se o número existe
// ----------------------------------------------------------------------------

const MAXIMO_DIGITOS_TELEFONE = 11;

/** Tira tudo que não é dígito, o zero da operadora e o código do país (+55), e corta em 11. Devolve também quantos dígitos saíram do começo. */
function limparTelefone(texto: string): { digitos: string; removidosNoComeco: number } {
  const todos = String(texto ?? "").replace(/\D/g, "");
  let d = todos.replace(/^0+/, "");
  // DDD nunca começa com 0; o 55 só é código do país quando sobra número demais (55 também é DDD, de Santa Maria)
  if (d.length > MAXIMO_DIGITOS_TELEFONE && d.startsWith("55")) d = d.slice(2).replace(/^0+/, "");
  return { digitos: d.slice(0, MAXIMO_DIGITOS_TELEFONE), removidosNoComeco: todos.length - d.length };
}

/** Só os dígitos do telefone: "+55 (61) 98765-4321" vira "61987654321". Letras somem; nunca passa de 11 dígitos. */
export function digitosDoTelefone(texto: string): string {
  return limparTelefone(texto).digitos;
}

/**
 * Telefone no formato brasileiro, formatando enquanto a pessoa digita: celular (11 dígitos) "(61) 98765-4321", fixo (10)
 * "(61) 3456-7890"; com menos dígitos, o começo do formato ("(61) 9876-5"). Aceita texto com pontuação ou com +55.
 */
export function formatarTelefone(texto: string): string {
  const d = digitosDoTelefone(texto);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = `(${d.slice(0, 2)}) `;
  if (d.length <= 6) return ddd + d.slice(2);
  const meio = d.length === 11 ? 7 : 6;
  return `${ddd}${d.slice(2, meio)}-${d.slice(meio)}`;
}

/** Posição logo depois do n-ésimo dígito do texto (0 = antes do primeiro dígito, ou o começo). */
function cursorDepoisDoDigito(texto: string, n: number): number {
  if (n <= 0) {
    const i = texto.search(/\d/);
    return i === -1 ? texto.length : i;
  }
  let vistos = 0;
  for (let i = 0; i < texto.length; i++) {
    if (/\d/.test(texto[i]!)) {
      vistos++;
      if (vistos === n) {
        // com dígito depois, pula a máscara que vem logo em seguida: "(61|) 8765" vira "(61) |8765"
        let j = i + 1;
        while (j < texto.length && !/\d/.test(texto[j]!)) j++;
        return j < texto.length ? j : i + 1;
      }
    }
  }
  return texto.length;
}

/**
 * Máscara de telefone com o cursor estável (issue 392), para o `onChange` de um campo: recebe o texto de antes, o texto
 * novo e a posição do cursor no novo, e devolve o texto formatado, onde pôr o cursor e os dígitos. O cursor fica logo
 * depois do mesmo dígito (digitar, apagar e colar no meio não o jogam para o fim). Apagar só um caractere da máscara
 * (o traço, o parêntese) apaga o dígito de antes dele, para a pessoa não ficar presa.
 */
export function aplicarMascaraTelefoneComCursor(valorAnterior: string, valorNovo: string, cursorNovo: number): { texto: string; cursor: number; digitos: string } {
  const novo = String(valorNovo ?? "");
  const limite = Math.max(0, Math.min(cursorNovo, novo.length));
  let antes = (novo.slice(0, limite).match(/\d/g) ?? []).length;
  let { digitos, removidosNoComeco } = limparTelefone(novo);
  const anteriores = digitosDoTelefone(valorAnterior);
  if (novo.length < String(valorAnterior ?? "").length && digitos === anteriores && antes > 0) {
    // só a máscara foi apagada: apaga o dígito de antes do cursor
    digitos = digitos.slice(0, antes - 1) + digitos.slice(antes);
    antes -= 1;
    removidosNoComeco = 0;
  }
  antes = Math.min(Math.max(0, antes - removidosNoComeco), digitos.length);
  const texto = formatarTelefone(digitos);
  return { texto, cursor: digitos.length === 0 ? 0 : cursorDepoisDoDigito(texto, antes), digitos };
}

/** DDDs em uso no Brasil (Anatel). */
const DDDS_VALIDOS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

/**
 * Telefone brasileiro com DDD (issue 441): celular com 11 dígitos começando por 9 depois do DDD, ou fixo com 10 dígitos
 * começando de 2 a 5. Aceita máscara, espaços e o +55 (ou 055) na frente; letras e dígitos a mais invalidam.
 */
export function validarTelefone(texto: string): boolean {
  if (typeof texto !== "string" || texto.trim() === "") return false;
  if (/[^\d\s()+.-]/.test(texto)) return false;
  let d = texto.replace(/\D/g, "").replace(/^0+/, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2).replace(/^0+/, "");
  if (d.length !== 10 && d.length !== 11) return false;
  if (!DDDS_VALIDOS.has(Number(d.slice(0, 2)))) return false;
  return d.length === 11 ? d[2] === "9" : /^[2-5]$/.test(d[2]!);
}

