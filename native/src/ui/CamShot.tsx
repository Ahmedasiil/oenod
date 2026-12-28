// Plain camera for phones without the auto scanner (shared by OENOD Scan and Snap a bill).
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, Text, View } from 'react-native';
import { CameraView } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../lib/i18n';
import { oops } from './T1';

/** Plain camera for phones without the auto scanner: snap one or more pages, then Done. */
export function CamShot({ onCancel, onDone }: { onCancel: () => void; onDone: (uris: string[]) => void }) {
  const ref = useRef<any>(null);
  const insets = useSafeAreaInsets();
  const [shots, setShots] = useState<string[]>([]);
  const [snapping, setSnapping] = useState(false);
  const snap = async () => {
    if (!ref.current || snapping) return;
    setSnapping(true);
    try { const p = await ref.current.takePictureAsync({ quality: 1 }); if (p?.uri) setShots((s) => [...s, p.uri]); } catch (e) { oops(e); } finally { setSnapping(false); }
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView ref={ref} style={{ flex: 1 }} facing="back" />
        <View pointerEvents="none" style={{ position: 'absolute', left: 24, right: 24, top: insets.top + 70, bottom: insets.bottom + 170, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' }} />
        <View style={{ position: 'absolute', top: insets.top + 14, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel={t('Cancel')} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{t('Cancel')}</Text>
          </Pressable>
          <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.5)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 99, overflow: 'hidden' }}>{t('Fit the page inside the frame')}</Text>
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 28 }}>
          <View style={{ width: 64, height: 64, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)' }}>
            {shots.length ? <Image source={{ uri: shots[shots.length - 1] }} style={{ width: '100%', height: '100%' }} /> : null}
          </View>
          <Pressable onPress={snap} accessibilityRole="button" accessibilityLabel={t('Take picture')}
            style={{ width: 78, height: 78, borderRadius: 39, borderWidth: 5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            {snapping ? <ActivityIndicator color="#FFFFFF" /> : <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF' }} />}
          </Pressable>
          <Pressable onPress={() => onDone(shots)} disabled={!shots.length} accessibilityRole="button" accessibilityLabel={t('Done')}
            style={{ minWidth: 64, height: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: shots.length ? '#3D5BF5' : 'rgba(255,255,255,0.15)' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{shots.length ? `${t('Done')} (${shots.length})` : t('Done')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
