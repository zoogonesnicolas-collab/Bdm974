import { confirmAction, notify } from '@/lib/dialog';
import { router } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';
import Icon, { type IconName } from '@/components/Icon';
import { Card, Screen, SectionTitle, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { C, F } from '@/lib/theme';
import { TYPE_LABEL } from '@/lib/spots';

const LINKS: { label: string; url: string; icon: IconName }[] = [
  { label: 'Vigilance Météo-France Réunion', url: 'https://meteofrance.re/fr/vigilance', icon: 'shield' },
  { label: 'Activité cyclonique', url: 'https://meteofrance.re/fr/cyclone', icon: 'wind' },
  { label: 'Réglementation pêche de loisir (DMSOI)', url: 'https://www.dm.sud-ocean-indien.developpement-durable.gouv.fr/', icon: 'journal' },
  { label: 'Réserve naturelle marine : zonage', url: 'https://www.reservemarinereunion.fr/', icon: 'map' },
];

export default function More() {
  const { userSpots, removeSpot, setSpotKey } = useStore();
  return (
    <Screen title="Plus" subtitle="Spots, règles, méthode">
      <SectionTitle>Mes spots</SectionTitle>
      {userSpots.length ? userSpots.map(s => (
        <Card key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }} onPress={() => { setSpotKey(s.key); router.navigate('/'); }}>
          <Icon name="pin" color={C.sand} />
          <View style={{ flex: 1 }}><Txt style={{ fontFamily: F.semi }}>{s.name}</Txt><Txt style={{ color: C.sub, fontSize: 13 }}>{TYPE_LABEL[s.type]} · {s.lat.toFixed(4)}, {s.lon.toFixed(4)}</Txt></View>
          <Pressable hitSlop={10} accessibilityLabel="Supprimer le spot" onPress={() => confirmAction('Supprimer ce spot ?', s.name, 'Supprimer', () => removeSpot(s.key))}><Icon name="trash" size={18} color={C.faint} /></Pressable>
        </Card>
      )) : <Card onPress={() => router.push('/nouveau-spot')}><Txt style={{ color: C.good, fontFamily: F.semi }}>+ Enregistrer mon premier spot GPS</Txt></Card>}

      <SectionTitle>Règles essentielles</SectionTitle>
      <Card style={{ gap: 8 }}>
        {[
          'Pêche interdite le long de la Nouvelle route du littoral et dans les ports (sauf autorisation).',
          'Réserve naturelle marine : pêche interdite en zones de protection renforcée et intégrale, pêche de nuit interdite.',
          'Pêche au filet depuis le bord interdite.',
          'Tailles minimales, périodes et quotas par espèce : guide DMSOI.',
        ].map(t => <View key={t} style={{ flexDirection: 'row', gap: 8 }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.ok, marginTop: 8 }} /><Txt style={{ flex: 1 }}>{t}</Txt></View>)}
        <Txt style={{ color: C.faint, fontSize: 12 }}>Résumé indicatif : seuls les arrêtés en vigueur font foi.</Txt>
      </Card>

      <SectionTitle>Sécurité & références</SectionTitle>
      {LINKS.map(l => (
        <Card key={l.url} onPress={() => Linking.openURL(l.url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
          <Icon name={l.icon} color={C.sea} /><Txt style={{ flex: 1 }}>{l.label}</Txt><Icon name="chevron" color={C.faint} />
        </Card>
      ))}

      <Card onPress={() => router.push('/methode')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="layers" color={C.good} /><View style={{ flex: 1 }}><Txt style={{ fontFamily: F.semi }}>Méthode, sources et limites</Txt><Txt style={{ color: C.sub, fontSize: 13 }}>Comment le vent est calculé, pourquoi pas d'« indice de pêche »</Txt></View><Icon name="chevron" color={C.faint} />
      </Card>
      {supabase ? <Card onPress={() => supabase!.auth.signOut()}><Txt style={{ color: C.sub }}>Se déconnecter de la communauté</Txt></Card> : null}
    </Screen>
  );
}
