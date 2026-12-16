// 5.0 speed: a few seconds after sign-in, an invisible web view opens oenod.com once so the website's scripts and
// styles are already saved on the phone. The first tool you open from All tools then shows in about a second.
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { BEFORE, webUrl } from '../app/web';

const WebView = RNWebView as any;
let warmedThisLaunch = false;

export function WebWarm() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (warmedThisLaunch || Platform.OS === 'web') return;
    const a = setTimeout(() => { warmedThisLaunch = true; setOn(true); }, 6000); // after Home has loaded
    return () => clearTimeout(a);
  }, []);
  useEffect(() => {
    if (!on) return;
    const stop = setTimeout(() => setOn(false), 45000); // never keep it longer than this
    return () => clearTimeout(stop);
  }, [on]);
  if (!on) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, left: -10, top: -10 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <WebView
        source={{ uri: webUrl('/app-warm') }}
        injectedJavaScriptBeforeContentLoaded={BEFORE}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        cacheEnabled
        cacheMode="LOAD_DEFAULT"
        mediaPlaybackRequiresUserAction
        javaScriptCanOpenWindowsAutomatically={false}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r: any) => /^https:\/\/(www\.)?oenod\.com/.test(r.url) || r.url.startsWith('about:')}
        onLoadEnd={() => setTimeout(() => setOn(false), 4000)}
        style={{ width: 1, height: 1 }}
      />
    </View>
  );
}
