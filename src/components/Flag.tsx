/**
 * Country flags for race weekends, drawn simply in SVG (30×20) so they look the same everywhere
 * and need no images. Plus the weekend backdrop: the banner washed in the flag's colours with a big
 * waving flag, and a gold frame and shine for the Crown Jewels.
 */
import React, { useId, useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Mask, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { FLAG_COLORS, type Country } from '@/lib/flags';
import { isCrownJewel } from '@/lib/events';
import { Shimmer, useReducedMotion } from './CardFx';

const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.42 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');

const hStripes = (cols: string[], weights?: number[]) => {
  const w = weights ?? cols.map(() => 1);
  const total = w.reduce((a, b) => a + b, 0);
  let y = 0;
  return cols.map((col, i) => {
    const h = (w[i] / total) * 20;
    const r = <Rect key={i} x={0} y={y} width={30} height={h + 0.05} fill={col} />;
    y += h;
    return r;
  });
};
const vStripes = (cols: string[], weights?: number[]) => {
  const w = weights ?? cols.map(() => 1);
  const total = w.reduce((a, b) => a + b, 0);
  let x = 0;
  return cols.map((col, i) => {
    const wd = (w[i] / total) * 30;
    const r = <Rect key={i} x={x} y={0} width={wd + 0.05} height={20} fill={col} />;
    x += wd;
    return r;
  });
};
const unionJack = (w = 30, h = 20) => (
  <G>
    <Rect x={0} y={0} width={w} height={h} fill="#012169" />
    <Path d={`M0 0 L${w} ${h} M${w} 0 L0 ${h}`} stroke="#FFFFFF" strokeWidth={h * 0.2} />
    <Path d={`M0 0 L${w} ${h} M${w} 0 L0 ${h}`} stroke="#C8102E" strokeWidth={h * 0.07} />
    <Path d={`M${w / 2} 0 V${h} M0 ${h / 2} H${w}`} stroke="#FFFFFF" strokeWidth={h * 0.33} />
    <Path d={`M${w / 2} 0 V${h} M0 ${h / 2} H${w}`} stroke="#C8102E" strokeWidth={h * 0.2} />
  </G>
);
/** a white band with a serrated edge at the hoist (Bahrain, Qatar) */
const serrated = (bg: string, points: number, edge: number) => (
  <G>
    <Rect x={0} y={0} width={30} height={20} fill={bg} />
    <Polygon points={`0,0 ${Array.from({ length: points * 2 + 1 }, (_, i) => `${i % 2 ? edge + 3 : edge},${(i * 20) / (points * 2)}`).join(' ')} 0,20`} fill="#FFFFFF" />
  </G>
);

function FlagArt({ country }: { country: Country }) {
  switch (country) {
    case 'italy': return <>{vStripes(['#009246', '#FFFFFF', '#CE2B37'])}</>;
    case 'belgium': return <>{vStripes(['#2D2926', '#FDDA24', '#EF3340'])}</>;
    case 'hungary': return <>{hStripes(['#CE2939', '#FFFFFF', '#477050'])}</>;
    case 'netherlands': return <>{hStripes(['#AE1C28', '#FFFFFF', '#21468B'])}</>;
    case 'austria': return <>{hStripes(['#ED2939', '#FFFFFF', '#ED2939'])}</>;
    case 'monaco': return <>{hStripes(['#CE1126', '#FFFFFF'])}</>;
    case 'spain': return <>{hStripes(['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1])}</>;
    case 'mexico': return <>{vStripes(['#006847', '#FFFFFF', '#CE1126'])}<Circle cx={15} cy={10} r={2.6} fill="#8C5A2B" /></>;
    case 'japan': return <><Rect x={0} y={0} width={30} height={20} fill="#FFFFFF" /><Circle cx={15} cy={10} r={6} fill="#BC002D" /></>;
    case 'china': return <><Rect x={0} y={0} width={30} height={20} fill="#DE2910" /><Polygon points={star(5.5, 5, 3)} fill="#FFDE00" />{[[10, 2], [12, 4], [12, 7], [10, 9]].map(([x, y]) => <Polygon key={`${x}${y}`} points={star(x, y, 1)} fill="#FFDE00" />)}</>;
    case 'canada': return <>{vStripes(['#D80621', '#FFFFFF', '#D80621'], [1, 2, 1])}<Path d="M15 4 L16.2 7 L18.5 6.4 L17.6 9.4 L19.6 10.2 L16.4 12.6 L16.8 14 L15.4 13.6 L15.4 16 L14.6 16 L14.6 13.6 L13.2 14 L13.6 12.6 L10.4 10.2 L12.4 9.4 L11.5 6.4 L13.8 7 Z" fill="#D80621" /></>;
    case 'uk': return unionJack();
    case 'usa': return (
      <>
        {hStripes(Array.from({ length: 13 }, (_, i) => (i % 2 ? '#FFFFFF' : '#B22234')))}
        <Rect x={0} y={0} width={12} height={10.8} fill="#3C3B6E" />
        {Array.from({ length: 12 }, (_, i) => <Circle key={i} cx={1.6 + (i % 4) * 2.9} cy={1.6 + Math.floor(i / 4) * 3.4} r={0.6} fill="#FFFFFF" />)}
      </>
    );
    case 'australia': return (
      <>
        <Rect x={0} y={0} width={30} height={20} fill="#012169" />
        <Svg x={0} y={0} width={15} height={10} viewBox="0 0 30 20">{unionJack()}</Svg>
        <Polygon points={star(7.5, 15, 2.4)} fill="#FFFFFF" />
        {[[22, 4], [25.5, 9], [19, 10], [22, 16], [24, 12.5]].map(([x, y], i) => <Polygon key={i} points={star(x, y, i === 4 ? 0.7 : 1.2)} fill="#FFFFFF" />)}
      </>
    );
    case 'azerbaijan': return <>{hStripes(['#0092BC', '#E4002B', '#00AF66'])}<Circle cx={14} cy={10} r={2.6} fill="#FFFFFF" /><Circle cx={14.9} cy={10} r={2.1} fill="#E4002B" /><Polygon points={star(17.6, 10, 1.1)} fill="#FFFFFF" /></>;
    case 'singapore': return <>{hStripes(['#EF3340', '#FFFFFF'])}<Circle cx={5} cy={5} r={3} fill="#FFFFFF" /><Circle cx={6.2} cy={5} r={2.8} fill="#EF3340" />{[[8, 3], [10, 4.4], [9.3, 6.6], [6.8, 6.6], [6.4, 4.4]].map(([x, y], i) => <Polygon key={i} points={star(x + 0.3, y, 0.55)} fill="#FFFFFF" />)}</>;
    case 'qatar': return serrated('#8A1538', 9, 8);
    case 'bahrain': return serrated('#CE1126', 5, 8);
    case 'uae': return <>{hStripes(['#00732F', '#FFFFFF', '#000000'])}<Rect x={0} y={0} width={7.5} height={20} fill="#FF0000" /></>;
    case 'brazil': return <><Rect x={0} y={0} width={30} height={20} fill="#009C3B" /><Polygon points="15,2 28,10 15,18 2,10" fill="#FFDF00" /><Circle cx={15} cy={10} r={4.6} fill="#002776" /><Path d="M10.6 9.2 C13 8.4 17 8.6 19.4 10.4" stroke="#FFFFFF" strokeWidth={0.8} fill="none" /></>;
    case 'saudi': return <><Rect x={0} y={0} width={30} height={20} fill="#006C35" /><Rect x={8} y={7} width={14} height={1.6} fill="#FFFFFF" opacity={0.9} /><Rect x={9} y={13} width={12} height={1.2} fill="#FFFFFF" /></>;
    case 'malaysia': return (
      <>
        {hStripes(Array.from({ length: 14 }, (_, i) => (i % 2 ? '#FFFFFF' : '#CC0001')))}
        <Rect x={0} y={0} width={15} height={11.4} fill="#010066" />
        <Circle cx={5.6} cy={5.7} r={3.6} fill="#FFCC00" />
        <Circle cx={6.6} cy={5.7} r={3} fill="#010066" />
        <Polygon points={star(11, 5.7, 2.2)} fill="#FFCC00" />
      </>
    );
    case 'portugal': return <>{vStripes(['#006600', '#FF0000'], [2, 3])}<Circle cx={12} cy={10} r={3.4} fill="#FFCC00" /><Circle cx={12} cy={10} r={2.2} fill="#FF0000" /></>;
  }
}

/** A small flag with a thin edge so white flags still show on a dark screen. */
export function Flag({ country, width = 30, style }: { country: Country; width?: number; style?: ViewStyle }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const h = (width * 2) / 3;
  return (
    <View style={[{ width, height: h, borderRadius: 2, overflow: 'hidden', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.35)' }, style]} accessibilityRole="image" accessibilityLabel={`${country} flag`}>
      <Svg width={width} height={h} viewBox="0 0 30 20">
        <Defs><ClipPath id={`f${id}`}><Rect x={0} y={0} width={30} height={20} /></ClipPath></Defs>
        <G clipPath={`url(#f${id})`}><FlagArt country={country} /></G>
      </Svg>
    </View>
  );
}

/**
 * A race weekend's banner backdrop: a wash in the flag's colours and a big flag waving in from the
 * right. Crown Jewels add a gold edge and a shine.
 */
export function WeekendBackdrop({ country, name, style }: { country: Country; name: string; style?: ViewStyle }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const reduced = useReducedMotion();
  const [main, second] = FLAG_COLORS[country];
  const crown = isCrownJewel(name);
  const { w, h } = size;
  const fw = w * 0.62;
  const fh = h * 1.25;
  return (
    <View pointerEvents="none" onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }, style]}>
      {w ? (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={`wash${id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={main} stopOpacity={0.38} />
              <Stop offset="0.55" stopColor={second === '#FFFFFF' ? main : second} stopOpacity={0.14} />
              <Stop offset="1" stopColor={main} stopOpacity={0.05} />
            </LinearGradient>
            <LinearGradient id={`mg${id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.6} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={1} />
            </LinearGradient>
            <Mask id={`m${id}`} x={0} y={0} width={w} height={h} maskUnits="userSpaceOnUse">
              <Rect x={w - fw} y={0} width={fw} height={h} fill={`url(#mg${id})`} />
            </Mask>
            <ClipPath id={`wave${id}`}>
              <Path d={`M${w - fw} ${-h * 0.1} C${w - fw * 0.6} ${h * 0.12} ${w - fw * 0.4} ${-h * 0.1} ${w} ${h * 0.02} L${w} ${h * 1.1} C${w - fw * 0.4} ${h * 0.95} ${w - fw * 0.6} ${h * 1.15} ${w - fw} ${h * 0.95} Z`} />
            </ClipPath>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill={`url(#wash${id})`} />
          {/* the big flag, waving in from the right */}
          <G mask={`url(#m${id})`} opacity={0.32}>
            <G clipPath={`url(#wave${id})`}>
              <Svg x={w - fw} y={-h * 0.12} width={fw} height={fh} viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice"><FlagArt country={country} /></Svg>
            </G>
          </G>
          {crown ? <Rect x={1} y={1} width={w - 2} height={h - 2} rx={14} stroke="#F5C451" strokeWidth={2} fill="none" opacity={0.85} /> : null}
        </Svg>
      ) : null}
      {w && crown && !reduced ? <Shimmer width={w} height={h} reduced={false} /> : null}
    </View>
  );
}
