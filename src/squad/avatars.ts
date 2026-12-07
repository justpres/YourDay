import { createAvatar } from '@dicebear/core';
import * as lorelei from '@dicebear/lorelei';
import * as notionists from '@dicebear/notionists';
import * as openPeeps from '@dicebear/open-peeps';
import * as thumbs from '@dicebear/thumbs';
import type { DiceBearStyleId, IAvatarSvgProvider } from '@/types';

const svgCache = new Map<string, string>();

function stripHash(hex?: string): string[] | undefined {
  if (!hex) return undefined;
  const cleaned = hex.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [cleaned];
  }
  return undefined;
}

export function renderBotAvatarSvg(
  style: DiceBearStyleId,
  seed: string,
  bgColor?: string,
): string {
  const key = `${style}::${seed}::${bgColor ?? ''}`;
  const cached = svgCache.get(key);
  if (cached) return cached;

  const backgroundColor = stripHash(bgColor);
  let svg: string;

  switch (style) {
    case 'open-peeps':
      svg = createAvatar(openPeeps, { seed, backgroundColor }).toString();
      break;
    case 'lorelei':
      svg = createAvatar(lorelei, { seed, backgroundColor }).toString();
      break;
    case 'thumbs':
      svg = createAvatar(thumbs, { seed, backgroundColor }).toString();
      break;
    case 'notionists':
    default:
      svg = createAvatar(notionists, { seed, backgroundColor }).toString();
      break;
  }

  svgCache.set(key, svg);
  return svg;
}

export const avatarSvgProvider: IAvatarSvgProvider = {
  renderBotSvg: renderBotAvatarSvg,
};
