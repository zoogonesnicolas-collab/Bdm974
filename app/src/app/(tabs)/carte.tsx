import { confirmAction, notify } from '@/lib/dialog';
import { Camera, GeoJSONSource, Layer, Map, Marker, UserLocation, type CameraRef, type StyleSpecification } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import Icon from '@/components/Icon';
import { Segmented, Txt } from '@/components/ui';
import { CONFIG, isConfigured } from '@/lib/config';
import { cellIndex, loadWindFile, seaPoint, type WindFile } from '@/lib/forecast';
import { offset } from '@/lib/geo';
import { useStore } from '@/lib/store';
import { C, F, windColor } from '@/lib/theme';

const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const PLAN = 'https://tiles.openfreemap.org/styles/liberty';
const SAT: StyleSpecification = {
  version: 8, glyphs: GLYPHS,
  sources: { sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagerie © Esri, Maxar' } },
  layers: [{ id: 'sat', type: 'raster', source: 'sat' }],
};
// Palette des isobathes : du turquoise (petits fonds) au bleu nuit (profond)
const DEPTH_COLOR = ['step', ['get', 'depth'], '#9FF7E6', 10, '#5EE3D0', 15, '#2EC4C9', 20, '#1BA7D9', 30, '#2A7FD4', 40, '#3D5BC9', 50, '#4B3FA8'] as const;

function ring(lat: number, lon: number, r: number) {
  return { type: 'Feature' as const, properties: { r }, geometry: { type: 'LineString' as const, coordinates: Array.from({ length: 65 }, (_, i) => { const p = offset(lat, lon, (i * 360) / 64, r); return [p.lon, p.lat]; }) } };
}

export default function MapScreen() {
  const ins = useSafeAreaInsets();
  const { spots, spot, setSpotKey } = useStore();
  const cam = useRef<CameraRef>(null);
  const [mode, setMode] = useState<'plan' | 'sat'>('sat');
  const [w, setW] = useState<WindFile | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  useEffect(() => { loadWindFile().then(setW).catch(() => {}); }, []);
  useEffect(() => { cam.current?.flyTo({ center: [spot.lon, spot.lat], zoom: 15.5, duration: 900 }); }, [spot.key]);

  const rings = useMemo(() => ({ type: 'FeatureCollection' as const, features: [100, 200, 300].map(r => ring(spot.lat, spot.lon, r)) }), [spot.key]);
  const hNow = w ? w.times.findIndex(t => t * 1000 > Date.now() - 1800000) : -1;
  const windAt = (s: typeof spot) => {
    if (!w || hNow < 0) return null;
    const p = seaPoint(s); const i = cellIndex(w, p.lat, p.lon);
    return i < 0 ? null : { ws: w.ws[i]?.[hNow] ?? null, wd: w.wd[i]?.[hNow] ?? null };
  };

  const locate = async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return notify('Position', 'Autorisez la localisation dans les réglages.');
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    cam.current?.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 16, duration: 800 });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Map style={StyleSheet.absoluteFill} mapStyle={mode === 'plan' ? PLAN : SAT} logo={false} attribution attributionPosition={{ bottom: 100, left: 12 }} compass compassPosition={{ top: ins.top + 70, right: 14 }}
        onLongPress={e => { const [lon, lat] = e.nativeEvent.lngLat; router.push({ pathname: '/nouveau-spot', params: { lat: String(lat), lon: String(lon) } }); }}
        onPress={() => setInfo(null)}>
        <Camera ref={cam} initialViewState={{ center: [spot.lon, spot.lat], zoom: 14.5 }} />
        <UserLocation />
        {isConfigured(CONFIG.isobathsUrl) ? (
          <GeoJSONSource id="iso" data={CONFIG.isobathsUrl} onPress={e => { const d = e.nativeEvent.features?.[0]?.properties?.depth; if (d != null) setInfo(`Isobathe ${d} m`); }}>
            <Layer id="iso-line" type="line" paint={{ 'line-color': DEPTH_COLOR as never, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 16, 2.2] as never, 'line-opacity': 0.95 }} />
            <Layer id="iso-label" type="symbol" minzoom={13} layout={{ 'symbol-placement': 'line', 'text-field': ['concat', ['to-string', ['get', 'depth']], ' m'] as never, 'text-size': 12, 'text-font': ['Noto Sans Bold'], 'symbol-spacing': 220 }} paint={{ 'text-color': '#FFFFFF', 'text-halo-color': '#06131F', 'text-halo-width': 1.6 }} />
          </GeoJSONSource>
        ) : null}
        <GeoJSONSource id="rings" data={rings}>
          <Layer id="rings-l" type="line" paint={{ 'line-color': C.sand, 'line-width': 1.4, 'line-dasharray': [2, 2] }} />
          <Layer id="rings-t" type="symbol" layout={{ 'symbol-placement': 'line', 'text-field': ['concat', ['to-string', ['get', 'r']], ' m'] as never, 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'symbol-spacing': 400 }} paint={{ 'text-color': C.sand, 'text-halo-color': '#06131F', 'text-halo-width': 1.4 }} />
        </GeoJSONSource>
        {spots.map(s => {
          const n = windAt(s); const sel = s.key === spot.key;
          return (
            <Marker key={s.key} id={s.key} lngLat={[s.lon, s.lat]} anchor="bottom" onPress={() => setSpotKey(s.key)}>
              <View style={[st.pin, sel && { borderColor: C.good, borderWidth: 2 }, s.forbidden && { backgroundColor: '#3a1418' }]}>
                {n?.ws != null ? (
                  <>
                    <Svg width={14} height={14} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${((n.wd ?? 0) + 180) % 360}deg` }] }}><Path d="M12 3l6 10h-4v8h-4v-8H6z" fill={windColor(n.ws)} /></Svg>
                    <Txt style={{ fontFamily: F.bold, fontSize: 13, color: windColor(n.ws) }}>{n.ws}</Txt>
                  </>
                ) : <Icon name="pin" size={14} color={s.user ? C.sand : C.text} />}
                {sel ? <Txt style={{ fontFamily: F.semi, fontSize: 12 }} numberOfLines={1}>{s.name}</Txt> : null}
              </View>
            </Marker>
          );
        })}
      </Map>

      <View style={[st.top, { top: ins.top + 10 }]}>
        <View style={{ flex: 1 }}><Segmented value={mode} onChange={setMode} options={[{ value: 'sat', label: 'Satellite' }, { value: 'plan', label: 'Plan' }]} /></View>
        <Pressable onPress={locate} style={st.fab} accessibilityLabel="Ma position"><Icon name="locate" color={C.text} /></Pressable>
      </View>

      <View style={[st.legend, { bottom: ins.bottom + 92 }]}>
        {info ? <Txt style={{ fontFamily: F.semi }}>{info}</Txt> : isConfigured(CONFIG.isobathsUrl) ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {[['5', '#9FF7E6'], ['10', '#5EE3D0'], ['15', '#2EC4C9'], ['20', '#1BA7D9'], ['30', '#2A7FD4'], ['40', '#3D5BC9'], ['50', '#4B3FA8']].map(([d, c]) => (
              <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: c }} /><Txt style={{ fontSize: 12 }}>{d}</Txt></View>
            ))}
            <Txt style={{ fontSize: 12, color: C.sub }}>m · Shom</Txt>
          </View>
        ) : <Txt style={{ fontSize: 13, color: C.sub }}>Isobathes non publiées : voir le guide (dossier bathy).</Txt>}
        <Txt style={{ fontSize: 11, color: C.faint, marginTop: 4 }}>Appui long : enregistrer un spot · cercles 100/200/300 m · ne pas utiliser pour la navigation</Txt>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  top: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', gap: 10, alignItems: 'center' },
  fab: { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(6,19,31,0.85)', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.stroke },
  pin: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(6,19,31,0.9)', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.stroke, maxWidth: 200 },
  legend: { position: 'absolute', left: 14, right: 14, backgroundColor: 'rgba(6,19,31,0.88)', borderRadius: 16, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.stroke },
});
