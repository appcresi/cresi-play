import localFont from 'next/font/local';

// Fredoka (títulos y números de los juegos), servida desde el repo en vez de
// next/font/google: así el build no depende de bajarla de Google Fonts. En
// GitHub Actions esa descarga empezó a romper el build de producción de
// Turbopack ("next/font/google queries have exactly one entry").
//
// Es la versión variable con el subconjunto latino (cubre el español), tal
// como la sirve Google para los pesos 600 y 700. Licencia SIL Open Font
// License 1.1, que permite incluirla en el proyecto.
export const fredoka = localFont({
  src: './Fredoka-latin.woff2',
  weight: '600 700',
  display: 'swap',
});
