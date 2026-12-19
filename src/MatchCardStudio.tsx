import React, { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { Button, Icon, IconButton, ui } from './components';
import { Chip, c, m } from './mobile';
import { CARD_DESIGNS, CARD_DESIGN_LABELS, CARD_FORMATS, CARD_KINDS, CARD_LABELS, CARD_THEMES, DEFAULT_CARD, cardSize, renderSampleCard, sampleComparison, type CardOptions } from './matchCards';
import { exportCard } from './cardExport';

export function MatchCardEntry({ reduced }: { reduced: boolean }) {
  const [open, setOpen] = useState(false);
  return <><View style={[m.card, m.purpleCard]}><View style={m.between}><Icon name="sparkles-outline" color={c.purple} /><Text style={m.eyebrow}>COMMON GROUND · DESIGN PREVIEW</Text></View><Text style={[m.headline, { fontSize: 26 }]}>Some things are better{ '\n' }in common.</Text><Text style={ui.body}>Two people. Shared favourites. One little keepsake. Try Lay’s new card design with fictional matches.</Text><Button label="Open sample card studio" icon="color-palette-outline" onPress={() => setOpen(true)} /></View>{open && <MatchCardStudio reduced={reduced} onClose={() => setOpen(false)} />}</>;
}
export function MatchCardStudio({ reduced, onClose }: { reduced: boolean; onClose: () => void }) {
  const [options, setOptions] = useState<CardOptions>(DEFAULT_CARD);
  const [width, setWidth] = useState(320), [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const view = useRef<View>(null), alive = useRef(true), lock = useRef(false);
  const data = sampleComparison(options.kind), size = cardSize(options.format);
  useEffect(() => {
    alive.current = true;
    const app = AppState.addEventListener('change', value => { if (value === 'background') { alive.current = false; onClose(); } });
    const hide = () => { if (document.visibilityState !== 'visible') { alive.current = false; onClose(); } };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', hide);
    return () => { alive.current = false; app.remove(); if (Platform.OS === 'web') document.removeEventListener('visibilitychange', hide); };
  }, []);
  const change = (next: Partial<CardOptions>) => { if (!lock.current) { setOptions(value => ({ ...value, ...next })); setNotice(''); setError(''); } };
  const close = () => { alive.current = false; onClose(); };
  const save = async () => {
    if (lock.current || !ready) return;
    lock.current = true; setBusy(true); setNotice(''); setError('');
    try {
      const result = await exportCard(view.current, options, () => alive.current);
      if (alive.current) {
        if (result === 'unavailable') setError('Image sharing is unavailable here. Try the browser download or an installed development build.');
        else if (result !== 'cancelled') setNotice(result === 'downloaded' ? 'PNG download started. The sample label stays on the image.' : 'Sharing options opened. Nothing was posted automatically.');
      }
    } catch { if (alive.current) setError('Could not export the image. Your design is still here—try again.'); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  };
  return <Modal visible animationType={reduced ? 'none' : 'slide'} onRequestClose={close}><SafeAreaView style={m.root}><View style={m.frame}>
    <View style={m.header}><IconButton name="arrow-back" label="Close card studio" onPress={close} /><View style={{ flex: 1 }}><Text style={ui.h3}>Common ground</Text><Text style={ui.caption}>A LAY KEEPSAKE · SAMPLE EDITION</Text></View></View>
    <ScrollView contentContainerStyle={[m.content, { paddingTop: 10 }]}>
      <Text style={ui.body}>A design you can actually take with you. These two personas and their favourites are fictional—not your connected accounts.</Text>
      <View style={m.chips}>{CARD_KINDS.map(kind => <Chip key={kind} label={CARD_LABELS[kind]} selected={options.kind === kind} onPress={() => change({ kind })} />)}</View>
      <Text style={ui.h3}>Six ways to say “we have something in common.”</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10,paddingVertical:3}}>{CARD_DESIGNS.map(design=><Pressable key={design} accessibilityRole="button" accessibilityLabel={`Choose card design: ${CARD_DESIGN_LABELS[design]}`} accessibilityState={{selected:options.design===design,disabled:busy}} disabled={busy} onPress={()=>change({design})} style={{width:104,gap:7,padding:5,borderWidth:2,borderRadius:17,borderColor:options.design===design?c.purple:c.border,backgroundColor:c.lavender}}><View accessible={false} style={{height:90,width:90,overflow:'hidden',borderRadius:10}}><SvgXml xml={renderSampleCard({...options,design,format:'square'})} width="100%" height="100%"/></View><Text style={[ui.caption,{textAlign:'center',color:c.plum}]}>{CARD_DESIGN_LABELS[design]}</Text></Pressable>)}</ScrollView>
      <Text style={ui.caption}>{options.kind==='music'?'Spotify sharing concept · no Spotify account data or Blend connection.':options.kind==='animanga'?'AniList sharing concept · connected-list results are not exported yet.':'Original Lay layouts · fictional examples only.'}</Text>
      <View onLayout={event => setWidth(Math.min(480, event.nativeEvent.layout.width))} style={{ alignItems: 'center', width: '100%' }}>
        <View ref={view} collapsable={false} onLayout={() => setReady(true)} accessible accessibilityRole="image" accessibilityLabel={`Fictional Lay card: blue.dawn and river.days, ${data.score}% sample shared-picks overlap. Not connected.`} style={{ width, height: width * size.height / size.width }}><SvgXml xml={renderSampleCard(options)} width="100%" height="100%" /></View>
      </View>
      <Text style={ui.h3}>Make it your kind of card</Text><View style={m.chips}>{CARD_THEMES.map(theme => <Chip key={theme} label={{ lilac: 'Lilac', afterglow: 'Afterglow', paper: 'Paper' }[theme]} selected={options.theme === theme} onPress={() => change({ theme })} />)}</View>
      <View style={m.chips}>{CARD_FORMATS.map(format => <Chip key={format} label={format === 'story' ? 'Story · 9:16' : 'Square · 1:1'} selected={options.format === format} onPress={() => change({ format })} />)}</View>
      <View style={m.card}><Text style={ui.h3}>What does this sample score mean?</Text><Text style={ui.small}>Shared picks divided by all distinct picks. Categories count equally when both have enough picks; an unconnected category isn’t a zero. This is a scoring experiment, not a prediction of friendship.</Text>{data.rows.map(row => <View key={row.category} style={m.between}><Text style={ui.small}>{CARD_LABELS[row.category]}</Text><Text style={ui.h3}>{row.shared.length} / {row.union} picks · {row.score}%</Text></View>)}<Text style={ui.caption}>No Spotify, Letterboxd, AniList, MAL or Strava data was used for this card. Provider comparisons don’t feed cards yet; shared invitations are not connected.</Text></View>
      {!!error && <Text accessibilityRole="alert" style={m.errorText}>{error}</Text>}{!!notice && <Text accessibilityLiveRegion="polite" style={ui.small}>{notice}</Text>}
      <Button label={busy ? 'Preparing image…' : Platform.OS === 'web' ? 'Download sample PNG' : 'Share sample image'} icon="share-outline" disabled={busy || !ready} onPress={() => void save()} />
      <Text style={ui.caption}>Export keeps the sample watermark. No uploads, account links or automatic Instagram posts.</Text>
    </ScrollView>
  </View></SafeAreaView></Modal>;
}
