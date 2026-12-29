/**
 * Formatação de nomes próprios em português (Title Case)
 * Ex.: "ADRIANA CARVALHO DA SILVA" -> "Adriana Carvalho da Silva"
 *      "DIANA" -> "Diana"
 */

const PREPOSICOES_MINUSCULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);

export function formatarNomeProprio(valor?: string | null): string {
  if (!valor) return '';
  const limpo = valor.trim().replace(/\s+/g, ' ');
  if (!limpo) return '';

  return limpo
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((palavra, index) => {
      if (!palavra) return '';
      if (index > 0 && PREPOSICOES_MINUSCULAS.has(palavra)) {
        return palavra;
      }
      // Capitaliza a primeira letra e também após hífen ou apóstrofo (ex.: D'Ávila, Ana-Paula)
      return palavra.replace(/(^|[-'])(\p{L})/gu, (_m, sep, letra) => {
        return sep + letra.toLocaleUpperCase('pt-BR');
      });
    })
    .join(' ');
}
