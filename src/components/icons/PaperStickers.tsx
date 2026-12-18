import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import type { BookCoverIconId, MoodId, SquadVibe } from '@/types';

class StickerErrorBoundary extends React.Component<
  { size: number; color: string; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully fall back to a subtle ink dot if native SVG fails on a device
  }

  render() {
    if (this.state.hasError) {
      const dotSize = Math.max(6, Math.round(this.props.size * 0.4));
      return (
        <View
          style={{
            width: this.props.size,
            height: this.props.size,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: this.props.color,
              opacity: 0.6,
            }}
          />
        </View>
      );
    }
    return this.props.children;
  }
}

interface BaseStickerProps {
  size?: number;
  inkColor?: string;
}

function StickerFrame({
  size,
  inkColor,
  children,
}: {
  size: number;
  inkColor: string;
  children: React.ReactNode;
}) {
  return (
    <StickerErrorBoundary size={size} color={inkColor}>
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        {children}
      </Svg>
    </StickerErrorBoundary>
  );
}

/**
 * Bespoke hand-drawn ink & washi pastel mood doodles (replaces OS emojis).
 */
export function MoodSticker({
  moodId,
  size = 20,
  inkColor = '#2B303A',
}: BaseStickerProps & { moodId: MoodId }) {
  switch (moodId) {
    case 'peaceful':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 6 22 C 6 12, 13 6, 22 6 C 22 15, 16 22, 6 22 Z"
            fill="#C7E6C1"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M 6 22 C 10 17, 14 13, 19 9"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <Path
            d="M 11 16 L 15 16"
            stroke={inkColor}
            strokeWidth={1.3}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'happy':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={14} cy={14} r={6.2} fill="#FCE38A" stroke={inkColor} strokeWidth={1.7} />
          <Path
            d="M 14 3.5 V 5.8 M 14 22.2 V 24.5 M 3.5 14 H 5.8 M 22.2 14 H 24.5 M 6.8 6.8 L 8.4 8.4 M 19.6 19.6 L 21.2 21.2 M 21.2 6.8 L 19.6 8.4 M 8.4 19.6 L 6.8 21.2"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
          <Path
            d="M 11.7 13.4 C 12 13, 12.4 13, 12.6 13.4 M 15.4 13.4 C 15.7 13, 16.1 13, 16.3 13.4"
            stroke={inkColor}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
          <Path
            d="M 11.8 15.6 C 12.8 16.9, 15.2 16.9, 16.2 15.6"
            stroke={inkColor}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'cozy':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 6 12 H 19 V 18.5 C 19 21.2, 16.8 23, 14 23 H 11 C 8.2 23, 6 21.2, 6 18.5 Z"
            fill="#EBD3B4"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Path
            d="M 19 13.5 H 21.2 C 22.7 13.5, 23.6 14.5, 23.6 16 C 23.6 17.5, 22.5 18.6, 21 18.6 H 19"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
          <Path
            d="M 10 8.8 C 9.4 7.4, 10.7 6.5, 10.2 5 M 14.5 8.8 C 13.9 7.4, 15.2 6.5, 14.7 5"
            stroke={inkColor}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'proud':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 14 4 L 16.3 11.2 L 23.5 13.5 L 16.3 15.8 L 14 23 L 11.7 15.8 L 4.5 13.5 L 11.7 11.2 Z"
            fill="#F9C99B"
            stroke={inkColor}
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <Circle cx={21.5} cy={6.5} r={1.4} fill="#FCE38A" stroke={inkColor} strokeWidth={1.1} />
        </StickerFrame>
      );
    case 'silly':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={14} cy={14} r={9.2} fill="#FADADD" stroke={inkColor} strokeWidth={1.7} />
          <Circle cx={10.8} cy={12} r={1.2} fill={inkColor} />
          <Path
            d="M 15.6 11.6 L 18.4 12.6 L 15.6 13.4"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M 10.4 16.4 C 12 18.6, 16 18.6, 17.6 16.2"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <Path
            d="M 14.2 17.6 C 14.2 19.8, 16.6 19.8, 16.6 17.4"
            fill="#F29CB8"
            stroke={inkColor}
            strokeWidth={1.3}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'tired':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={13} cy={15} r={8.2} fill="#D9E2EC" stroke={inkColor} strokeWidth={1.7} />
          <Path
            d="M 9.2 14.2 C 10 15.4, 11.4 15.4, 12.1 14.2 M 14.2 14.2 C 15 15.4, 16.4 15.4, 17.1 14.2"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <Ellipse cx={13} cy={18.2} rx={1.6} ry={1.1} fill={inkColor} opacity={0.75} />
          <Path
            d="M 19.5 6.5 H 23.2 L 19.8 10.2 H 23.5"
            stroke={inkColor}
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'anxious':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={14} cy={14} r={9.5} fill="#E4DCF0" stroke={inkColor} strokeWidth={1.5} opacity={0.85} />
          <Path
            d="M 14 14 C 14.2 12.2, 16.4 12.2, 16.6 14 C 16.8 16.8, 12.2 17.8, 10.8 15.2 C 9.1 12.1, 12.2 8.4, 16 9.1 C 20.1 9.9, 21.2 15.1, 18.2 18.4 C 15.2 21.6, 9.6 21, 7.6 17.2"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'heavy':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 8.5 16.5 H 19.8 C 21.8 16.5, 23.2 15.1, 23.2 13.3 C 23.2 11.6, 21.9 10.3, 20.2 10.2 C 19.6 7.4, 17.2 5.6, 14.3 5.6 C 11.5 5.6, 9.3 7.5, 8.8 10.1 C 6.8 10.4, 5.4 11.9, 5.4 13.7 C 5.4 15.3, 6.8 16.5, 8.5 16.5 Z"
            fill="#C7D7E8"
            stroke={inkColor}
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <Path
            d="M 10.2 19.5 L 9.2 22.5 M 14.6 19.5 L 13.6 22.5 M 19 19.5 L 18 22.5"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'hungry':
    default:
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 5.5 14 H 22.5 C 22 19.5, 18.5 22.5, 14 22.5 C 9.5 22.5, 6 19.5, 5.5 14 Z"
            fill="#F6C8AE"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Path
            d="M 10 22.5 H 18"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinecap="round"
          />
          <Path
            d="M 14.5 12 L 22 5.5 M 17.2 12.2 L 23.5 8.2"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <Path
            d="M 9.2 10.8 C 8.6 9.5, 9.8 8.6, 9.3 7.2 M 12.6 10.4 C 12 9.1, 13.2 8.2, 12.7 6.8"
            stroke={inkColor}
            strokeWidth={1.3}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
  }
}

