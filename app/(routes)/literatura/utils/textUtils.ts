/**
 * Corta el texto de un cuento en páginas de hasta `charsPerPage` caracteres,
 * sin partir palabras.
 *
 * Si lo que sobra al final es muy poco (menos de `minLastPage` caracteres),
 * se suma a la página anterior en vez de quedar sola: antes "Lo público y lo
 * privado" terminaba en una página con 7 caracteres y "El peligro invisible"
 * en una con "depredadores en línea." y nada más. La página anterior queda un
 * poco más larga que `charsPerPage`, pero se lee mucho mejor.
 */
export function splitIntoPages(text: string, charsPerPage: number = 1200, minLastPage: number = 300): string[] {
    const words = text.split(' ');
    const pages: string[] = [];
    let currentPage = '';

    words.forEach(word => {
      const potentialPage = currentPage ? currentPage + ' ' + word : word;

      if (potentialPage.length > charsPerPage) {
        pages.push(currentPage);
        currentPage = word;
      } else {
        currentPage = potentialPage;
      }
    });

    if (currentPage) {
      if (pages.length > 0 && currentPage.length < minLastPage) {
        pages[pages.length - 1] += ' ' + currentPage;
      } else {
        pages.push(currentPage);
      }
    }

    return pages;
  }
