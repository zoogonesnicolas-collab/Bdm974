import Svg, { Path, Circle } from 'react-native-svg';

type Name = 'wind' | 'map' | 'journal' | 'people' | 'more' | 'pin' | 'plus' | 'camera' | 'locate' | 'refresh' | 'chevron' | 'close' | 'fish' | 'layers' | 'send' | 'star' | 'shield' | 'trash';

const P: Record<Name, string> = {
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8',
  map: 'M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5zM9 4v13M15 6.5v13',
  journal: 'M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M10 8h6M10 12h6',
  people: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2.4.7 4 3 4 6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  pin: 'M12 22s7-6.6 7-12a7 7 0 0 0-14 0c0 5.4 7 12 7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  plus: 'M12 5v14M5 12h14',
  camera: 'M4 7h3l2-3h6l2 3h3v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  locate: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
  refresh: 'M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4',
  chevron: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  fish: 'M2 12c3.5-4.5 9-6 14-2.5L21 6v12l-5-3.5C11 18 5.5 16.5 2 12zM7 11h.01',
  layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5',
  send: 'M4 12 20 4l-6 16-3-7z',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  shield: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
};

export default function Icon({ name, size = 22, color = '#fff', fill }: { name: Name; size?: number; color?: string; fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === 'more' ? <><Circle cx={5} cy={12} r={1.8} fill={color} /><Circle cx={12} cy={12} r={1.8} fill={color} /><Circle cx={19} cy={12} r={1.8} fill={color} /></>
        : <Path d={P[name]} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill={fill ?? 'none'} />}
    </Svg>
  );
}
export type { Name as IconName };
