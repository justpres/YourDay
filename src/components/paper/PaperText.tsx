import React from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { getSafeTextMetrics, type PaperTextVariant } from '@/theme/tokens';

export interface PaperTextProps extends TextProps {
  variant?: PaperTextVariant;
  centered?: boolean;
}

const DEFAULT_FONT_SIZE: Record<PaperTextVariant, number> = {
  display: 28,
  hand: 17,
  uiRegular: 14,
  uiSemiBold: 13,
  uiBold: 13,
};

/**
 * Typography wrapper that protects slanted handwriting fonts (Caveat, PatrickHand)
 * from right-edge glyph clipping on Android TextView / BoringLayout / StaticLayout.
 *
 * Android's AppCompatTextView subtracts horizontal padding back out when creating
 * its internal Layout, so overhang margin must live inside the text layout itself
 * via native U+00A0 (present in both Caveat & PatrickHand at ~24% em) combined
 * with `textBreakStrategy="simple"` and safe vertical lineHeight.
 */
export function PaperText({
  variant = 'uiRegular',
  centered,
  style,
  children,
  textBreakStrategy = 'simple',
  ...rest
}: PaperTextProps) {
  const flat = StyleSheet.flatten(style);
  const resolvedFontSize = flat?.fontSize ?? DEFAULT_FONT_SIZE[variant];
  const isCentered = centered ?? flat?.textAlign === 'center';
  const safeMetrics = getSafeTextMetrics(variant, resolvedFontSize, isCentered);
  const isHandwriting = variant === 'display' || variant === 'hand';
  const hasContent = children !== null && children !== undefined && children !== '';

  const mergedStyle = [
    safeMetrics,
    style,
    {
      fontFamily: safeMetrics.fontFamily,
      ...(safeMetrics.lineHeight
        ? {
            lineHeight: Math.max(
              safeMetrics.lineHeight,
              typeof flat?.lineHeight === 'number' ? flat.lineHeight : 0,
            ),
          }
        : null),
    },
  ];

  return (
    <Text textBreakStrategy={textBreakStrategy} style={mergedStyle} {...rest}>
      {isHandwriting && hasContent && isCentered ? '\u00A0' : null}
      {children}
      {isHandwriting && hasContent ? '\u00A0' : null}
    </Text>
  );
}
