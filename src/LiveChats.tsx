import React, { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Icon, IconButton, ui } from './components';
import { Age, Empty, Field, Sheet, c, m } from './mobile';
import { DEMO_MAIN_PEERS, visibleChats, visiblePosts, type AvatarKind, type Conversation, type SocialState } from './social';
import { ICEBREAKERS } from './catalog';
import type { LiveAction } from './liveCommands';
import { ScreenGlow } from './Surfaces';
import { CHAT_EMOJI_GROUPS, shouldSendChatKey } from './chatComposer';
export type ChatPeer = { alias: string; avatar: AvatarKind };
export function LiveChats({ state, perform, busy, reduced, onReport, onExplore, initialAlias, onOpened, context = 'main', findPeer, offline = false }: {
  state: SocialState; perform: (action: LiveAction) => Promise<string | undefined>; busy: boolean; reduced: boolean;
  onReport: (alias: string) => void; onExplore: () => void; initialAlias: string | null; onOpened: () => void;
  context?: 'main' | 'threads'; findPeer?: (alias: string) => Promise<ChatPeer | null>; offline?: boolean;
}) {
  const space = state.spaces[state.active], chats = visibleChats(state);
  const peers = context === 'threads' ? [...new Map(visiblePosts(state).filter(post => !post.mine && post.alias !== space.profile.alias).map(post => [post.alias,{alias:post.alias,avatar:post.avatar}])).values()] : state.live ? [] : DEMO_MAIN_PEERS;
  const [peer,setPeer] = useState<ChatPeer|null>(null), [query,setQuery] = useState(''), [draft,setDraft] = useState(''), [error,setError] = useState('');
  const [folder,setFolder] = useState<'messages'|'requests'>('messages'), [newChat,setNewChat] = useState(false), [options,setOptions] = useState(false), [starters,setStarters] = useState(false);
  const [lookup,setLookup] = useState(''), [finding,setFinding] = useState(false);
  const [emojis,setEmojis] = useState(false);
  const [emojiGroup,setEmojiGroup] = useState<keyof typeof CHAT_EMOJI_GROUPS>('Faces'),[foreground,setForeground] = useState(true);
  const [shareNotice,setShareNotice] = useState('');
  const input = useRef<TextInput>(null),messages = useRef<ScrollView>(null), sending = useRef(false), alive = useRef(true), lookupVersion = useRef(0);
  useEffect(()=>{const sub=AppState.addEventListener('change',value=>setForeground(value==='active'));return()=>sub.remove();},[]);
  const open = chats.find(chat => chat.alias === peer?.alias), canWrite = !open || open.status === 'accepted';
  const incoming = chats.filter(chat => chat.status === 'request'), outgoing = chats.filter(chat => chat.status === 'outgoing');
  const firstMessageIdeas = context === 'threads' ? ICEBREAKERS : ['👋 Hey! Looks like we have something in common.',...ICEBREAKERS.slice(1)];
  useEffect(()=>{ alive.current=true; return()=>{alive.current=false;lookupVersion.current++;}; },[]);
  const openPeer = (value:ChatPeer) => { setPeer(value);setDraft('');setError('');setNewChat(false);setStarters(false);setEmojis(false);setOptions(false); };
  useEffect(()=>{ if(!initialAlias)return;const found=chats.find(chat=>chat.alias===initialAlias)??peers.find(p=>p.alias===initialAlias);if(found)openPeer(found);else setError('That person is no longer available.');onOpened(); },[initialAlias]);
  const close = () => { if(busy||sending.current)return;setPeer(null);setDraft('');setError('');setOptions(false);setStarters(false);setEmojis(false); };
  const action = async(value:LiveAction,done?:()=>void)=>{
    if(sending.current||busy)return;sending.current=true;
    try{const result=await perform(value);if(alive.current){setError(result??'');if(!result)done?.();}}finally{sending.current=false;}
  };
  const send = () => { if(peer&&canWrite&&draft.trim())void action(open?{type:'message',chatId:open.id,body:draft,offline}:{type:'request-chat',alias:peer.alias,intro:draft},()=>{setDraft('');setStarters(false);setEmojis(false);}); };
  const lookupMain = async()=>{
    if(finding||!findPeer||!lookup.trim())return;const version=++lookupVersion.current;setFinding(true);setError('');
    try{const value=await findPeer(lookup.trim());if(alive.current&&version===lookupVersion.current){if(value)openPeer(value);else setError('No available main profile with that username.');}}
    catch{if(alive.current&&version===lookupVersion.current)setError('Could not find that profile. Try again.');}
    finally{if(alive.current&&version===lookupVersion.current)setFinding(false);}
  };
  const matches = (chat:Conversation)=>chat.alias.toLowerCase().includes(query.trim().toLowerCase());
  const shareMainAlias=async()=>{try{const message='Find me on lay: '+space.profile.alias;if(Platform.OS==='web'){if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(message);setShareNotice('Your username is copied.');}else await Share.share({message,title:'Find me on lay'});}catch{setShareNotice('Could not share automatically. You can copy your username above.');}};
  const row = (chat:Conversation) => <Pressable key={chat.id} accessibilityRole="button" accessibilityLabel={'Open conversation with '+chat.alias} onPress={()=>openPeer(chat)} style={s.conversation}>
    <View style={s.avatarRing}><Avatar kind={chat.avatar} size={52}/></View><View style={{flex:1,gap:4}}><View style={m.between}><Text style={[ui.h3,{fontSize:15}]}>{chat.alias}</Text><Age timestamp={chat.messages.at(-1)?.createdAt??chat.createdAt??Date.now()} now={Date.now()}/></View><Text numberOfLines={1} style={ui.small}>{chat.messages.at(-1)?.body??chat.intro}</Text>{chat.status!=='accepted'&&<Text style={[ui.caption,{color:c.purple}]}>{chat.status==='outgoing'?'Request sent':'Wants to chat with you'}</Text>}</View><Icon name="chevron-forward" size={16}/>
  </Pressable>;
  const accepted = chats.filter(chat=>chat.status==='accepted'&&matches(chat));
  return <>
    <View style={m.between}><View style={m.row}>{folder==='requests'&&<IconButton name="arrow-back" label="Back to messages" onPress={()=>setFolder('messages')}/>}<View><Text style={m.eyebrow}>{context==='threads'?'YOUR THREADS IDENTITY':space.profile.alias}</Text><Text accessibilityRole="header" style={[m.headline,{fontSize:30}]}>{folder==='requests'?'Requests':context==='threads'?'Threads inbox':'Messages'}</Text></View></View><IconButton name="create-outline" label={context==='threads'?'New Threads chat':'New main chat'} onPress={()=>{if(!busy){setNewChat(true);setLookup('');setError('');}}}/></View>
    <View style={[m.search,{backgroundColor:'#F0EAF5',borderWidth:0,borderRadius:22}]}><Icon name="search-outline"/><TextInput accessibilityLabel="Search conversations" placeholder="Search messages" placeholderTextColor={c.muted} value={query} onChangeText={setQuery} style={m.searchInput}/>{!!query&&<IconButton name="close" label="Clear conversation search" onPress={()=>setQuery('')}/>}</View>
    {folder==='messages'?<><View style={m.between}><Text style={m.sectionTitle}>Your conversations</Text><Pressable accessibilityRole="button" accessibilityLabel={'Open message requests, '+incoming.length+' incoming'} onPress={()=>setFolder('requests')} style={s.requestLink}><Text style={[ui.h3,{color:c.purple}]}>Requests{incoming.length?' · '+incoming.length:''}</Text><Icon name="chevron-forward" color={c.purple} size={16}/></Pressable></View>
      {accepted.length?accepted.map(row):<Empty icon="chatbubbles-outline" title={query?'No conversations found.':'Your next hello starts here.'} detail={context==='threads'?'Message someone from a thread. Once a request is accepted, your conversation appears here.':'Find a friend by their lay username and send a message. Accepted conversations appear here.'} action={context==='threads'?'Explore threads':'Start a new chat'} onPress={context==='threads'?onExplore:()=>{setLookup('');setNewChat(true);}}/>}
      {context==='main'&&state.live&&!query&&<View style={[m.card,m.purpleCard]}><Text style={m.sectionTitle}>Let a friend find you.</Text><Text selectable style={ui.h3}>{space.profile.alias}</Text><Text style={ui.small}>Share only your main username. Your Threads identity stays separate.</Text><Button label={Platform.OS==='web'?'Copy my username':'Share my username'} secondary onPress={()=>void shareMainAlias()}/>{!!shareNotice&&<Text accessibilityLiveRegion="polite" style={ui.small}>{shareNotice}</Text>}</View>}
    </>:<><Text style={ui.body}>A first message, on your terms. Accept to keep talking, or decline.</Text>{incoming.filter(matches).length?incoming.filter(matches).map(row):<Empty icon="mail-outline" title="No requests waiting." detail="New invitations will appear here."/>}{outgoing.filter(matches).length>0&&<><Text style={m.sectionTitle}>Sent requests</Text>{outgoing.filter(matches).map(row)}</>}</>}
    {!!error&&!peer&&<Text style={m.errorText} accessibilityRole="alert">{error}</Text>}
    {newChat&&<Sheet title={context==='threads'?'A hello from Threads':'New message'} reduced={reduced} onClose={()=>{lookupVersion.current++;setFinding(false);setNewChat(false);setError('');}}>
      <Text style={ui.body}>{context==='threads'?'Choose someone from the threads you can see. Your Threads identity stays with this conversation.':'Find a main Lay profile by its exact username. Your first message goes to Requests.'}</Text>
      {context==='main'&&state.live&&<><Field label="Lay username" value={lookup} onChange={setLookup} placeholder="Their main profile username" maxLength={24}/><Button label={finding?'Finding profile…':'Find profile'} disabled={finding||!lookup.trim()} onPress={()=>void lookupMain()}/></>}
      {peers.filter(item=>!state.blocked.includes(item.alias)).map(item=><Pressable key={item.alias} accessibilityRole="button" accessibilityLabel={'Message '+item.alias} onPress={()=>openPeer(item)} style={s.conversation}><Avatar kind={item.avatar}/><Text style={[ui.h3,{flex:1}]}>{item.alias}</Text><Icon name="chatbubble-outline"/></Pressable>)}
      {context==='threads'&&!peers.length&&<Empty title="Meet someone in a thread." detail="Available thread authors appear here." action="Browse threads" onPress={()=>{setNewChat(false);onExplore();}}/>}
      {!!error&&<Text style={m.errorText} accessibilityRole="alert">{error}</Text>}
    </Sheet>}
    {peer&&<Modal visible={foreground} animationType={reduced?'none':'slide'} onRequestClose={close}><SafeAreaView style={m.root}><KeyboardAvoidingView style={m.frame} behavior={Platform.OS==='ios'?'padding':'height'}>
      <ScreenGlow threads={context==='threads'}/><View style={[m.header,{backgroundColor:'transparent',borderBottomWidth:1,borderBottomColor:c.border}]}><IconButton name="arrow-back" label="Back to inbox" onPress={close}/><Avatar kind={peer.avatar} size={40}/><View style={{flex:1}}><Text numberOfLines={1} style={ui.h3}>{peer.alias}</Text><Text style={ui.caption}>{context==='threads'?'THREADS CONVERSATION':'LAY CONVERSATION'}</Text></View>{open&&<IconButton name="ellipsis-horizontal" label="Conversation options" onPress={()=>{if(!busy)setOptions(!options);}}/>}</View>
      <ScrollView ref={messages} contentContainerStyle={{padding:18,gap:12,flexGrow:1}} keyboardShouldPersistTaps="handled" onContentSizeChange={()=>messages.current?.scrollToEnd({animated:false})}>
        {options&&open&&<View style={m.card}><Button label="Hide conversation" secondary disabled={busy} onPress={()=>void action({type:'delete-chat',chatId:open.id},()=>{setPeer(null);setOptions(false);})}/><Button label="Block person" secondary disabled={busy} onPress={()=>void action({type:'block',alias:open.alias},()=>{setPeer(null);setOptions(false);})}/><Button label="Report person" secondary disabled={busy} onPress={()=>{const alias=open.alias;close();onReport(alias);}}/></View>}
        <View style={{alignItems:'center',gap:8,paddingVertical:24}}><Avatar kind={peer.avatar} size={76}/><Text style={[ui.h3,{fontSize:19}]}>{peer.alias}</Text><Text style={ui.small}>{!open?'One message can start something.':open.status==='accepted'?'You can keep the conversation going.':'A first hello.'}</Text></View>
        {open&&<><View style={[m.bubble,open.introMine&&m.mine,{backgroundColor:open.introMine?'#E4D1F8':'#FFFFFF'}]}><Text selectable style={ui.body}>{open.intro}</Text><Text style={ui.caption}>{state.live?'First message':'Sample first message'}</Text></View>
          {open.status==='request'&&<View style={m.card}><Text style={ui.h3}>Accept this message request?</Text><View style={m.chips}><Button label="Accept" disabled={busy} onPress={()=>void action({type:'accept',chatId:open.id})}/><Button label="Decline" secondary disabled={busy} onPress={()=>void action({type:'decline',chatId:open.id},()=>setPeer(null))}/></View></View>}
          {open.status==='outgoing'&&<View style={m.card}><Text style={ui.small}>Request sent. More messages unlock when they accept.</Text><Button label="Cancel request" secondary disabled={busy} onPress={()=>void action({type:'decline',chatId:open.id},()=>setPeer(null))}/></View>}
{open.messages.map(message=><View key={message.id} style={[m.bubble,message.mine&&m.mine,{backgroundColor:message.mine?'#E4D1F8':'#FFFFFF',borderWidth:0,borderRadius:22}]}><Text selectable style={[ui.body,{color:c.plum}]}>{message.body}</Text><View style={m.between}><Age timestamp={message.createdAt} now={Date.now()}/><Text style={ui.caption}>{message.status==='sample'?'Sample':message.status==='local'?'On this device':message.status==='failed'?'Couldn’t send':message.mine?'Sent':''}</Text></View>{message.status==='failed'&&<Button label="Retry message" secondary onPress={()=>void action({type:'retry',chatId:open.id,messageId:message.id,offline})}/>}</View>)}</>}
        {!open&&canWrite&&<><Button label={starters?'Hide first-message ideas':'Need a first-message idea?'} secondary icon="sparkles-outline" onPress={()=>setStarters(!starters)}/>{starters&&<View style={{gap:8}}><Text style={ui.caption}>CHOOSE A LINE, THEN SEND YOUR REQUEST</Text>{firstMessageIdeas.map(value=><Button key={value} label={value} secondary disabled={busy} onPress={()=>{setDraft(value);setStarters(false);}}/>)}</View>}</>}
      </ScrollView>
      {!!error&&<Text style={[m.errorText,{paddingHorizontal:18}]} accessibilityRole="alert">{error}</Text>}
      {canWrite&&<>{emojis&&<View style={{paddingHorizontal:14,paddingTop:8,maxHeight:240}}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingBottom:7}}>{(Object.keys(CHAT_EMOJI_GROUPS) as Array<keyof typeof CHAT_EMOJI_GROUPS>).map(group=><Pressable key={group} accessibilityRole="button" accessibilityState={{selected:emojiGroup===group}} onPress={()=>setEmojiGroup(group)} style={[m.chip,emojiGroup===group&&m.chipSelected]}><Text style={m.chipText}>{group}</Text></Pressable>)}</ScrollView><ScrollView contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-around'}}>{CHAT_EMOJI_GROUPS[emojiGroup].map(emoji=><Pressable key={emoji} accessibilityRole="button" accessibilityLabel={'Insert '+emoji} disabled={busy} onPress={()=>setDraft(value=>(value+emoji).slice(0,open?1000:160))} style={{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:25}}>{emoji}</Text></Pressable>)}</ScrollView><Text style={ui.caption}>More emojis are available in your phone’s keyboard.</Text></View>}<View style={[m.composer,{backgroundColor:'transparent',borderTopWidth:0,paddingTop:4}]}><View style={s.inputRow}><IconButton name="happy-outline" label={emojis?'Hide emojis':'Show emojis'} onPress={()=>{if(!emojis&&Platform.OS!=='web')input.current?.blur();setEmojis(!emojis);}}/><TextInput ref={input} accessibilityLabel="Message" value={draft} onChangeText={setDraft} editable={!busy} multiline returnKeyType="send" blurOnSubmit={Platform.OS!=='web'} submitBehavior={Platform.OS==='web'?'newline':'submit'} onSubmitEditing={Platform.OS==='web'?undefined:send} onKeyPress={event=>{const key=event.nativeEvent as typeof event.nativeEvent&{shiftKey?:boolean;isComposing?:boolean;keyCode?:number};if(Platform.OS==='web'&&shouldSendChatKey(key.key,!!key.shiftKey,!!key.isComposing||key.keyCode===229)){event.preventDefault();send();}}} maxLength={open?1000:160} placeholder="Message…" placeholderTextColor={c.muted} style={s.messageInput}/><Pressable accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{disabled:busy||!draft.trim()}} disabled={busy||!draft.trim()} onPress={send} style={s.send}><Icon name="arrow-up" color={c.white}/></Pressable></View></View><Text style={[ui.caption,{paddingHorizontal:20,paddingBottom:10}]}>{!open?'First message · '+draft.length+'/160 · ':''}{context==='threads'?'Threads identity: ':'Sending as '}{space.profile.alias}{Platform.OS==='web'?' · Enter sends, Shift+Enter for a new line':''}</Text></>}
    </KeyboardAvoidingView></SafeAreaView></Modal>}
  </>;
}
const s=StyleSheet.create({
  conversation:{paddingVertical:16,flexDirection:'row',alignItems:'center',gap:13,borderBottomWidth:1,borderBottomColor:'#ECE5F2'},
  avatarRing:{borderRadius:32,padding:3,backgroundColor:'#EEE1F8'},
  requestLink:{minHeight:44,flexDirection:'row',gap:4,alignItems:'center'},
  inputRow:{flex:1,flexDirection:'row',alignItems:'flex-end',padding:5,borderRadius:28,borderWidth:1,borderColor:'#DFD1EB',backgroundColor:'#FFFFFF',gap:3},
  messageInput:{flex:1,minHeight:40,maxHeight:110,paddingVertical:10,fontFamily:'Manrope_400Regular',fontSize:14,color:c.plum},
  send:{width:38,height:38,margin:3,borderRadius:19,alignItems:'center',justifyContent:'center',backgroundColor:c.purple},
});