/**
 * Custom hand-drawn weather stamps.
 */
export function WeatherSticker({
  weatherId,
  size = 18,
  inkColor = '#2B303A',
}: BaseStickerProps & { weatherId: string }) {
  switch (weatherId) {
    case 'sunny':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={14} cy={14} r={5.4} fill="#FCE38A" stroke={inkColor} strokeWidth={1.7} />
          <Path
            d="M 14 4 V 6.4 M 14 21.6 V 24 M 4 14 H 6.4 M 21.6 14 H 24 M 7 7 L 8.8 8.8 M 19.2 19.2 L 21 21 M 21 7 L 19.2 8.8 M 8.8 19.2 L 7 21"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'rainy':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 8 16 H 20 C 21.9 16, 23.2 14.6, 23.2 12.9 C 23.2 11.2, 21.9 9.9, 20.1 9.8 C 19.5 7.2, 17.2 5.5, 14.4 5.5 C 11.6 5.5, 9.4 7.3, 8.9 9.8 C 6.9 10, 5.4 11.5, 5.4 13.3 C 5.4 14.9, 6.6 16, 8 16 Z"
            fill="#D6ECFA"
            stroke={inkColor}
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <Path
            d="M 10 19.2 L 9 22.4 M 14.5 19.2 L 13.5 22.4 M 19 19.2 L 18 22.4"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'cloudy':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 7.8 19.2 H 20.4 C 22.5 19.2, 24 17.7, 24 15.8 C 24 14, 22.6 12.6, 20.6 12.4 C 20 9.4, 17.4 7.5, 14.3 7.5 C 11.2 7.5, 8.7 9.6, 8.2 12.5 C 6 12.8, 4.4 14.4, 4.4 16.3 C 4.4 18, 5.9 19.2, 7.8 19.2 Z"
            fill="#E6EDF4"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'breezy':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 4.5 11.5 H 17.5 C 19.5 11.5, 20.8 10.2, 20.8 8.7 C 20.8 7.3, 19.5 6.2, 18 6.4"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinecap="round"
          />
          <Path
            d="M 4.5 16 H 21 C 22.8 16, 23.8 17.2, 23.8 18.6 C 23.8 20.1, 22.4 21.1, 20.8 20.8"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinecap="round"
          />
          <Path
            d="M 7 20.5 H 14.5"
            stroke="#8FB996"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'golden_hour':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 7.5 18 C 7.5 14.2, 10.4 11.4, 14 11.4 C 17.6 11.4, 20.5 14.2, 20.5 18 Z"
            fill="#F9C99B"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Path
            d="M 4 18 H 24 M 7 21.5 H 21 M 14 6 V 8.5 M 8.2 8.6 L 9.8 10.2 M 19.8 8.6 L 18.2 10.2"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'starry_night':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 19.5 17.2 C 15 18.4, 10.5 15.2, 10.6 10.4 C 10.7 8.4, 11.5 6.8, 12.8 5.6 C 8.4 6.2, 5.2 10.2, 5.6 14.8 C 6 19.6, 10.2 23, 15 22.5 C 17.5 22.2, 19.6 20.8, 20.9 18.8 C 20.5 18.2, 20 17.6, 19.5 17.2 Z"
            fill="#D6ECFA"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Path
            d="M 19.5 7 L 20.2 9.2 L 22.4 9.8 L 20.2 10.5 L 19.5 12.7 L 18.8 10.5 L 16.6 9.8 L 18.8 9.2 Z"
            fill="#FCE38A"
            stroke={inkColor}
            strokeWidth={1.1}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'cozy_indoors':
    default:
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Rect
            x={9.2}
            y={12.5}
            width={9.6}
            height={10.5}
            rx={2.5}
            fill="#FCE38A"
            stroke={inkColor}
            strokeWidth={1.7}
          />
          <Path
            d="M 14 5.2 C 15.8 7.4, 16.3 9.2, 15.6 10.6 C 14.9 11.7, 13.1 11.7, 12.4 10.6 C 11.7 9.2, 12.2 7.4, 14 5.2 Z"
            fill="#F6B28B"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
  }
}

