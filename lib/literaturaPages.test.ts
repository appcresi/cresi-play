import { describe, expect, it } from 'vitest';
import { splitIntoPages } from '@/app/(routes)/literatura/utils/textUtils';
import { stories } from '@/app/(routes)/literatura/data/stories';

const words = (n: number, word = 'palabra') => Array.from({ length: n }, () => word).join(' ');

describe('splitIntoPages (cuentos de Literatura)', () => {
  it('corta en páginas sin pasarse del largo ni partir palabras', () => {
    const pages = splitIntoPages(words(600), 1200, 0);
    expect(pages.length).toBeGreaterThan(1);
    pages.forEach((p) => {
      expect(p.length).toBeLessThanOrEqual(1200);
      expect(p.split(' ').every((w) => w === 'palabra')).toBe(true);
    });
  });

  it('suma una última página muy corta a la anterior', () => {
    // 1200 caracteres justos + un resto de 2 palabras.
    const text = words(150, 'palabrá') + ' fin corto';
    const pages = splitIntoPages(text);
    expect(pages.at(-1)!.endsWith('fin corto')).toBe(true);
    expect(pages.every((p) => p.length >= 300)).toBe(true);
  });

  it('no pierde texto al juntar páginas', () => {
    for (const story of stories) {
      const pages = splitIntoPages(story.content[0]);
      expect(pages.join(' ')).toBe(story.content[0].split(' ').join(' '));
    }
  });

  it('ningún cuento termina en una página casi vacía', () => {
    for (const story of stories) {
      const pages = splitIntoPages(story.content[0]);
      expect(pages.at(-1)!.length, story.title).toBeGreaterThanOrEqual(300);
    }
  });

  it('un texto corto queda en una sola página', () => {
    expect(splitIntoPages('Hola mundo')).toEqual(['Hola mundo']);
  });
});
