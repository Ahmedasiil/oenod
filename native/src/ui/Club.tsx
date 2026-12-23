// Shared bits for the 5.1 Text and Email marketing screens.
import React from 'react';
import { t } from '../lib/i18n';
import { Tag } from './T1';

/** A campaign's status as a coloured tag. */
export const campTag = (s: string) => {
  const m: Record<string, [string, 'good' | 'warn' | 'bad' | 'info' | 'plain']> = { draft: [t('Draft'), 'plain'], scheduled: [t('Scheduled'), 'info'], sending: [t('Sending'), 'info'], sent: [t('Sent'), 'good'],
    done: [t('Sent'), 'good'], held: [t('On hold'), 'warn'], canceled: [t('Stopped'), 'bad'], failed: [t('Failed'), 'bad'] };
  const [x, tone] = m[s] || [s, 'plain' as const];
  return <Tag text={x} tone={tone} />;
};
export const pct = (n: number | null | undefined) => (n == null ? '—' : `${n}%`);
