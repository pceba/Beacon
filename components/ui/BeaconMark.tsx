import React, { memo, useId } from 'react';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

// Marca de Beacon (Faro Inferior): anillo de 7 tramos, 4 encendidos con destello radial
// sutil en el arco blanco inferior (las 6 en punto). Misma geometría que assets/icon.png.

type Props = {
  size?: number;
  color?: string;
  dimOpacity?: number;
  gleam?: boolean;
};

const SEGMENTS = 7;
const LIT = 4;
const GAP = 0.46;

const arcs = (() => {
  const c = 50;
  const r = 27;
  return Array.from({ length: SEGMENTS }, (_, index) => {
    const a0 = -Math.PI / 2 + (index * 2 * Math.PI) / SEGMENTS + GAP / 2;
    const a1 = -Math.PI / 2 + ((index + 1) * 2 * Math.PI) / SEGMENTS - GAP / 2;
    const x0 = (c + r * Math.cos(a0)).toFixed(2);
    const y0 = (c + r * Math.sin(a0)).toFixed(2);
    const x1 = (c + r * Math.cos(a1)).toFixed(2);
    const y1 = (c + r * Math.sin(a1)).toFixed(2);
    const mid = (a0 + a1) / 2;
    return {
      d: `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`,
      mx: c + r * Math.cos(mid),
      my: c + r * Math.sin(mid),
    };
  });
})();

const BOTTOM_ARC = arcs[LIT - 1];

export const BeaconMark = memo(({ size = 24, color = '#FFFFFF', dimOpacity = 0.24, gleam }: Props) => {
  const rawId = useId();
  const gleamId = `bm-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const showGleam = gleam ?? color.toUpperCase() === '#FFFFFF';

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {showGleam ? (
        <Defs>
          <RadialGradient id={gleamId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.9} />
            <Stop offset="38%" stopColor="#93C5FD" stopOpacity={0.44} />
            <Stop offset="100%" stopColor="#4C73FF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
      ) : null}
      {arcs.map((arc, index) => (
        <Path
          key={arc.d}
          d={arc.d}
          fill="none"
          stroke={color}
          strokeOpacity={index < LIT ? 1 : dimOpacity}
          strokeWidth={9.2}
          strokeLinecap="round"
        />
      ))}
      {showGleam ? (
        <>
          <Circle cx={BOTTOM_ARC.mx} cy={BOTTOM_ARC.my} r={22} fill={`url(#${gleamId})`} />
          <Path d={BOTTOM_ARC.d} fill="none" stroke={color} strokeWidth={10.2} strokeLinecap="round" />
        </>
      ) : null}
    </Svg>
  );
});
