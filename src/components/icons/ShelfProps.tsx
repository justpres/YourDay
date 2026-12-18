import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';

class PropErrorBoundary extends React.Component<
  { width: number; height: number; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully hide decorative shelf prop if native SVG fails on a device
  }

  render() {
    if (this.state.hasError) {
      return <View style={{ width: this.props.width, height: this.props.height }} />;
    }
    return this.props.children;
  }
}

interface ShelfPropProps {
  dark?: boolean;
  scale?: number;
}

/**
 * Cozy terracotta potted succulent/pothos resting on an open shelf spot.
 */
export function PottedPlantProp({ dark = false, scale = 1 }: ShelfPropProps) {
  const width = Math.round(48 * scale);
  const height = Math.round(58 * scale);
  const ink = dark ? '#2A211B' : '#3A2E25';
  const potMain = dark ? '#AE5E43' : '#C96B4B';
  const potRim = dark ? '#C27154' : '#DA8060';
  const leafDark = dark ? '#5A7B5C' : '#7BA07D';
  const leafLight = dark ? '#7EA37F' : '#A9CCA7';

  return (
    <PropErrorBoundary width={width} height={height}>
      <Svg width={width} height={height} viewBox="0 0 48 58" fill="none">
        {/* Soft contact shadow on wood */}
        <Ellipse cx={24} cy={55.5} rx={14} ry={2.2} fill="rgba(0,0,0,0.22)" />
        {/* Stems & leaves */}
        <Path
          d="M 24 32 C 21 22, 13 18, 9 12 C 16 11, 22 16, 24 26 Z"
          fill={leafDark}
          stroke={ink}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path
          d="M 24 31 C 27 21, 35 16, 39 11 C 32 10, 26 16, 24 25 Z"
          fill={leafLight}
          stroke={ink}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path
          d="M 24 31 C 20 20, 21 10, 25 4 C 29 10, 29 20, 24 31 Z"
          fill={leafLight}
          stroke={ink}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path
          d="M 24 32 C 16 28, 10 27, 6 24 C 11 21, 18 24, 24 30 Z"
          fill={leafDark}
          stroke={ink}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Path
          d="M 24 32 C 32 28, 38 28, 42 25 C 37 22, 30 24, 24 30 Z"
          fill={leafDark}
          stroke={ink}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        {/* Terracotta pot body */}
        <Path
          d="M 13.5 34 L 34.5 34 L 31.8 54 C 31.5 55, 30.6 55.5, 29.5 55.5 L 18.5 55.5 C 17.4 55.5, 16.5 55, 16.2 54 Z"
          fill={potMain}
          stroke={ink}
          strokeWidth={1.7}
          strokeLinejoin="round"
        />
        {/* Pot rim */}
        <Rect
          x={11.5}
          y={29.5}
          width={25}
          height={5.5}
          rx={2}
          fill={potRim}
          stroke={ink}
          strokeWidth={1.7}
        />
        {/* Subtle ceramic shine */}
        <Line
          x1={18}
          y1={38.5}
          x2={19.2}
          y2={50}
          stroke="rgba(255,250,240,0.35)"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      </Svg>
    </PropErrorBoundary>
  );
}

/**
 * Warm ceramic study mug with gentle hand-drawn steam curls.
 */
export function CeramicMugProp({ dark = false, scale = 1 }: ShelfPropProps) {
  const width = Math.round(44 * scale);
  const height = Math.round(46 * scale);
  const ink = dark ? '#2A211B' : '#3A2E25';
  const mugFill = dark ? '#DDD3BE' : '#FAF4E8';
  const bandFill = dark ? '#D4A553' : '#FCE38A';
  const steamColor = dark ? 'rgba(237,232,223,0.45)' : 'rgba(110,116,126,0.45)';

  return (
    <PropErrorBoundary width={width} height={height}>
      <Svg width={width} height={height} viewBox="0 0 44 46" fill="none">
        <Ellipse cx={20} cy={43.8} rx={13} ry={2} fill="rgba(0,0,0,0.22)" />
        {/* Steam curls */}
        <Path
          d="M 15.5 14 C 14 11, 17 9, 15.5 6"
          stroke={steamColor}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <Path
          d="M 21.5 13 C 20 9.5, 23 7.5, 21.5 4"
          stroke={steamColor}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <Path
          d="M 27 14.5 C 25.8 11.5, 28.4 9.8, 27 7"
          stroke={steamColor}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        {/* Handle */}
        <Path
          d="M 30 22.5 C 36.5 22.5, 37.5 34.5, 30 35"
          stroke={ink}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        <Path
          d="M 30 22.5 C 35.5 22.5, 36.4 34.5, 30 35"
          stroke={mugFill}
          strokeWidth={0.9}
          strokeLinecap="round"
        />
        {/* Mug body */}
        <Rect
          x={8.5}
          y={18.5}
          width={22.5}
          height={24.5}
          rx={4.5}
          fill={mugFill}
          stroke={ink}
          strokeWidth={1.7}
        />
        {/* Washi decorative stripe */}
        <Rect x={9.4} y={27.5} width={20.7} height={5.5} fill={bandFill} />
        <Line x1={9.4} y1={27.5} x2={30.1} y2={27.5} stroke={ink} strokeWidth={1.1} />
        <Line x1={9.4} y1={33} x2={30.1} y2={33} stroke={ink} strokeWidth={1.1} />
      </Svg>
    </PropErrorBoundary>
  );
}