/**
 * Custom hand-drawn Squad Vibe charms.
 */
export function VibeSticker({
  vibeId,
  size = 18,
  inkColor = '#2B303A',
}: BaseStickerProps & { vibeId: SquadVibe }) {
  switch (vibeId) {
    case 'hype_squad':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 14 4.2 L 16.2 11.1 L 23.2 13.5 L 16.2 15.8 L 14 22.8 L 11.8 15.8 L 4.8 13.5 L 11.8 11.1 Z"
            fill="#FCE38A"
            stroke={inkColor}
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <Circle cx={21.4} cy={6.8} r={1.5} fill="#FADADD" stroke={inkColor} strokeWidth={1.1} />
          <Circle cx={6.4} cy={20.6} r={1.3} fill="#D6ECFA" stroke={inkColor} strokeWidth={1.1} />
        </StickerFrame>
      );
    case 'quiet_comfort':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 14 22.2 C 14 22.2, 5.5 16.8, 5.5 11.2 C 5.5 8.1, 7.9 6, 10.6 6 C 12.2 6, 13.4 6.9, 14 8.1 C 14.6 6.9, 15.8 6, 17.4 6 C 20.1 6, 22.5 8.1, 22.5 11.2 C 22.5 16.8, 14 22.2, 14 22.2 Z"
            fill="#D9F2D0"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Path
            d="M 10.2 12.2 C 11.2 13.8, 16.8 13.8, 17.8 12.2"
            stroke={inkColor}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'playful_besties':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Ellipse cx={10.2} cy={14} rx={4.2} ry={5.4} fill="#FFFFFF" stroke={inkColor} strokeWidth={1.65} />
          <Ellipse cx={18.6} cy={14} rx={4.2} ry={5.4} fill="#FFFFFF" stroke={inkColor} strokeWidth={1.65} />
          <Circle cx={11.4} cy={14.2} r={1.9} fill={inkColor} />
          <Circle cx={19.8} cy={14.2} r={1.9} fill={inkColor} />
          <Circle cx={12} cy={13.5} r={0.6} fill="#FFFFFF" />
          <Circle cx={20.4} cy={13.5} r={0.6} fill="#FFFFFF" />
        </StickerFrame>
      );
    case 'silent_presence':
    default:
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 14 21.8 C 14 21.8, 6 16.6, 6 11.4 C 6 8.6, 8.2 6.6, 10.8 6.6 C 12.3 6.6, 13.4 7.4, 14 8.5 C 14.6 7.4, 15.7 6.6, 17.2 6.6 C 19.8 6.6, 22 8.6, 22 11.4 C 22 16.6, 14 21.8, 14 21.8 Z"
            fill="#F7F3EA"
            stroke={inkColor}
            strokeWidth={1.65}
            strokeDasharray="2.5 2"
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
  }
}

