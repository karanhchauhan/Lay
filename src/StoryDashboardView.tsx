import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { Icon, Pill, ui } from './components';
import { c, m } from './mobile';
import type { StoryDashboardRow } from './storyDashboardModel';
import { storyProgressValues } from './animeStats';

const colours=['#8661B0','#B396CD','#D0BFE4','#B3D2C4','#E5BED1'];
const shortNumber=(value:number)=>new Intl.NumberFormat('en',{maximumFractionDigits:1,notation:value>=10000?'compact':'standard'}).format(value);
export function StoryDashboardView({ row, sample }: { row: StoryDashboardRow; sample: boolean }) {
  const anime=row.kind==='ANIME',stats=row.metrics;
  const progress=storyProgressValues(stats,row.loaded);
  const main=anime?progress.watchMinutes===null?'—':shortNumber(progress.watchMinutes/60):progress.chapters===null?'—':shortNumber(progress.chapters);
  return <View style={{gap:16}}>
    <LinearGradient colors={['#D3BCEB','#E6D6F6','#F3EAF9']} start={{x:0,y:0}} end={{x:1,y:1}} style={s.hero}>
      <View pointerEvents="none" accessible={false} style={s.orbit}><Svg width="190" height="190" viewBox="0 0 190 190"><Circle cx="95" cy="95" r="72" stroke="#B794D7" strokeWidth="24" fill="none" opacity=".36"/><Circle cx="156" cy="52" r="17" fill="#FFFFFF" opacity=".7"/></Svg></View>
      <View style={m.between}><Text style={[m.eyebrow,{color:'#614078'}]}>YOUR KIND OF WORLDS</Text><Icon name={anime?'planet-outline':'book-outline'} color={c.plum} size={25}/></View>
      <Text style={[m.headline,{fontSize:28,maxWidth:255}]}>{row.genres[0]?.label??'Every story starts somewhere.'}{row.genres[1]?`\nwith a little ${row.genres[1].label.toLowerCase()}.`:''}</Text>
      <View style={{marginTop:12}}><Text style={s.bigNumber}>{main}<Text style={{fontSize:21}}>{anime?' h':''}</Text></Text><Text style={[ui.small,{color:'#614078'}]}>{anime?'Estimated watch time':'Chapters logged'}</Text></View>
      <View style={[m.row,{flexWrap:'wrap'}]}><Pill>{`${row.loaded} ${anime?'anime titles':'reading titles'}`}</Pill><Pill>{`${row.liked} rated 70+`}</Pill></View>
      <Text style={[ui.caption,{color:'#614078'}]}>{sample?'FICTIONAL DESIGN SNAPSHOT':row.partial?'PARTIAL PUBLIC SNAPSHOT':'PUBLIC LIST SNAPSHOT'} · NOT LIFETIME TOTALS</Text>
    </LinearGradient>

    <View style={[m.row,{alignItems:'stretch',gap:12}]}>
      <StatTile icon={anime?'play-circle-outline':'albums-outline'} value={(anime?progress.episodes:progress.volumes)===null?'—':shortNumber((anime?progress.episodes:progress.volumes)!)} label={anime?'Episodes logged':'Volumes logged'} tint={c.lilac}/>
      <StatTile icon="star-outline" value={stats?.averageRating===null||stats?.averageRating===undefined?'—':String(stats.averageRating)} label="Your average rating" detail={stats?`${stats.ratedTitles} rated · /100`:'No rating data'} tint="#EDF3EC"/>
    </View>

    {!sample && !!row.topTitles?.length && <View style={m.card}>
      <Text style={m.sectionTitle}>Your top {anime?'anime':'reading'} picks</Text>
      <Text style={ui.caption}>Highest rated among the up to 100 loaded {anime?'anime':'reading'} entries. Your private dashboard only—not shown on the map or share cards.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:11,paddingVertical:6}} accessibilityLabel="Your top AniList titles">
        {row.topTitles.map((item,index)=><View key={`${item.title}-${index}`} style={{width:96,gap:7}}>
          <View style={s.cover}>{item.coverUrl?<Image source={{uri:item.coverUrl}} style={{width:96,height:132}} accessibilityLabel={`${item.title} cover`} />:<Icon name={anime?'planet-outline':'book-outline'} size={35} color={c.purple}/>}</View>
          <Text style={[ui.small,{fontSize:12}]} numberOfLines={2}>{item.title}</Text>
        </View>)}
      </ScrollView>
      <Text style={ui.caption}>Cover art loads directly from AniList when available.</Text>
    </View>}

    <View style={m.card}><View style={[m.between,{flexWrap:'wrap',gap:8}]}><Text style={m.sectionTitle}>Your genre constellation</Text><Pill>{row.genres.length?row.genres[0].label:'NO GENRES YET'}</Pill></View>
      <GenreRadar row={row}/>
      <View style={[m.chips,{gap:7}]}>{row.genres.map((genre,index)=><View key={genre.label} style={[s.legend,{backgroundColor:index===0?c.lilac:c.canvas}]}><View style={[s.dot,{backgroundColor:colours[index]}]}/><Text style={ui.small}>{genre.label} · {genre.count}</Text></View>)}</View>
      <Text style={ui.caption}>Frequency among {row.liked} liked titles. One story can have several genres.</Text>
    </View>

    <View style={m.card}><Text style={m.sectionTitle}>Where your stories are</Text><View style={[m.row,{gap:20,flexWrap:'wrap'}]}>
      <CollectionRing row={row}/><View style={{flex:1,minWidth:120,gap:12}}>{[{label:'Completed',count:row.completed??0},{label:anime?'Watching':'Reading',count:row.inProgress??0},{label:'On pause',count:stats?.paused??0},{label:'For later',count:stats?.planned??0},{label:'Dropped',count:stats?.dropped??0}].map((item,index)=><View key={item.label} style={m.between}><View style={m.row}><View style={[s.dot,{backgroundColor:colours[index]}]}/><Text style={ui.small}>{item.label}</Text></View><Text style={ui.h3}>{item.count}</Text></View>)}</View>
    </View></View>

    {!!stats?.formats.length&&<View style={m.card}><Text style={m.sectionTitle}>{anime?'More than just a series.':'On your reading shelf.'}</Text><View style={[m.row,{flexWrap:'wrap',gap:12}]}>{(anime?stats.formats:stats.origins.length?stats.origins:stats.formats).map(item=><View key={item.label} style={s.format}><Text style={[ui.h3,{fontSize:24}]}>{item.count}</Text><Text style={ui.small}>{item.label}</Text></View>)}</View>
      {!anime&&<><View style={m.chips}>{stats.formats.map(item=><Pill key={item.label}>{`${item.label} · ${item.count}`}</Pill>)}</View><Text style={ui.caption}>Origin groups use AniList metadata. Webtoons overlap these groups; they are not a separate reliable count. Reading hours are unavailable here.</Text></>}
    </View>}
    <Text style={ui.caption}>{anime?'Hours estimate = logged episodes × known episode duration; no stopwatch or assumed rewatch time.':'Chapters and volumes use logged public progress, not estimated reading hours.'}{stats?.episodesWithoutDuration?` ${stats.episodesWithoutDuration} episodes have no known runtime and are excluded from hours.`:''}{stats?.unknownProgressTitles?` ${stats.unknownProgressTitles} titles have missing progress; sums use known values only.`:''}{!anime&&stats?.unknownVolumeTitles?` ${stats.unknownVolumeTitles} titles have no volume counter; only known values are summed.`:''} Your average rating describes your ratings, not the quality of your taste.</Text>
  </View>;
}

