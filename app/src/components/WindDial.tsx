import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { C, F, windColor } from '@/lib/theme';

/* Cadran : la moitié « large » est teintée bleu (côté mer du spot), la flèche montre où va le vent.
   On lit d'un coup d'œil si le vent vient de la mer, de la terre ou de travers. */
export default function WindDial({ size = 190, ws, wd, sea }: { size?: number; ws: number | null; wd: number | null; sea: number }) {
  const r = size / 2, cx = r, cy = r, ring = r - 10;
  const col = windColor(ws);
  const arc = (from: number, to: number, rad: number) => {
    const p = (a: number) => [cx + rad * Math.sin((a * Math.PI) / 180), cy - rad * Math.cos((a * Math.PI) / 180)];
    const [x1, y1] = p(from), [x2, y2] = p(to);
    return `M${cx},${cy} L${x1},${y1} A${rad},${rad} 0 ${to - from > 180 ? 1 : 0} 1 ${x2},${y2} Z`;
  };
  const to = wd == null ? null : (wd + 180) % 360; // direction vers laquelle souffle le vent
  return (
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id="sea" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#1BA7D9" stopOpacity="0.45" /><Stop offset="1" stopColor="#1BA7D9" stopOpacity="0.12" /></LinearGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={ring} fill="rgba(243,217,164,0.08)" />
      <Path d={arc(sea - 90, sea + 90, ring)} fill="url(#sea)" />
      <Circle cx={cx} cy={cy} r={ring} stroke="rgba(255,255,255,0.18)" strokeWidth={1} fill="none" />
      {Array.from({ length: 36 }).map((_, i) => {
        const a = (i * 10 * Math.PI) / 180, big = i % 9 === 0;
        const r1 = ring - (big ? 12 : 6);
        return <Path key={i} d={`M${cx + ring * Math.sin(a)},${cy - ring * Math.cos(a)} L${cx + r1 * Math.sin(a)},${cy - r1 * Math.cos(a)}`} stroke={big ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.25)'} strokeWidth={big ? 2 : 1} />;
      })}
      {['N', 'E', 'S', 'O'].map((l, i) => (
        <SvgText key={l} x={cx + (ring - 24) * Math.sin((i * Math.PI) / 2)} y={cy - (ring - 24) * Math.cos((i * Math.PI) / 2) + 5} fill={C.sub} fontSize={12} fontFamily={F.semi} textAnchor="middle">{l}</SvgText>
      ))}
      <SvgText x={cx + (ring + 0) * Math.sin(((sea + 28) * Math.PI) / 180) * 0.62} y={cy - ring * Math.cos(((sea + 28) * Math.PI) / 180) * 0.62 + 4} fill="#7FD3F2" fontSize={10} fontFamily={F.semi} textAnchor="middle">LARGE</SvgText>
      {to != null ? (
        <G rotation={to} origin={`${cx}, ${cy}`}>
          <Path d={`M${cx},${cy - ring + 16} L${cx + 13},${cy - ring + 42} L${cx + 4},${cy - ring + 38} L${cx + 4},${cy + ring - 30} L${cx - 4},${cy + ring - 30} L${cx - 4},${cy - ring + 38} L${cx - 13},${cy - ring + 42} Z`} fill={col} opacity={0.95} />
        </G>
      ) : null}
      <Circle cx={cx} cy={cy} r={38} fill={C.bg} stroke={col} strokeWidth={2} />
      <SvgText x={cx} y={cy + 8} fill={C.text} fontSize={30} fontFamily={F.bold} textAnchor="middle">{ws == null ? '—' : String(ws)}</SvgText>
      <SvgText x={cx} y={cy + 24} fill={C.sub} fontSize={11} fontFamily={F.med} textAnchor="middle">km/h</SvgText>
    </Svg>
  );
}
