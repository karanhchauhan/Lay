import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { Avatar, Icon, ui } from './components';
import { c, m } from './mobile';
export function ScreenGlow({ threads = false }: { threads?: boolean }) {
  return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill,{overflow:'hidden'}]}><LinearGradient colors={threads ? ['#E5D5F5','#F3EBFB','#FAF8FD'] : ['#EDE3F8','#F8F4FC','#FAF8FD']} locations={[0,.35,.75]} style={[StyleSheet.absoluteFill,{height:700}]} /><View style={{position:'absolute',top:-180,right:-140,width:400,height:400,borderRadius:200,backgroundColor:'#D8C3F1',opacity:.25}} /></View>;
}
export function PeopleHero() {
  return <LinearGradient colors={['#D8C3F0','#E7D7F6','#F7EDF9']} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:30,padding:24,gap:12,overflow:'hidden',minHeight:224}}>
    <View pointerEvents="none" accessible={false} style={{position:'absolute',right:-65,top:25,width:240,height:240}}><Svg width="100%" height="100%" viewBox="0 0 240 240"><Circle cx="125" cy="125" r="100" fill="none" stroke="#BA98DA" strokeWidth="28" opacity=".35"/><Path d="M5 160Q100 15 240 70" fill="none" stroke="#FFFFFF" strokeWidth="12" opacity=".65"/></Svg></View>
    <Text style={[m.eyebrow,{color:'#614078'}]}>SOMEWHERE BETWEEN YOU & ME</Text><Text style={[m.headline,{fontSize:34,lineHeight:41,maxWidth:280}]}>Find your people.</Text><Text style={[ui.body,{color:'#614C71',maxWidth:270}]}>A song. A story. A point of view.{ '\n' }Start with something in common.</Text><View style={[m.row,{marginTop:6}]}><Avatar kind="cat" size={34}/><View style={{marginLeft:-16}}><Avatar kind="frog" size={34}/></View><Icon name="sparkles-outline" color={c.purple} size={18}/><Text style={[ui.small,{color:'#614078'}]}>Different worlds. Shared interests.</Text></View>
  </LinearGradient>;
}
