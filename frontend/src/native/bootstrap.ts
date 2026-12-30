import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export async function bootstrapNativeShell() {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await SplashScreen.hide();
    await Keyboard.setAccessoryBarVisible({ isVisible: true });
  } catch {
    // Native plugins are optional during web development.
  }
}
