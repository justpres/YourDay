import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { getContrastInkForCard, PAPER_FONTS } from '@/theme/tokens';
import type { DiceBearStyleId } from '@/types';
import { renderBotAvatarSvg } from './avatars';

interface BotAvatarProps {
  styleId: DiceBearStyleId;
  seed: string;
  label?: string;
  bgColor?: string;
  size?: number;
  borderColor?: string;
  style?: ViewStyle;
}

class AvatarSvgErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully show monogram badge if native SVG rendering fails
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function BotAvatar({
  styleId,
  seed,
  label,
  bgColor = '#FCE38A',
  size = 44,
  borderColor = 'rgba(43,48,58,0.18)',
  style,
}: BotAvatarProps) {
  const svgXml = useMemo(() => {
    try {
      return renderBotAvatarSvg(styleId, seed, bgColor);
    } catch {
      return null;
    }
  }, [styleId, seed, bgColor]);

  const [failedSvgXml, setFailedSvgXml] = useState<string | null>(null);
  const hasSvgError = failedSvgXml !== null && failedSvgXml === svgXml;

  const handleSvgError = useCallback(() => {
    setFailedSvgXml(svgXml);
  }, [svgXml]);

  const innerSize = Math.max(12, size - 3);
  const initial = (label || seed || '?').trim().charAt(0).toUpperCase() || '?';
  const fallbackColor = getContrastInkForCard(bgColor);

  const fallbackNode = (
    <Text
      style={[
        styles.fallbackInitial,
        {
          color: fallbackColor,
          fontSize: Math.max(10, Math.round(innerSize * 0.48)),
          fontFamily: PAPER_FONTS.uiBold,
        },
      ]}
    >
      {initial}
    </Text>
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
      {svgXml && !hasSvgError ? (
        <AvatarSvgErrorBoundary key={svgXml} fallback={fallbackNode}>
          <SvgXml
            xml={svgXml}
            width={innerSize}
            height={innerSize}
            onError={handleSvgError}
            fallback={fallbackNode}
          />
        </AvatarSvgErrorBoundary>
      ) : (
        fallbackNode
      )}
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
  fallbackInitial: {
    textAlign: 'center',
  },
});
