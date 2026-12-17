export const POR_PAGINA = 4;
const FOLGA = 4; // px: arredondamento do scroll-snap

export function estadoSetas(scrollLeft: number, clientWidth: number, scrollWidth: number) {
  return { voltar: scrollLeft > FOLGA, avancar: scrollLeft + clientWidth < scrollWidth - FOLGA };
}

/** Uma página = largura visível + o espaço entre o último card e o próximo. */
export function passoDaPagina(clientWidth: number, gap: number): number {
  return clientWidth + gap;
}