export type NotebookGlyphKind =
  | BookCoverIconId
  | 'notebook'
  | 'pencil'
  | 'note'
  | 'ember'
  | 'capsule'
  | 'chapter'
  | 'sparkle'
  | 'theme_day'
  | 'theme_midnight'
  | 'theme_system'
  | 'paper_ruled'
  | 'paper_dots'
  | 'paper_blank';

/**
 * Custom hand-drawn notebook icons, book cover emblems, and Vault theme/paper mini previews.
 */
export function NotebookGlyph({
  kind,
  size = 20,
  inkColor = '#2B303A',
  accentColor = '#FCE38A',
}: BaseStickerProps & { kind: NotebookGlyphKind; accentColor?: string }) {
  switch (kind) {
    case 'notebook':
    case 'book':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Rect
            x={6.2}
            y={4.5}
            width={15.6}
            height={19}
            rx={2.5}
            fill={accentColor}
            stroke={inkColor}
            strokeWidth={1.7}
          />
          <Line x1={10} y1={4.8} x2={10} y2={23.2} stroke={inkColor} strokeWidth={1.6} />
          <Line x1={13} y1={10.5} x2={18.5} y2={10.5} stroke={inkColor} strokeWidth={1.4} strokeLinecap="round" />
          <Line x1={13} y1={14.5} x2={17.2} y2={14.5} stroke={inkColor} strokeWidth={1.4} strokeLinecap="round" />
        </StickerFrame>
      );
    case 'pencil':
    case 'feather':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 18.6 5.2 L 22.8 9.4 L 11 21.2 L 5.6 22.4 L 6.8 17 Z"
            fill={accentColor}
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Line x1={15.6} y1={8.2} x2={19.8} y2={12.4} stroke={inkColor} strokeWidth={1.5} />
        </StickerFrame>
      );
    case 'note':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 6 5.5 H 22 V 17.5 L 17.5 22 H 6 Z"
            fill={accentColor}
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          <Path
            d="M 17.5 22 V 17.5 H 22"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <Line x1={9.5} y1={10.5} x2={18.5} y2={10.5} stroke={inkColor} strokeWidth={1.4} strokeLinecap="round" />
          <Line x1={9.5} y1={14.2} x2={15.5} y2={14.2} stroke={inkColor} strokeWidth={1.4} strokeLinecap="round" />
        </StickerFrame>
      );
    case 'ember':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 14.5 4.5 C 18.6 8.2, 20.6 11.8, 20.4 15.6 C 20.2 19.7, 17.4 22.8, 13.8 22.8 C 10.2 22.8, 7.6 19.9, 7.8 16.1 C 8 13.4, 9.6 11.4, 11.2 9.8 C 11.1 11.6, 11.9 12.6, 12.8 12.6 C 12.6 9.5, 13.4 6.8, 14.5 4.5 Z"
            fill="#F4A38C"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'capsule':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 8 5 H 20 M 8 23 H 20 M 9.5 5 C 9.5 10.2, 14 11.8, 14 14 C 14 16.2, 9.5 17.8, 9.5 23 M 18.5 5 C 18.5 10.2, 14 11.8, 14 14 C 14 16.2, 18.5 17.8, 18.5 23"
            fill={accentColor}
            fillOpacity={0.55}
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'chapter':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 8.5 5 H 19.5 V 22.5 L 14 18.6 L 8.5 22.5 Z"
            fill={accentColor}
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'sparkle':
    case 'star':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 14 4.5 L 16.4 11.4 L 23.2 14 L 16.4 16.6 L 14 23.5 L 11.6 16.6 L 4.8 14 L 11.6 11.4 Z"
            fill={accentColor}
            stroke={inkColor}
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'coffee':
      return <MoodSticker moodId="cozy" size={size} inkColor={inkColor} />;
    case 'leaf':
      return <MoodSticker moodId="peaceful" size={size} inkColor={inkColor} />;
    case 'moon':
      return <WeatherSticker weatherId="starry_night" size={size} inkColor={inkColor} />;
    case 'sun':
      return <WeatherSticker weatherId="sunny" size={size} inkColor={inkColor} />;
    case 'heart':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 14 22 C 14 22, 5.8 16.6, 5.8 11.2 C 5.8 8.3, 8 6.2, 10.6 6.2 C 12.2 6.2, 13.4 7, 14 8.2 C 14.6 7, 15.8 6.2, 17.4 6.2 C 20 6.2, 22.2 8.3, 22.2 11.2 C 22.2 16.6, 14 22, 14 22 Z"
            fill={accentColor}
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'compass':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={14} cy={14} r={9.2} fill={accentColor} stroke={inkColor} strokeWidth={1.7} />
          <Path
            d="M 17.6 10.4 L 15.4 15.4 L 10.4 17.6 L 12.6 12.6 Z"
            fill="#FFFFFF"
            stroke={inkColor}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'theme_day':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={14} cy={14} r={5.2} fill="#FCE38A" stroke={inkColor} strokeWidth={1.7} />
          <Path
            d="M 14 4.2 V 6.5 M 14 21.5 V 23.8 M 4.2 14 H 6.5 M 21.5 14 H 23.8 M 7.1 7.1 L 8.8 8.8 M 19.2 19.2 L 20.9 20.9 M 20.9 7.1 L 19.2 8.8 M 8.8 19.2 L 7.1 20.9"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </StickerFrame>
      );
    case 'theme_midnight':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 19.6 17.4 C 15.2 18.6, 10.8 15.4, 10.9 10.6 C 11 8.8, 11.8 7.2, 13 6 C 8.6 6.5, 5.4 10.4, 5.8 15 C 6.2 19.6, 10.2 22.8, 14.8 22.4 C 17.4 22.1, 19.4 20.8, 20.8 18.8 Z"
            fill="#D6ECFA"
            stroke={inkColor}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </StickerFrame>
      );
    case 'theme_system':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Circle cx={14} cy={14} r={8.6} fill="#FDFBF7" stroke={inkColor} strokeWidth={1.7} />
          <Path d="M 14 5.4 A 8.6 8.6 0 0 1 14 22.6 Z" fill={inkColor} />
        </StickerFrame>
      );
    case 'paper_ruled':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Rect x={5} y={4.5} width={18} height={19} rx={2.5} fill="#FDFBF7" stroke={inkColor} strokeWidth={1.6} />
          <Line x1={9} y1={5.3} x2={9} y2={22.7} stroke="#E08B8B" strokeWidth={1.3} />
          <Line x1={5.8} y1={10} x2={22.2} y2={10} stroke="#9EB2C6" strokeWidth={1.1} />
          <Line x1={5.8} y1={14.2} x2={22.2} y2={14.2} stroke="#9EB2C6" strokeWidth={1.1} />
          <Line x1={5.8} y1={18.4} x2={22.2} y2={18.4} stroke="#9EB2C6" strokeWidth={1.1} />
        </StickerFrame>
      );
    case 'paper_dots':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Rect x={5} y={4.5} width={18} height={19} rx={2.5} fill="#FDFBF7" stroke={inkColor} strokeWidth={1.6} />
          <Circle cx={10} cy={10} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={14} cy={10} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={18} cy={10} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={10} cy={14} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={14} cy={14} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={18} cy={14} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={10} cy={18} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={14} cy={18} r={1.15} fill={inkColor} opacity={0.65} />
          <Circle cx={18} cy={18} r={1.15} fill={inkColor} opacity={0.65} />
        </StickerFrame>
      );
    case 'paper_blank':
    default:
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 5.5 4.5 H 18 L 22.5 9 V 23.5 H 5.5 Z"
            fill="#FDFBF7"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path d="M 18 4.5 V 9 H 22.5" stroke={inkColor} strokeWidth={1.4} strokeLinejoin="round" />
        </StickerFrame>
      );
  }
}