function StatTile({icon,value,label,detail,tint}:{icon:React.ComponentProps<typeof Icon>['name'];value:string;label:string;detail?:string;tint:string}){
  return <View style={[s.tile,{backgroundColor:tint}]}><Icon name={icon} color={c.purple} size={22}/><Text style={[m.headline,{fontSize:32,lineHeight:40}]}>{value}</Text><Text style={ui.small}>{label}</Text>{detail&&<Text style={ui.caption}>{detail}</Text>}</View>;
}
function GenreRadar({row}:{row:StoryDashboardRow}){
  const count=5,center={x:160,y:119},radius=75;
  const point=(index:number,fraction:number)=>{const angle=-Math.PI/2+index*2*Math.PI/count;return {x:center.x+Math.cos(angle)*radius*fraction,y:center.y+Math.sin(angle)*radius*fraction};};
  const polygon=(fraction:number)=>Array.from({length:count},(_,i)=>point(i,fraction)).map(p=>`${p.x},${p.y}`).join(' ');
  const data=Array.from({length:count},(_,i)=>point(i,Math.min(1,(row.genres[i]?.count??0)/Math.max(1,row.liked))));
  const label=row.genres.map(g=>`${g.label}, ${g.count} liked titles`).join('; ');
  return <View accessible accessibilityRole="image" accessibilityLabel={`Genre frequency radar: ${label||'no genre data'}`}>
    <Svg accessible={false} width="100%" height={245} viewBox="0 0 320 245">
      {[1,.75,.5,.25].map(f=><Polygon key={f} points={polygon(f)} fill={f===1?'#F5F0FA':'none'} stroke="#E1D6EA" strokeWidth={1}/>)}
      {Array.from({length:count},(_,i)=>{const p=point(i,1);return <Line key={i} x1={center.x} y1={center.y} x2={p.x} y2={p.y} stroke="#E1D6EA"/>;})}
      <Polygon points={data.map(p=>`${p.x},${p.y}`).join(' ')} fill="#B99AD9" fillOpacity={.45} stroke="#8057A9" strokeWidth={2.5}/>
      {data.map((p,i)=><Circle key={i} cx={p.x} cy={p.y} r={4} fill="#8057A9" stroke="#FFFFFF" strokeWidth={2}/>)}
      {row.genres.map((g,i)=>{const p=point(i,1.37);return <SvgText key={g.label} x={p.x} y={p.y} fill="#71647D" fontFamily="Manrope_500Medium" fontSize={10} textAnchor="middle">{g.label}</SvgText>;})}
      {!row.genres.length&&<SvgText x={160} y={119} fill="#71647D" fontFamily="Manrope_500Medium" fontSize={12} textAnchor="middle">A few more stories?</SvgText>}
    </Svg>
  </View>;
}
function CollectionRing({row}:{row:StoryDashboardRow}){
  const counts=[row.completed??0,row.inProgress??0,row.metrics?.paused??0,row.metrics?.planned??0,row.metrics?.dropped??0],total=counts.reduce((s,n)=>s+n,0),circumference=2*Math.PI*48;
  let offset=0;
  return <View accessible accessibilityRole="image" accessibilityLabel={`${row.loaded} loaded titles; ${counts[0]} completed, ${counts[1]} in progress, ${counts[2]} paused, ${counts[3]} planned, ${counts[4]} dropped`}>
    <Svg accessible={false} width={140} height={140} viewBox="0 0 140 140"><Circle cx={70} cy={70} r={48} fill="none" stroke="#F0E9F6" strokeWidth={17}/>
      {counts.map((value,index)=>{const length=total?value/total*circumference:0,start=offset;offset+=length;return value?<Circle key={index} cx={70} cy={70} r={48} fill="none" stroke={colours[index]} strokeWidth={17} strokeDasharray={`${length} ${circumference-length}`} strokeDashoffset={-start} rotation={-90} origin="70,70"/>:null;})}
      <SvgText x={70} y={72} textAnchor="middle" fill="#342344" fontFamily="Manrope_700Bold" fontSize={28} fontWeight="700">{row.loaded}</SvgText><SvgText x={70} y={91} textAnchor="middle" fill="#71647D" fontFamily="Manrope_500Medium" fontSize={10}>TITLES</SvgText>
    </Svg>
  </View>;
}
const s=StyleSheet.create({
  hero:{padding:22,borderRadius:30,gap:10,overflow:'hidden'},orbit:{position:'absolute',right:-55,top:5},bigNumber:{fontFamily:'Manrope_800ExtraBold',fontSize:54,lineHeight:65,color:c.plum},
  tile:{flex:1,borderRadius:24,padding:18,gap:5,minWidth:0},legend:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:7,borderRadius:18},
  dot:{width:7,height:7,borderRadius:4},format:{padding:14,borderRadius:18,backgroundColor:c.lavender,gap:4,minWidth:110,flexGrow:1},
  cover:{width:96,height:132,borderRadius:14,overflow:'hidden',backgroundColor:c.lilac,justifyContent:'center',alignItems:'center'},
});
