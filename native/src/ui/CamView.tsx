// 5.1 camera view: live video when the camera has it, the refreshing picture underneath until live plays,
// and the last good picture kept on screen if anything fails. Never a black box.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { BASE, get } from '../lib/api';
import { t } from '../lib/i18n';

type Cam = { id: number; name: string; has_live: boolean; has_snapshot: boolean };

/** One picture request at a time; the next starts a moment after the last one finishes. */
function useSnapshots(cam: Cam, on: boolean) {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!on || !cam.has_snapshot) return;
    let stop = false; let timer: ReturnType<typeof setTimeout> | null = null; let misses = 0;
    const once = async () => {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 12000);
      try {
        const r = await fetch(`${BASE}/api/cams/devices/${cam.id}/snapshot?t=${Date.now()}`, { credentials: 'include', headers: { 'X-OENOD-Client': `app-${Platform.OS}` }, signal: ctl.signal });
        if (!r.ok) throw new Error(String(r.status));
        const b = await r.blob();
        const d: string = await new Promise((ok, bad) => { const f = new FileReader(); f.onloadend = () => ok(String(f.result || '')); f.onerror = bad; f.readAsDataURL(b); });
        if (!stop && d.startsWith('data:image')) { setUri(d); setFailed(false); misses = 0; }
      } catch { misses += 1; if (!stop && misses >= 3) setFailed(true); }
      clearTimeout(tm);
      if (!stop) timer = setTimeout(once, misses ? 3000 : 1500);
    };
    once();
    return () => { stop = true; if (timer) clearTimeout(timer); };
  }, [cam.id, cam.has_snapshot, on]);
  return { uri, failed };
}

const player = (src: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}video{width:100%;height:100%;object-fit:cover;background:transparent}</style></head>
<body><video id="v" muted playsinline autoplay></video>
<script src="/assets/js/vendor/hls.light.min.js"></script>
<script>
var v=document.getElementById('v'),src=${JSON.stringify(src)},said=false;
function tell(m){try{window.ReactNativeWebView.postMessage(m)}catch(e){}}
v.addEventListener('playing',function(){if(!said){said=true;tell('playing')}});
v.addEventListener('error',function(){tell('error')});
if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=src;v.play().catch(function(){})}
else if(window.Hls&&Hls.isSupported()){var h=new Hls({lowLatencyMode:true,xhrSetup:function(x){x.withCredentials=true}});h.on(Hls.Events.ERROR,function(e,d){if(d&&d.fatal)tell('error')});h.loadSource(src);h.attachMedia(v);v.play().catch(function(){})}
else tell('error');
</script></body></html>`;

export function CamView({ cam }: { cam: Cam }) {
  const [src, setSrc] = useState<string | null>(null);
  const [live, setLive] = useState<'try' | 'on' | 'off'>(cam.has_live ? 'try' : 'off');
  const giveUp = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Pictures run until live video is actually playing.
  const snap = useSnapshots(cam, live !== 'on');

  useEffect(() => {
    if (!cam.has_live) return;
    let gone = false;
    get<{ src: string }>(`/api/cams/devices/${cam.id}/live`)
      .then((r) => { if (!gone && r?.src) setSrc(`${BASE}/api/${r.src.replace(/^\/+/, '')}`); else if (!gone) setLive('off'); })
      .catch(() => { if (!gone) setLive('off'); });
    // Live can take 10-20 s to start; after 35 s without a frame, stay on pictures.
    giveUp.current = setTimeout(() => setLive((l) => (l === 'try' ? 'off' : l)), 35000);
    return () => { gone = true; if (giveUp.current) clearTimeout(giveUp.current); };
  }, [cam.id, cam.has_live]);

  const label = live === 'on' ? t('Live') : live === 'try' ? t('Starting live video…') : snap.failed && !snap.uri ? t('Camera not answering') : t('Picture refreshes every few seconds');
  return (
    <View>
      <View style={{ borderRadius: 14, overflow: 'hidden', backgroundColor: '#1B2340', aspectRatio: 16 / 9, width: '100%' }}>
        {snap.uri ? <Image source={{ uri: snap.uri }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" fadeDuration={0} accessibilityLabel={t('Picture from {c}', { c: cam.name })} /> : null}
        {!snap.uri ? (
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {snap.failed && live !== 'try' ? null : <ActivityIndicator color="#FFFFFF" />}
            <Text style={{ color: '#C9D1F2', fontSize: 13 }}>{snap.failed && live !== 'try' ? t('Camera not answering. Trying again…') : t('Connecting to {c}…', { c: cam.name })}</Text>
          </View>
        ) : null}
        {src && live !== 'off' ? (
          <WebView source={{ html: player(src), baseUrl: BASE }} originWhitelist={['*']} sharedCookiesEnabled thirdPartyCookiesEnabled
            allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} scrollEnabled={false} javaScriptEnabled
            style={{ position: 'absolute', width: '100%', height: '100%', backgroundColor: 'transparent', opacity: live === 'on' ? 1 : 0 }}
            onMessage={(e) => { const m = e.nativeEvent.data; if (m === 'playing') setLive('on'); else if (m === 'error') setLive('off'); }}
            onError={() => setLive('off')} onHttpError={() => setLive('off')} />
        ) : null}
        {live === 'on' ? (
          <View style={{ position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#FF4D4D' }} />
            <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }}>{t('LIVE')}</Text>
          </View>
        ) : null}
      </View>
      <Text style={{ color: '#7A84A6', fontSize: 12.5, textAlign: 'center', marginTop: 8 }}>{label}</Text>
    </View>
  );
}