/**
 * Maps any stored bot reaction token (backward-compatible with existing SQLite emoji strings)
 * into a custom hand-drawn notebook SVG sticker.
 */
export function ReactionSticker({
  reactionKey,
  size = 24,
  inkColor = '#2B303A',
}: BaseStickerProps & { reactionKey: string }) {
  const key = reactionKey.trim();
  switch (key) {
    case '☕':
      return <MoodSticker moodId="cozy" size={size} inkColor={inkColor} />;
    case '🧋':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Path
            d="M 8.5 10 H 19.5 L 18 22.5 H 10 Z"
            fill="#F3D6B5"
            stroke={inkColor}
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <Line x1={7.2} y1={10} x2={20.8} y2={10} stroke={inkColor} strokeWidth={1.7} strokeLinecap="round" />
          <Line x1={15.2} y1={10} x2={16.6} y2={4.8} stroke={inkColor} strokeWidth={1.7} strokeLinecap="round" />
          <Circle cx={12} cy={19.6} r={1.2} fill={inkColor} />
          <Circle cx={14.5} cy={18.6} r={1.2} fill={inkColor} />
          <Circle cx={16.5} cy={19.8} r={1.2} fill={inkColor} />
        </StickerFrame>
      );
    case '✨':
    case '🎉':
      return <VibeSticker vibeId="hype_squad" size={size} inkColor={inkColor} />;
    case '💛':
      return <NotebookGlyph kind="heart" size={size} inkColor={inkColor} accentColor="#FCE38A" />;
    case '🤍':
    case '♡':
      return <NotebookGlyph kind="heart" size={size} inkColor={inkColor} accentColor="#F7F3EA" />;
    case '🫶':
      return <NotebookGlyph kind="heart" size={size} inkColor={inkColor} accentColor="#FADADD" />;
    case '🫂':
      return <VibeSticker vibeId="quiet_comfort" size={size} inkColor={inkColor} />;
    case '🌿':
      return <MoodSticker moodId="peaceful" size={size} inkColor={inkColor} />;
    case '🌙':
      return <WeatherSticker weatherId="starry_night" size={size} inkColor={inkColor} />;
    case '☁️':
    case '☁':
      return <WeatherSticker weatherId="cloudy" size={size} inkColor={inkColor} />;
    case '🌧️':
    case '🌧':
      return <WeatherSticker weatherId="rainy" size={size} inkColor={inkColor} />;
    case '👀':
      return <VibeSticker vibeId="playful_besties" size={size} inkColor={inkColor} />;
    case '🐾':
      return (
        <StickerFrame size={size} inkColor={inkColor}>
          <Ellipse cx={14} cy={17.5} rx={4.8} ry={3.8} fill="#FADADD" stroke={inkColor} strokeWidth={1.6} />
          <Circle cx={8.2} cy={12.4} r={1.9} fill="#FADADD" stroke={inkColor} strokeWidth={1.5} />
          <Circle cx={12.1} cy={9.6} r={1.9} fill="#FADADD" stroke={inkColor} strokeWidth={1.5} />
          <Circle cx={16.2} cy={9.6} r={1.9} fill="#FADADD" stroke={inkColor} strokeWidth={1.5} />
          <Circle cx={19.8} cy={12.4} r={1.9} fill="#FADADD" stroke={inkColor} strokeWidth={1.5} />
        </StickerFrame>
      );
    case '😂':
      return <MoodSticker moodId="silly" size={size} inkColor={inkColor} />;
    case '👏':
      return <MoodSticker moodId="proud" size={size} inkColor={inkColor} />;
    default:
      return <NotebookGlyph kind="sparkle" size={size} inkColor={inkColor} accentColor="#FCE38A" />;
  }
}
