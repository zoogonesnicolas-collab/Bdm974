// Carte — version web / téléphone (navigateur) avec MapLibre GL JS.
import maplibregl, { type GeoJSONSource, type Map as MLMap, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Segmented, Txt } from '@/components/ui';
import { CONFIG, isConfigured } from '@/lib/config';
import { cellIndex, loadWindFile, seaPoint, type WindFile } from '@/lib/forecast';
import { offset } from '@/lib/geo';
import { profileAlong, type Crossing } from '@/lib/profile';
import { useStore } from '@/lib/store';
import { C, F, windColor } from '@/lib/theme';
import type { Spot } from '@/lib/spots';

const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const PLAN = 'https://tiles.openfreemap.org/styles/liberty';
const SAT: StyleSpecification = {
  version: 8, glyphs: GLYPHS,
  sources: { sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagerie © Esri, Maxar' } },
  layers: [{ id: 'sat', type: 'raster', source: 'sat' }],
};
const DEPTH_COLOR: any = ['step', ['get', 'depth'], '#9FF7E6', 10, '#5EE3D0', 15, '#2EC4C9', 20, '#1BA7D9', 30, '#2A7FD4', 40, '#3D5BC9', 50, '#4B3FA8'];

function ringsFor(s: Spot) {
  return { type: 'FeatureCollection' as const, features: [100, 200, 300].map(r => ({ type: 'Feature' as const, properties: { r }, geometry: { type: 'LineString' as const, coordinates: Array.from({ length: 65 }, (_, i) => { const p = offset(s.lat, s.lon, (i * 360) / 64, r); return [p.lon, p.lat]; }) } })) };
}

export default function MapWeb() {
  const ins = useSafeAreaInsets();
  const { spots, spot, setSpotKey } = useStore();
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const [mode, setMode] = useState<'sat' | 'plan'>('sat');
  const [w, setW] = useState<WindFile | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [iso, setIso] = useState(false);
  const [isoData, setIsoData] = useState<any[] | null>(null);
  const [prof, setProf] = useState<Crossing[]>([]);
  const isoRef = useRef(false);
  const spotRef = useRef(spot);
  spotRef.current = spot;

  useEffect(() => {
    if (!document.getElementById('bdm-map-css')) { const st = document.createElement('style'); st.id = 'bdm-map-css'; st.textContent = '.maplibregl-ctrl-bottom-right,.maplibregl-ctrl-bottom-left{bottom:190px}.maplibregl-ctrl-top-right{top:max(env(safe-area-inset-top),0px)}'; document.head.appendChild(st); }
    loadWindFile().then(setW).catch(() => {});
    const refresh = () => loadWindFile(true).then(setW).catch(() => {});
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    const timer = setInterval(refresh, 10 * 60 * 1000);
    if (isConfigured(CONFIG.isobathsUrl)) fetch(CONFIG.isobathsUrl, { method: 'HEAD' }).then(r => { isoRef.current = r.ok; setIso(r.ok); if (r.ok) fetch(CONFIG.isobathsUrl).then(x => x.json()).then(j => setIsoData(j.features ?? [])).catch(() => {}); }).catch(() => setIso(false));
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(timer); };
  }, []);
  useEffect(() => { const m = map.current; if (iso && m) { try { addOverlays(m); } catch { m.once('idle', () => addOverlays(m)); } } }, [iso]);

  const addOverlays = (m: MLMap) => {
    if (isoRef.current && !m.getSource('iso')) {
      m.addSource('iso', { type: 'geojson', data: CONFIG.isobathsUrl });
      m.addLayer({ id: 'iso-line', type: 'line', source: 'iso', paint: { 'line-color': DEPTH_COLOR, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 16, 2.2] } });
      m.addLayer({ id: 'iso-label', type: 'symbol', source: 'iso', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': ['concat', ['to-string', ['get', 'depth']], ' m'], 'text-size': 12, 'text-font': ['Noto Sans Bold'], 'symbol-spacing': 220 }, paint: { 'text-color': '#fff', 'text-halo-color': '#06131F', 'text-halo-width': 1.6 } });
      m.on('click', 'iso-line', e => { const d = e.features?.[0]?.properties?.depth; if (d != null) setInfo(`Isobathe ${d} m`); });
    }
    if (!m.getSource('rings')) {
      m.addSource('rings', { type: 'geojson', data: ringsFor(spotRef.current) });
      m.addLayer({ id: 'rings-l', type: 'line', source: 'rings', paint: { 'line-color': C.sand, 'line-width': 1.4, 'line-dasharray': [2, 2] } });
      m.addLayer({ id: 'rings-t', type: 'symbol', source: 'rings', layout: { 'symbol-placement': 'line', 'text-field': ['concat', ['to-string', ['get', 'r']], ' m'], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'symbol-spacing': 400 }, paint: { 'text-color': C.sand, 'text-halo-color': '#06131F', 'text-halo-width': 1.4 } });
    }
  };

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = new maplibregl.Map({ container: box.current, style: SAT, center: [spot.lon, spot.lat], zoom: 14.5, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showZoom: false }), 'top-right');
    m.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'top-right');
    m.on('style.load', () => addOverlays(m));
    m.on('idle', () => addOverlays(m));   // rattrape les données arrivées après le chargement du style
    let pressTimer: ReturnType<typeof setTimeout> | null = null;
    const open = (lng: number, lat: number) => router.push({ pathname: '/nouveau-spot', params: { lat: String(lat), lon: String(lng) } });
    m.on('contextmenu', e => open(e.lngLat.lng, e.lngLat.lat));
    m.on('touchstart', e => { if (e.originalEvent.touches.length === 1) pressTimer = setTimeout(() => open(e.lngLat.lng, e.lngLat.lat), 650); });
    ['touchend', 'touchmove', 'dragstart'].forEach(ev => m.on(ev as 'touchend', () => { if (pressTimer) clearTimeout(pressTimer); }));
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => { map.current?.setStyle(mode === 'sat' ? SAT : PLAN); }, [mode]);
  useEffect(() => {
    const m = map.current; if (!m) return;
    m.flyTo({ center: [spot.lon, spot.lat], zoom: 15.5, duration: 900 });
    const src = m.getSource('rings') as GeoJSONSource | undefined; src?.setData(ringsFor(spot));
  }, [spot.key]);

  useEffect(() => { if (isoData) setProf(profileAlong(isoData, spot, 600)); }, [isoData, spot.key]);

  // Étiquettes de vent sur chaque spot
  useEffect(() => {
    const m = map.current; if (!m) return;
    markers.current.forEach(x => x.remove()); markers.current = [];
    const h = w ? w.times.findIndex(t => t * 1000 > Date.now() - 1800000) : -1;
    for (const s of spots) {
      let ws: number | null = null, wd: number | null = null;
      if (w && h >= 0) { const p = seaPoint(s); const i = cellIndex(w, p.lat, p.lon); if (i >= 0) { ws = w.ws[i]?.[h] ?? null; wd = w.wd[i]?.[h] ?? null; } }
      const el = document.createElement('button');
      const sel = s.key === spot.key;
      el.setAttribute('aria-label', s.name);
      el.style.cssText = `display:flex;align-items:center;gap:4px;padding:5px 8px;border-radius:12px;border:${sel ? 2 : 1}px solid ${sel ? C.good : 'rgba(255,255,255,.18)'};background:${s.forbidden ? '#3a1418' : 'rgba(6,19,31,.9)'};color:${C.text};font:600 12px Outfit_600SemiBold,system-ui;cursor:pointer;white-space:nowrap`;
      const arrow = ws != null ? `<svg width="14" height="14" viewBox="0 0 24 24" style="transform:rotate(${((wd ?? 0) + 180) % 360}deg)"><path d="M12 3l6 10h-4v8h-4v-8H6z" fill="${windColor(ws)}"/></svg><b style="color:${windColor(ws)}">${ws}</b>` : '●';
      el.innerHTML = arrow;
      if (sel) { const t = document.createElement('span'); t.textContent = s.name; el.appendChild(t); }
      el.onclick = ev => { ev.stopPropagation(); setSpotKey(s.key); };
      markers.current.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([s.lon, s.lat]).addTo(m));
    }
  }, [spots, spot.key, w]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      <View style={[st.top, { top: ins.top + 10 }]}>
        <View style={{ flex: 1 }}><Segmented value={mode} onChange={setMode} options={[{ value: 'sat', label: 'Satellite' }, { value: 'plan', label: 'Plan' }]} /></View>
        <Pressable onPress={() => router.push('/spots')} style={st.fab} accessibilityLabel="Spots"><Icon name="pin" color={C.text} /></Pressable>
      </View>
      <View style={[st.legend, { bottom: ins.bottom + 92 }]}>
        {info ? <Txt style={{ fontFamily: F.semi }}>{info}</Txt> : iso
          ? (prof.length
            ? <View style={{ gap: 6 }}>
                <Txt style={{ fontFamily: F.semi, fontSize: 13 }}>Fond vers le large depuis {spot.name}</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {prof.slice(0, 6).map(p => <View key={p.depth} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(27,167,217,0.18)' }}><Txt style={{ fontSize: 13 }}><Txt style={{ fontFamily: F.bold, fontSize: 13 }}>{p.depth} m</Txt> à {p.dist} m</Txt></View>)}
                </View>
              </View>
            : <Txt style={{ fontSize: 12, color: C.sub }}>Isobathes Shom · touchez une ligne pour lire la profondeur</Txt>)
          : <Txt style={{ fontSize: 13, color: C.sub }}>Isobathes : à générer depuis les fichiers Shom (voir guide).</Txt>}
        <Txt style={{ fontSize: 11, color: C.faint, marginTop: 4 }}>Appui long : enregistrer un spot · cercles 100/200/300 m · ne pas utiliser pour la navigation</Txt>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  top: { position: 'absolute', left: 14, right: 60, flexDirection: 'row', gap: 10, alignItems: 'center' },
  fab: { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(6,19,31,0.85)', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.stroke },
  legend: { position: 'absolute', left: 14, right: 14, backgroundColor: 'rgba(6,19,31,0.88)', borderRadius: 16, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.stroke },
});
