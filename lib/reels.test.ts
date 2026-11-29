import { describe, expect, it } from 'vitest';
import { REELS, REEL_POINTS, getReelById, reelEmbedUrl, reelThumbnail, reelTopics, watchReel } from './reels';

describe('lista de reels', () => {
  it('cada reel tiene un ID de YouTube válido y no se repite', () => {
    const ids = REELS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^[A-Za-z0-9_-]{11}$/));
  });

  it('cada reel tiene título, tema, descripción y ciclo', () => {
    REELS.forEach((r) => {
      expect(r.title.trim(), r.id).not.toBe('');
      expect(r.topic.trim(), r.id).not.toBe('');
      expect(r.description.trim(), r.id).not.toBe('');
      expect(r.ageCycles.length, r.id).toBeGreaterThan(0);
    });
  });
});

describe('ayudas de reels', () => {
  it('busca por ID', () => {
    expect(getReelById(REELS[0].id)?.title).toBe(REELS[0].title);
    expect(getReelById('noexiste123')).toBeUndefined();
    expect(getReelById(undefined)).toBeUndefined();
  });

  it('cada reel da puntos solo la primera vez', () => {
    const first = watchReel(undefined, 'aaa');
    expect(first).toEqual({ watched: ['aaa'], points: REEL_POINTS });
    expect(watchReel(first.watched, 'aaa')).toEqual({ watched: ['aaa'], points: 0 });
    expect(watchReel(first.watched, 'bbb')).toEqual({ watched: ['aaa', 'bbb'], points: REEL_POINTS });
  });

  it('lista los temas sin repetir', () => {
    const reels = [
      { ...REELS[0], id: 'a', topic: 'Prevención' },
      { ...REELS[0], id: 'b', topic: 'Vínculos' },
      { ...REELS[0], id: 'c', topic: 'Prevención' },
    ];
    expect(reelTopics(reels)).toEqual(['Prevención', 'Vínculos']);
  });

  it('usa el reproductor sin cookies y la miniatura de YouTube', () => {
    expect(reelEmbedUrl('LepJO6Wftj0')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/LepJO6Wftj0\?.*autoplay=1/);
    expect(reelEmbedUrl('LepJO6Wftj0', { autoplay: false })).not.toContain('autoplay');
    expect(reelThumbnail('LepJO6Wftj0')).toBe('https://i.ytimg.com/vi/LepJO6Wftj0/hqdefault.jpg');
  });
});
