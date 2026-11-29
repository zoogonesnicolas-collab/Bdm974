import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, Screen, Txt } from '@/components/ui';
import { C, F } from '@/lib/theme';

const BLOCKS: [string, string][] = [
  ['Vent au bord de l\'eau', 'Modèle Météo-France AROME Outre-mer, maille 2,5 km, pas horaire, 48 h. Le point de calcul est placé à 1,2 km côté large du spot pour représenter le vent sur l\'eau et non sur les terres. Au-delà de 48 h : ECMWF IFS 9 km (repère « EC »).'],
  ['Recalage sur les mesures', 'Toutes les heures, le service compare la prévision AROME au vent mesuré par la station Météo-France côtière la plus proche (moins de 15 km, altitude < 80 m). L\'écart constaté corrige la prévision du spot, puis s\'estompe sur 6 h. La mesure brute s\'affiche à côté.'],
  ['Vent de mer, de terre, de travers', 'Chaque spot connaît la direction du large. Le cadran teinte en bleu le côté mer : on voit immédiatement si le vent pousse la ligne vers le bord (vent de mer), la porte (vent de terre) ou la fait dériver (travers).'],
  ['Pourquoi pas d\'« indice de pêche »', 'Les indices solunaires, présents dans la plupart des applis, n\'ont pas montré de lien avec les prises lorsqu\'ils ont été testés scientifiquement. L\'appli affiche donc des critères vérifiables (vent, lumière, eau) et un verdict par heure, avec ses raisons.'],
  ['Ce qui marche, mesuré', 'L\'onglet Sorties calcule vos prises par heure selon le vent, l\'orientation, le moment et la mer, bredouilles comprises. Avec les membres, les tendances collectives remplaceront peu à peu les règles par des résultats réels de la côte réunionnaise.'],
  ['Bathymétrie', 'Isobathes tous les 5 m. 5 et 10 m : Litto3D® Réunion (Shom/IGN, maille 1 m). De 15 à 50 m : MNT HOMONIM (Shom, maille ~100 m, donc nettement moins précis près du bord). Ne pas utiliser pour la navigation.'],
  ['Courant', 'Courant au large du modèle Météo-France SMOC (maille ~8 km, marée comprise), via Open-Meteo. Il indique la dérive générale : la flèche montre où il porte, et s\'il longe la côte ou porte au large. Il ne reproduit pas les courants de baïne ni les retours de vague au bord. Au-delà d\'environ 0,6 nœud, la ligne de surfcasting dérive : plomb grappin conseillé.'],
  ['Limites', 'Le vent réel varie avec les ravines et les caps à une échelle plus fine que 2,5 km. L\'état de mer vient d\'un modèle au large (MFWAM 8 km) et ne reproduit pas le déferlement au bord : il sert d\'alerte de sécurité.'],
];

export default function Method() {
  return (
    <Screen title="Méthode" subtitle="Sources et limites" right={<Pressable onPress={() => router.back()} hitSlop={12}><Icon name="close" color={C.sub} /></Pressable>}>
      {BLOCKS.map(([t, b]) => (
        <Card key={t} style={{ gap: 6 }}><Txt style={{ fontFamily: F.semi, fontSize: 17 }}>{t}</Txt><Txt style={{ color: C.sub, lineHeight: 22 }}>{b}</Txt></Card>
      ))}
      <View style={{ height: 8 }} />
      <Txt style={{ color: C.faint, fontSize: 12 }}>Données : Météo-France (Licence Ouverte Etalab), ECMWF via Open-Meteo (CC BY 4.0), Shom (Licence Ouverte), OpenFreeMap / OpenStreetMap, imagerie Esri.</Txt>
    </Screen>
  );
}