/**
 * Two horizontal stacked pocket notebooks with a small warm desk candle perched on top.
 */
export function StackedNotesProp({ dark = false, scale = 1 }: ShelfPropProps) {
  const width = Math.round(64 * scale);
  const height = Math.round(44 * scale);
  const ink = dark ? '#261E18' : '#3A2E25';
  const bottomBook = dark ? '#6B8298' : '#7F9C84';
  const topBook = dark ? '#B87A82' : '#D4A553';
  const pages = dark ? '#E6DEC9' : '#FAF5E8';
  const candle = dark ? '#F2E7D0' : '#FFFBF0';

  return (
    <PropErrorBoundary width={width} height={height}>
      <Svg width={width} height={height} viewBox="0 0 64 44" fill="none">
        <Ellipse cx={32} cy={41.8} rx={26} ry={2} fill="rgba(0,0,0,0.22)" />
        {/* Bottom horizontal journal */}
        <Rect
          x={6}
          y={30.5}
          width={52}
          height={10.5}
          rx={2.5}
          fill={bottomBook}
          stroke={ink}
          strokeWidth={1.6}
        />
        <Rect x={14} y={32.8} width={36} height={5.8} rx={1} fill={pages} />
        <Line x1={16} y1={35.7} x2={48} y2={35.7} stroke={ink} strokeWidth={0.8} opacity={0.45} />
        {/* Top slightly offset journal */}
        <Rect
          x={11}
          y={20.5}
          width={43}
          height={10}
          rx={2.5}
          fill={topBook}
          stroke={ink}
          strokeWidth={1.6}
        />
        <Rect x={18} y={22.8} width={29} height={5.4} rx={1} fill={pages} />
        {/* Tiny stubby candle resting on top */}
        <Rect
          x={26.5}
          y={10.5}
          width={11}
          height={10}
          rx={2}
          fill={candle}
          stroke={ink}
          strokeWidth={1.5}
        />
        {/* Gentle flame */}
        <Path
          d="M 32 2.5 C 34.4 5.2, 34.8 7.5, 33.8 9 C 33 10.1, 31 10.1, 30.2 9 C 29.2 7.5, 29.6 5.2, 32 2.5 Z"
          fill="#FCE38A"
          stroke={ink}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
        <Circle cx={32} cy={7.6} r={1.1} fill="#E0725E" />
      </Svg>
    </PropErrorBoundary>
  );
}

/**
 * Vintage brass L-shaped bookend anchoring upright spines on a wooden shelf.
 */
export function BrassBookendProp({ dark = false, scale = 1 }: ShelfPropProps) {
  const width = Math.round(24 * scale);
  const height = Math.round(52 * scale);
  const ink = dark ? '#241B14' : '#3A2E25';
  const brass = dark ? '#B8914B' : '#C99E52';
  const brassHighlight = dark ? '#D8B46D' : '#E7C47A';

  return (
    <PropErrorBoundary width={width} height={height}>
      <Svg width={width} height={height} viewBox="0 0 24 52" fill="none">
        <Path
          d="M 4 8 C 4 5.5, 6 4, 8.5 4 L 9.5 4 C 11.5 4, 12.5 5.5, 12.5 8 L 12.5 43.5 L 19.5 43.5 C 21 43.5, 22 44.5, 22 46 L 22 48.5 C 22 49.5, 21 50.5, 19.5 50.5 L 5.5 50.5 C 4.5 50.5, 4 49.8, 4 48.5 Z"
          fill={brass}
          stroke={ink}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path
          d="M 7.2 9 L 7.2 44.5"
          stroke={brassHighlight}
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        <Circle cx={8.2} cy={17} r={1.6} fill={brassHighlight} stroke={ink} strokeWidth={1} />
      </Svg>
    </PropErrorBoundary>
  );
}
