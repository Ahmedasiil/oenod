// bpi1 "Where should this go?": Stock and books / Books only / Stock only. The suggested one comes first.
// Nothing is filed until the person taps one. There is no countdown.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { t } from '../lib/i18n';
import type { Where } from '../lib/billHand';
import { FH, V } from './M6';

const OPTS: [Where, string, string][] = [
  ['both', 'Stock and books', 'Items go to Inventory. The invoice goes to Accounting as a bill with GST.'],
  ['books', 'Books only', 'It goes to Accounting. Stock stays the same.'],
  ['stock', 'Stock only', 'Items go to Inventory. The cost is not put in your books.'],
];

export function WhereGo({ suggest, value, onPick, title = true }: { suggest: Where; value?: Where | null; onPick: (w: Where) => void; title?: boolean }) {
  const list = [...OPTS].sort((a, b) => Number(b[0] === suggest) - Number(a[0] === suggest));
  const cur = value || null;
  return (
    <View style={{ gap: 8 }}>
      {title ? <Text style={[FH, { color: V.ink, fontSize: 16 }]}>{t('Where should this go?')}</Text> : null}
      {list.map(([k, name, sub]) => {
        const on = cur ? cur === k : false;
        const sug = k === suggest;
        return (
          <Pressable key={k} onPress={() => onPick(k)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t(name)}
            style={{ borderRadius: 14, padding: 13, gap: 2, borderWidth: 1.5, borderColor: on || (!cur && sug) ? V.blue : V.line, backgroundColor: on ? V.surf2 : V.surf }}>
            {sug ? <Text style={{ color: V.blue, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>{t('Suggested').toUpperCase()}</Text> : null}
            <Text style={{ color: V.ink, fontSize: 15, fontWeight: '700' }}>{t(name)}</Text>
            <Text style={{ color: V.mute, fontSize: 12.5, lineHeight: 17 }}>{t(sub)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
