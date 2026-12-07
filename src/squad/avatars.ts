import { createAvatar } from '@dicebear/core';
import * as lorelei from '@dicebear/lorelei';
import * as notionists from '@dicebear/notionists';
import * as openPeeps from '@dicebear/open-peeps';
import * as thumbs from '@dicebear/thumbs';
import type { DiceBearStyleId, IAvatarSvgProvider } from '@/types';

const MAX_SVG_CACHE_SIZE = 64;
const svgCache = new Map<string, string>();

function stripHash(hex?: string): string[] | undefined {
  if (!hex) return undefined;
  const cleaned = hex.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [cleaned];
  }
  return undefined;
}

function sanitizeDiceBearSvg(rawSvg: string): string {
  return rawSvg
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/\sstyle="mix-blend-mode:[^"]*"/gi, '');
}

export function renderBotAvatarSvg(
  style: DiceBearStyleId,
  seed: string,
  bgColor?: string,
): string {
  const key = `${style}::${seed}::${bgColor ?? ''}`;
  const cached = svgCache.get(key);
  if (cached) {
    // Refresh recency for simple LRU eviction
    svgCache.delete(key);
    svgCache.set(key, cached);
    return cached;
  }

  const backgroundColor = stripHash(bgColor);
  let rawSvg: string;

  switch (style) {
    case 'open-peeps':
      rawSvg = createAvatar(openPeeps, { seed, backgroundColor, clip: false }).toString();
      break;
    case 'lorelei':
      rawSvg = createAvatar(lorelei, { seed, backgroundColor, clip: false }).toString();
      break;
    case 'thumbs':
      rawSvg = createAvatar(thumbs, { seed, backgroundColor, clip: false }).toString();
      break;
    case 'notionists':
    default:
      rawSvg = createAvatar(notionists, {
        seed,
        backgroundColor,
        clip: false,
        glassesProbability: 0,
        bodyIconProbability: 0,
      }).toString();
      break;
  }

  const svg = sanitizeDiceBearSvg(rawSvg);

  if (svgCache.size >= MAX_SVG_CACHE_SIZE) {
    const oldestKey = svgCache.keys().next().value;
    if (oldestKey !== undefined) {
      svgCache.delete(oldestKey);
    }
  }
  svgCache.set(key, svg);
  return svg;
}

export const avatarSvgProvider: IAvatarSvgProvider = {
  renderBotSvg: renderBotAvatarSvg,
};
