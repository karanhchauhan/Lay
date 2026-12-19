import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Button, Icon, Pill, ui } from './components';
import { Sheet, c, m } from './mobile';
import { CARD_LABELS, sampleComparison } from './matchCards';
import { MatchCardStudio } from './MatchCardStudio';
export function SampleTasteDiscovery({ reduced, onMessage }: { reduced: boolean; onMessage?: (alias: string) => void }) {
  const [open,setOpen]=useState(false),[card,setCard]=useState(false);
  const pair=sampleComparison('together');
  return <><View style={[m.card,m.purpleCard]}><View style={m.between}><Text style={m.sectionTitle}>A little common ground</Text><Pill>SAMPLE PAIR</Pill></View><Text style={ui.small}>Try the profile peek and story-card design with two fictional people. They are not nearby users or connected accounts.</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="View sample taste for river.days" onPress={()=>setOpen(true)} style={[m.row,{minHeight:60}]}><Avatar kind="frog" size={48}/><View style={{flex:1}}><Text style={ui.h3}>river.days</Text><Text style={ui.small}>Music, stories & quiet little worlds</Text></View><Icon name="arrow-forward" color={c.purple}/></Pressable>
  </View>{open&&(card?<MatchCardStudio reduced={reduced} onClose={()=>setCard(false)}/>:<Sheet title="Something in common" reduced={reduced} onClose={()=>setOpen(false)}>
    <Pill>FICTIONAL COMPARISON</Pill><View style={[m.row,{justifyContent:'center',paddingVertical:12}]}><Avatar kind="cat" size={60}/><Icon name="add" color={c.purple}/><Avatar kind="frog" size={60}/></View><Text style={[ui.h3,{textAlign:'center'}]}>blue.dawn × river.days</Text><Text style={[m.headline,{fontSize:48,textAlign:'center'}]}>{pair.score}%</Text><Text style={[ui.body,{textAlign:'center'}]}>Shared-picks overlap, not a rating of either person.</Text>
    {pair.rows.map(row=><View key={row.category} style={m.card}><View style={m.between}><Text style={ui.h3}>{CARD_LABELS[row.category]}</Text><Text style={ui.h3}>{row.score}%</Text></View><Text style={ui.small}>{row.shared.length} shared picks among {row.union} distinct picks</Text><View style={m.chips}>{(row.category==='music'?['Dream pop','Indie']:row.category==='animanga'?['Slice of Life','Fantasy']:['Quiet dramas']).map(genre=><Pill key={genre}>{genre}</Pill>)}</View><Text style={ui.caption}>Sample genres{row.category==='films'?' · future film category concept':''}</Text></View>)}
    <Text style={ui.caption}>No Spotify/AniList account data or location is used. This fixed sample pair is independent of your Lay identities.</Text><Button label="View shared story card" icon="share-outline" onPress={()=>setCard(true)}/>
    {onMessage&&<Button label="Say hello in the sample chat" secondary onPress={()=>{setOpen(false);onMessage('river.days');}}/>}
  </Sheet>)}</>;
}
