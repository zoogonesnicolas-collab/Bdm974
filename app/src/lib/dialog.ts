import { Alert, Platform } from 'react-native';

/** Confirmation qui fonctionne aussi dans le navigateur (Alert est inopérant sur le web). */
export function confirmAction(title: string, message: string, okLabel: string, onOk: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${message}`)) onOk(); return; }
  Alert.alert(title, message, [{ text: 'Annuler', style: 'cancel' }, { text: okLabel, style: 'destructive', onPress: onOk }]);
}
export function notify(title: string, message: string) {
  if (Platform.OS === 'web') { window.alert(`${title}\n${message}`); return; }
  Alert.alert(title, message);
}
