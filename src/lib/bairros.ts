/**
 * Utilitário compartilhado de Bairros e Endereços de Guapimirim
 * Separa nomes limpos de bairros (para o select) de endereços completos de ruas (para a busca por rua).
 */

export const BAIRROS_OFICIAIS_GUAPIMIRIM = [
  'Bananal',
  'Barreira',
  'Caneca Fina',
  'Centro',
  'Citrolândia',
  'Cotia',
  'Garrafão',
  'Iconha',
  'Jardim Guapimirim',
  'Limoeiro',
  'Monte Olivete',
  'Orindi',
  'Paiol',
  'Parada Ideal',
  'Parada Modelo',
  'Parque Santa Eugênia',
  'Parque Silvestre',
  'Quinta Mariana',
  'Sapê',
  'Segredo',
  'Vale das Pedrinhas',
  'Várzea Alegre',
];

export function normalizarTextoBusca(texto?: string | null): string {
  if (!texto) return '';
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Identifica se o valor gravado no campo "bairro" parece ser um endereço completo de rua
 * em vez de apenas o nome do bairro (ex.: "rua a 38 parada ideal", "sem endereço no registro").
 */
export function pareceEnderecoDeRua(texto: string): boolean {
  const norm = normalizarTextoBusca(texto);
  if (!norm || norm.length > 32) return true;
  if (/^(rua|av\.?|avenida|estrada|est\.?|rodovia|travessa|tv\.?|praca|lote|loteamento|ra\s|atraz|atras|sem endereco|km\s?\d|s\/n|n\/a)\b/i.test(norm)) {
    return true;
  }
  if (/\d{2,}/.test(norm)) return true;
  if (norm.includes('endereco') || norm.includes('registro') || norm.includes('regitro')) {
    return true;
  }
  return false;
}

/**
 * Gera a lista limpa e ordenada de bairros para o <select>:
 * combina os bairros oficiais de Guapimirim com qualquer novo bairro limpo cadastrado nos tutores.
 */
export function extrairBairrosParaSelect(
  tutores: Array<{ bairro?: string | null; ativo?: boolean }>
): string[] {
  const mapa = new Map<string, string>();

  for (const b of BAIRROS_OFICIAIS_GUAPIMIRIM) {
    mapa.set(normalizarTextoBusca(b), b);
  }

  for (const t of tutores) {
    if (t.ativo === false) continue;
    const raw = (t.bairro || '').trim();
    if (!raw || pareceEnderecoDeRua(raw)) continue;
    const chave = normalizarTextoBusca(raw);
    if (!mapa.has(chave)) {
      mapa.set(chave, raw);
    }
  }

  return Array.from(mapa.values()).sort((a, b) =>
    a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
  );
}

/**
 * Verifica se um tutor corresponde ao bairro selecionado e/ou ao texto de busca por rua/endereço.
 */
export function tutorCorrespondeLocalizacao(
  tutor: { bairro?: string | null; endereco?: string | null },
  bairroSelecionado: string,
  buscaRua: string
): boolean {
  const textoLocal = normalizarTextoBusca(`${tutor.bairro || ''} ${tutor.endereco || ''}`);

  if (bairroSelecionado && bairroSelecionado !== 'Todos os Bairros') {
    const bairroNorm = normalizarTextoBusca(bairroSelecionado);
    if (!textoLocal.includes(bairroNorm)) {
      return false;
    }
  }

  const ruaNorm = normalizarTextoBusca(buscaRua);
  if (ruaNorm) {
    if (!textoLocal.includes(ruaNorm)) {
      return false;
    }
  }

  return true;
}
