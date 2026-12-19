import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { threadsCloudMotion } from './threadsMotion';

// Two lightweight flat cloud bands rise across the screen; no delayed route load.
export function ThreadsCloudTransition({ active, reduced }: { active: boolean; reduced: boolean }) {
  const progress=useRef(new Animated.Value(0)).current,[visible,setVisible]=useState(false);
  const {height}=useWindowDimensions(),distance=height;
  useEffect(()=>{
    const plan=threadsCloudMotion(active,reduced);
    progress.stopAnimation();
    if(!plan.enabled){progress.setValue(1);setVisible(false);return;}
    progress.setValue(0);setVisible(true);
    let running=true;
    const animation=Animated.timing(progress,{toValue:1,duration:plan.duration,easing:Easing.inOut(Easing.cubic),useNativeDriver:Platform.OS!=='web'});
    animation.start(({finished})=>{if(running&&finished)setVisible(false);});
    return()=>{running=false;animation.stop();};
  },[active,reduced,progress]);
  if(!visible||reduced||!active)return null;
  const opacity=progress.interpolate({inputRange:[0,.1,.55,.9,1],outputRange:[0,.9,.96,.38,0]});
  const back=progress.interpolate({inputRange:[0,1],outputRange:[distance*.96,-distance*.84]});
  const front=progress.interpolate({inputRange:[0,1],outputRange:[distance*1.2,-distance*.62]});
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill,{zIndex:40,overflow:'hidden'}]}>
    <Animated.View testID="threads-cloud-back" style={[s.cloud,{height:distance*.72,opacity,transform:[{translateY:back}]}]}><Cloud color="#DDC9ED"/></Animated.View>
    <Animated.View testID="threads-cloud-front" style={[s.cloud,{height:distance*.72,opacity,transform:[{translateY:front}]}]}><Cloud color="#F5EEF9"/></Animated.View>
  </View>;
}
function Cloud({color}:{color:string}){return <Svg accessible={false} width="100%" height="100%" viewBox="0 0 1000 420" preserveAspectRatio="none"><Path d="M0 130 C65 65 125 80 180 120 C230 40 325 42 382 116 C445 62 515 72 558 130 C615 66 690 55 742 124 C810 55 895 70 940 124 C965 110 985 110 1000 126 L1000 420 H0 Z" fill={color}/></Svg>;}
const s=StyleSheet.create({cloud:{position:'absolute',top:0,left:0,right:0}});
