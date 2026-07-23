import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { WebView, type WebViewNavigation } from 'react-native-webview';

const WEB_APP_URL = process.env.EXPO_PUBLIC_WEB_APP_URL ?? 'https://www.tukit.app';
const BRAND = {
  black: '#050505',
  signal: '#05BA75',
  white: '#FFFFFF',
  muted: '#A4AAA7',
};

const logo = require('@/assets/images/tukit-mark.png');

const FORCE_DARK_MODE_SCRIPT = `
  (() => {
    try {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
      localStorage.setItem('reparto-admin-theme', 'dark');
      localStorage.setItem('tukit-native-shell', '1');
    } catch {}
  })();
  true;
`;

function LoadingScreen() {
  return (
    <View style={styles.loadingScreen}>
      <View style={styles.brandRow}>
        <Image accessibilityLabel="Tukit" source={logo} style={styles.logo} />
        <Text style={styles.wordmark}>
          tukit<Text style={styles.suffix}>.app</Text>
        </Text>
      </View>
      <ActivityIndicator color={BRAND.signal} size="large" />
    </View>
  );
}

function ConnectionError({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.errorScreen}>
      <Image accessibilityLabel="Tukit" source={logo} style={styles.errorLogo} />
      <Text style={styles.errorTitle}>No pudimos abrir Tukit</Text>
      <Text style={styles.errorCopy}>
        Revisá tu conexión e intentá nuevamente. Tu información queda guardada en Tukit.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.retryButton, pressed && styles.retryPressed]}>
        <Ionicons color={BRAND.black} name="refresh" size={19} />
        <Text style={styles.retryText}>Reintentar</Text>
      </Pressable>
    </View>
  );
}

function isInternalUrl(candidate: string) {
  try {
    const app = new URL(WEB_APP_URL);
    const url = new URL(candidate);
    const rootHost = app.hostname.replace(/^www\./, '');
    const sameTukitDomain =
      url.hostname === rootHost || url.hostname.endsWith(`.${rootHost}`);
    return ['about:', 'blob:', 'data:'].includes(url.protocol) || sameTukitDomain;
  } catch {
    return false;
  }
}

export default function TukitApp() {
  const webView = useRef<WebView>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) return false;
      webView.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, [canGoBack]);

  const openExternal = useCallback(async (url: string) => {
    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
    }
  }, []);

  function onNavigationStateChange(navigation: WebViewNavigation) {
    setCanGoBack(navigation.canGoBack);
  }

  function retry() {
    setFailed(false);
    setLoading(true);
    setReloadKey((current) => current + 1);
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <StatusBar backgroundColor={BRAND.black} style="light" />
      <View style={styles.container}>
        <WebView
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          applicationNameForUserAgent="TukitApp/1.0"
          domStorageEnabled
          geolocationEnabled
          injectedJavaScript={FORCE_DARK_MODE_SCRIPT}
          injectedJavaScriptBeforeContentLoaded={FORCE_DARK_MODE_SCRIPT}
          javaScriptCanOpenWindowsAutomatically
          javaScriptEnabled
          key={reloadKey}
          mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
          mixedContentMode="never"
          onError={() => {
            setLoading(false);
            setFailed(true);
          }}
          onFileDownload={({ nativeEvent }) => {
            void openExternal(nativeEvent.downloadUrl);
          }}
          onHttpError={({ nativeEvent }) => {
            if (nativeEvent.statusCode >= 500 && isInternalUrl(nativeEvent.url)) {
              setLoading(false);
              setFailed(true);
            }
          }}
          onLoadEnd={() => {
            setLoading(false);
            webView.current?.injectJavaScript(FORCE_DARK_MODE_SCRIPT);
          }}
          onLoadProgress={({ nativeEvent }) => {
            if (nativeEvent.progress >= 0.9) setLoading(false);
          }}
          onNavigationStateChange={onNavigationStateChange}
          onOpenWindow={({ nativeEvent }) => {
            const target = nativeEvent.targetUrl;
            if (isInternalUrl(target)) webView.current?.injectJavaScript(`window.location.href=${JSON.stringify(target)};true;`);
            else void openExternal(target);
          }}
          onShouldStartLoadWithRequest={(request) => {
            if (isInternalUrl(request.url)) return true;
            void openExternal(request.url);
            return false;
          }}
          originWhitelist={['https://*', 'http://*', 'about:*']}
          pullToRefreshEnabled
          ref={webView}
          setSupportMultipleWindows={false}
          sharedCookiesEnabled
          source={{ uri: WEB_APP_URL }}
          startInLoadingState={false}
          thirdPartyCookiesEnabled
          style={styles.webView}
        />

        {loading && !failed ? <LoadingScreen /> : null}
        {failed ? <ConnectionError onRetry={retry} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: BRAND.black, flex: 1 },
  container: { backgroundColor: BRAND.black, flex: 1 },
  webView: { backgroundColor: BRAND.black, flex: 1 },
  loadingScreen: {
    alignItems: 'center',
    backgroundColor: BRAND.black,
    bottom: 0,
    gap: 32,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  logo: { height: 46, width: 46 },
  wordmark: { color: BRAND.white, fontSize: 27, fontWeight: '800', letterSpacing: -0.9 },
  suffix: { color: 'rgba(255,255,255,0.42)', fontSize: 12, fontWeight: '500' },
  errorScreen: {
    alignItems: 'center',
    backgroundColor: BRAND.black,
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    paddingHorizontal: 30,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  errorLogo: { height: 54, width: 54 },
  errorTitle: { color: BRAND.white, fontSize: 22, fontWeight: '800', marginTop: 24 },
  errorCopy: {
    color: BRAND.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 9,
    maxWidth: 330,
    textAlign: 'center',
  },
  retryButton: {
    alignItems: 'center',
    backgroundColor: BRAND.signal,
    borderRadius: 28,
    flexDirection: 'row',
    gap: 8,
    height: 52,
    justifyContent: 'center',
    marginTop: 26,
    minWidth: 180,
    paddingHorizontal: 24,
  },
  retryPressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  retryText: { color: BRAND.black, fontSize: 15, fontWeight: '800' },
});
