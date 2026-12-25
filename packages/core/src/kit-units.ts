/**
 * Quantas unidades vêm num kit/pacote, lidas do nome do produto ("15 UN", "C/ 5 UNID",
 * "KIT 12"). Reserva para quando o atributo "Unidades por kit" do Hub não está preenchido.
 * Medidas ("28 CM", "4KG", "60X60") não contam; 1 unidade não é kit.
 */
export function unidadesDoNome(nome: string): number | null {
  const n = nome.toUpperCase().replace(/\d+\s*X\s*\d+/g, " ");
  const m =
    n.match(/\bC\s*\/\s*(\d+)\b/) ??
    n.match(/\bKIT\s+(?:COM\s+)?(\d+)\b/) ??
    n.match(/\bCOM\s+(\d+)\b/) ??
    n.match(/\b(\d+)\s*(?:UNID(?:ADES)?|UNI|UND|UN|FOLHAS|PCS)\b/);
  if (!m) return null;
  const qtd = Number(m[1]);
  return qtd > 1 ? qtd : null;
}
