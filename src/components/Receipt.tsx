import React, { useRef } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Button, Row } from './ui';
import { PixMark } from './Logo';
import { LevelAvatar } from './Career';
import type { LevelInfo } from '@/lib/progress';
import { c, font, radius, space } from '@/theme/tokens';

/**
 * The weekend's recap, sized for WhatsApp / Instagram: score, rank, your best call, and a stamp for
 * a Perfect Card, a Send It or an exact podium. One card, one share button — the same text goes out
 * if images can't.
 */
export function Receipt({ showTitle, total, rank, of, correct, picks, best, perfect, exactPodium, driver }: {
  showTitle: string; total: number; rank: number; of: number; correct: number; picks: number;
  best: { prompt: string; answer: string; share: number; points: number } | null; perfect: boolean; exactPodium?: boolean;
  /** who's sharing: helmet with level border, level and weekends-in-a-row streak */
  driver?: { name: string; info: LevelInfo; streak: number };
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ref = useRef<any>(null);
  const pct = best ? Math.max(1, Math.round(best.share * 100)) : 0;
  const sendIt = !!best && best.share <= 0.1;
  const headline = perfect ? 'PERFECT CARD.' : exactPodium ? 'PODIUM PROPHET.' : sendIt ? 'SENT IT.' : rank === 1 && of > 1 ? 'P1. CHEQUERED FLAG.' : 'IN THE POINTS.';
  const text = [
    `GRAND PIX · ${showTitle}`,
    `${total} pts · #${rank} of ${of} · ${correct}/${picks} right${perfect ? ' · PERFECT CARD' : ''}`,
    best ? `Best call: ${best.answer} — only ${pct}% saw it coming (+${best.points})` : null,
    driver ? `${driver.info.title}${driver.streak >= 2 ? ` · ${driver.streak} weekends in a row` : ''}` : null,
  ].filter(Boolean).join('\n');

  async function send() {
    try {
      if (Platform.OS !== 'web' && ref.current && (await Sharing.isAvailableAsync())) {
        const uri = await captureRef(ref, { format: 'png', quality: 1 });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your weekend' });
        return;
      }
    } catch {
      // fall back to text below
    }
    if (Platform.OS === 'web') {
      const nav = navigator as Navigator & { share?: (d: object) => Promise<void> };
      if (nav.share) await nav.share({ text }).catch(() => {});
      else await nav.clipboard?.writeText(text);
      return;
    }
    await Share.share({ message: text });
  }

  const medal = rank === 1 ? c.gold : rank === 2 ? c.silver : rank === 3 ? c.bronze : '#fff';
  return (
    <View style={{ gap: space(2) }}>
      <View ref={ref} collapsable={false} style={{ backgroundColor: c.primary, borderRadius: radius.xl, padding: space(5), gap: space(4), overflow: 'hidden' }}>
        <View style={{ position: 'absolute', right: -10, top: -10, flexDirection: 'row', flexWrap: 'wrap', width: 120, opacity: 0.16 }}>
          {Array.from({ length: 36 }, (_, i) => <View key={i} style={{ width: 20, height: 20, backgroundColor: (Math.floor(i / 6) + i) % 2 ? '#fff' : 'transparent' }} />)}
        </View>
        <Row style={{ justifyContent: 'space-between' }}>
          <PixMark size={26} tile={c.bg} />
          <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.2, color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase' }} numberOfLines={1}>{showTitle}</Text>
        </Row>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 44, lineHeight: 44, color: '#fff' }}>{headline}</Text>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: 'rgba(255,255,255,0.75)' }}>POINTS</Text>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 40, lineHeight: 42, color: '#fff' }}>{total}</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: 'rgba(255,255,255,0.75)' }}>RIGHT</Text>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 28, color: '#fff' }}>{correct}/{picks}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: 'rgba(255,255,255,0.75)' }}>RANK</Text>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 28, color: medal }}>#{rank}<Text style={{ fontSize: 15, color: 'rgba(255,255,255,0.75)' }}> / {of}</Text></Text>
          </View>
        </Row>
        {best ? (
          <View style={{ backgroundColor: 'rgba(16,17,22,0.22)', borderRadius: radius.md, padding: space(3.5), gap: 2 }}>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: 'rgba(255,255,255,0.75)' }}>BEST CALL</Text>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 24, color: '#fff', textTransform: 'uppercase' }} numberOfLines={1}>{best.answer}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12.5, color: 'rgba(255,255,255,0.88)' }} numberOfLines={1}>{best.prompt}</Text>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 14, color: c.gold }}>Only {pct}% saw it coming · +{best.points}</Text>
          </View>
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          {driver ? (
            <Row gap={2} style={{ flex: 1 }}>
              <LevelAvatar name={driver.name} info={driver.info} streak={driver.streak} size={30} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: '#fff' }} numberOfLines={1}>{driver.name}</Text>
                <Text style={{ fontFamily: font.bodySemi, fontSize: 10.5, letterSpacing: 0.8, color: 'rgba(255,255,255,0.8)', textTransform: 'uppercase' }} numberOfLines={1}>
                  {driver.info.title}{driver.streak >= 2 ? ` · ${driver.streak} in a row` : ''}
                </Text>
              </View>
            </Row>
          ) : <View />}
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 16, color: '#fff', letterSpacing: 0.6 }}>GRAND <Text style={{ color: c.bg }}>PIX</Text></Text>
        </Row>
      </View>
      <Button title="Share my weekend" icon="share-outline" variant="secondary" onPress={send} />
    </View>
  );
}
