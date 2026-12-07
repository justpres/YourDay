import React, { useMemo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { DiceBearStyleId } from '@/types';
import { renderBotAvatarSvg } from './avatars';

interface BotAvatarProps {
  styleId: DiceBearStyleId;
  seed: string;
  bgColor?: string;
  size?: number;
  borderColor?: string;
  style?: ViewStyle;
}

export function BotAvatar({
  styleId,
  seed,
  bgColor = '#FCE38A',
  size = 44,
  borderColor = 'rgba(43,48,58,0.18)',
  style,
}: BotAvatarProps) {
  const svgXml = useMemo(
    () => renderBotAvatarSvg(styleId, seed, bgColor),
    [styleId, seed, bgColor],
  );

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bgColor,
          borderColor,
        },
        style,
      ]}
    >
      <SvgXml xml={svgXml} width={size} height={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    overflow: 'hidden',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
