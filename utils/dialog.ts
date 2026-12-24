import { Alert, Platform } from 'react-native';

// react-native-web's Alert.alert does nothing, so the web tester build
// needs the browser's own dialogs.

type Host = (title: string, message: string) => void;
let host: Host | null = null;

/** Set by MessageHost so web messages show as the app's own card. */
export function setMessageHost(h: Host | null) {
  host = h;
}

export function showMessage(title: string, message: string) {
  if (Platform.OS === 'web') {
    if (host) host(title, message);
    else window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Asks a plain yes/no question (not a destructive one). Resolves true on yes. */
export function askFirst(title: string, message: string, yesLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise(resolve => {
    Alert.alert(title, message, [
      { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
      { text: yesLabel, onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
