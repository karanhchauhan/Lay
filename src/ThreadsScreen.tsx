import React, { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Icon, IconButton, Pill, ui } from './components';
import { Age, Chip, ContentState, Empty, Field, Sheet, c, m, type ViewState } from './mobile';
import { COMMUNITIES, visiblePosts, type Action, type Post, type Reply, type SocialState } from './social';
import { LEGACY_COMMUNITIES, TOPICS, topicLabel } from './catalog';

export type SocialProps = { state: SocialState; perform: (action: Action) => string | undefined; now: number; reduced: boolean; onReport: (alias: string) => void };
export function ThreadsScreen({ state, perform, now, reduced, onReport, viewState, onRestore, onChat, busy = false }: Omit<SocialProps, 'perform'> & { perform: (action: Action) => string | undefined | Promise<string | undefined>; viewState: ViewState; onRestore: () => void; onChat?: (alias: string) => void; busy?: boolean }) {
  const space = state.spaces[state.active];
  const [query, setQuery] = useState('');
  const [community, setCommunity] = useState('');
  const [sort, setSort] = useState<'new' | 'top' | 'discussed'>('top');
  const [period, setPeriod] = useState<'any' | 'today' | 'week'>('any');
  const [filters, setFilters] = useState(false);
  const [feed, setFeed] = useState<'all' | 'joined' | 'saved'>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [compose, setCompose] = useState(false);
  const [draftCommunity, setDraftCommunity] = useState<string>(COMMUNITIES[0]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [reply, setReply] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [foreground,setForeground] = useState(true);
  const detailScroll=useRef<ScrollView>(null);
  useEffect(()=>{const listener=AppState.addEventListener('change',value=>setForeground(value==='active'));return()=>listener.remove();},[]);
  const selectedTopic = TOPICS.find(topic => topic.id === community);
  const expanded = !state.live || (state.catalogVersion ?? 0) >= 2;
  const writeTopics: readonly string[] = TOPICS.map(topic=>topic.id).filter(value => (expanded || LEGACY_COMMUNITIES.includes(value)) && (value !== 'anime & manga' || !state.live || (state.catalogVersion??0)>=3));
  const posts = visiblePosts(state, { query, community, sort, since: period === 'any' ? undefined : now - (period === 'today' ? 1 : 7) * 86_400_000, savedOnly: feed === 'saved', joinedOnly: feed === 'joined' });
  const open = visiblePosts(state).find(post => post.id === openId);
  const close = () => { if (busy) return; setOpenId(null); setReply(''); setParentId(null); setError(''); setConfirmDelete(false); };
  const startThread = () => { setDraftCommunity(writeTopics.includes(community as typeof COMMUNITIES[number]) ? community : 'everyday life'); setCompose(true); setError(''); };
  const resetFilters = () => { setCommunity(''); setQuery(''); setFeed('all'); setSort('top'); setPeriod('any'); };
  const openPost = (post: Post) => { close(); setOpenId(post.id); };
  const submit = async () => {
    const error = await perform({ type: 'post', title, body, community: draftCommunity }); setError(error ?? '');
    if (!error) { setCompose(false); setTitle(''); setBody(''); resetFilters(); }
  };
  const respond = async () => {
    if (!open) return;
    const error = await perform({ type: 'reply', postId: open.id, body: reply, parentId }); setError(error ?? '');
    if (!error) { setReply(''); setParentId(null); }
  };
  const postActions = (post: Post, inDetail=false) => <View style={m.postActions}>
    <Pressable accessibilityRole="button" accessibilityLabel={'Upvote: ' + post.title} accessibilityState={{ selected: space.votes.includes(post.id) }} onPress={() => perform({ type: 'vote', postId: post.id })} style={m.textAction}><Icon name={space.votes.includes(post.id) ? 'arrow-up-circle' : 'arrow-up-circle-outline'} color={c.purple} /><Text style={ui.h3}>{post.votes + Number(space.votes.includes(post.id))}</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={'Read replies: ' + post.title} onPress={() => inDetail ? detailScroll.current?.scrollToEnd({animated:true}) : openPost(post)} style={m.textAction}><Icon name="chatbubble-outline" size={18} /><Text style={ui.small}>{post.replies.length} {post.replies.length === 1 ? 'reply' : 'replies'}</Text></Pressable>
    <View style={{ flex: 1 }} /><Pressable accessibilityRole="button" accessibilityLabel={(space.saved.includes(post.id) ? 'Unsave: ' : 'Save: ') + post.title} accessibilityState={{ selected: space.saved.includes(post.id) }} onPress={() => perform({ type: 'save', postId: post.id })} style={m.textAction}><Icon name={space.saved.includes(post.id) ? 'bookmark' : 'bookmark-outline'} color={c.purple} /></Pressable>
  </View>;
  const comment=(item:Reply,nested=false)=><View key={item.id} style={[m.reply,{marginLeft:nested?20:0,borderLeftWidth:nested?3:2,paddingLeft:nested?14:12}]}><View style={m.row}><Avatar kind={item.avatar} size={28}/><Text style={[ui.h3,{flex:1,fontSize:13}]}>{item.alias}{item.mine?' · you':''}</Text><Age timestamp={item.createdAt} now={now}/></View><Text style={ui.body}>{item.body}</Text>{!nested&&<Pressable accessibilityRole="button" accessibilityLabel={'Reply to ' + item.alias} onPress={() => { setParentId(item.id); setError(''); detailScroll.current?.scrollToEnd({animated:true}); }} style={m.textAction}><Icon name="return-down-forward-outline" size={15} color={c.purple}/><Text style={[ui.small,{color:c.purple}]}>Reply</Text></Pressable>}</View>;
  return <>
    <View style={m.between}><View style={{ flex: 1 }}><Text style={m.eyebrow}>MORE THAN ONE THING IN COMMON</Text><Text accessibilityRole="header" style={m.headline}>Find your kind of conversation.</Text></View><IconButton name="create-outline" label="Write a thread" onPress={startThread} /></View>
    <Text style={ui.body}>Films, music, politics, the internet, your Tuesday. There’s more than one way to find your people.</Text>
    <View style={m.search}><Icon name="search-outline" /><TextInput accessibilityLabel="Search threads" placeholder="Find a thought or community" placeholderTextColor={c.muted} value={query} onChangeText={setQuery} style={m.searchInput} />{!!query && <IconButton name="close" label="Clear search" onPress={() => setQuery('')} />}</View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip label="Everything" selected={!community} onPress={() => setCommunity('')} />{TOPICS.map(topic => <Pressable key={topic.id} accessibilityRole="button" accessibilityLabel={'Topic: ' + topic.label} accessibilityState={{ selected: community === topic.id }} onPress={() => setCommunity(topic.id)} style={[m.chip, { flexDirection: 'row', gap: 7 }, community === topic.id && m.chipSelected]}><Icon name={topic.icon} size={18} color={community === topic.id ? c.purple : c.muted} /><Text style={m.chipText}>{topic.label}</Text></Pressable>)}</ScrollView>
    {selectedTopic && <View style={[m.card, m.purpleCard]}><View style={m.row}><Icon name={selectedTopic.icon} color={c.purple} /><Text style={m.sectionTitle}>{selectedTopic.label}</Text></View><Text style={ui.body}>{selectedTopic.detail}</Text><Button label={space.joined.includes(community) ? 'Following · Unfollow' : 'Follow this topic'} disabled={busy || !writeTopics.includes(community as typeof COMMUNITIES[number])} secondary onPress={() => void perform({ type: 'join', community })} />{!writeTopics.includes(community as typeof COMMUNITIES[number]) && <Text style={ui.small}>Posting and following this topic unlock after the beta database update.</Text>}</View>}
    <View style={m.between}><View style={m.chips}>{(['all', 'joined', 'saved'] as const).map(value => <Chip key={value} label={value === 'all' ? 'All' : value === 'joined' ? 'Following' : 'Saved'} selected={feed === value} onPress={() => setFeed(value)} />)}</View><IconButton name="options-outline" label="Filter and sort threads" onPress={() => setFilters(true)} /></View>
    <View style={m.between}><Text style={ui.caption}>{posts.length} {posts.length === 1 ? 'THREAD' : 'THREADS'} · {sort === 'new' ? 'LATEST' : sort === 'top' ? 'TOP VOTED' : 'MOST DISCUSSED'}{period === 'any' ? '' : period === 'today' ? ' · PAST 24H' : ' · PAST WEEK'}</Text>{(query || community || period !== 'any' || feed !== 'all') && <Button label="Clear filters" secondary onPress={resetFilters} />}</View>
    <ContentState state={viewState} onRestore={onRestore}>
      {posts.length === 0 ? <Empty icon={selectedTopic?.icon ?? 'chatbubbles-outline'} title={feed === 'saved' ? 'Keep a thought for later.' : 'Be the start of something.'} detail={feed === 'saved' ? (state.live ? 'Bookmarks are saved to this persona. Filters apply to the loaded feed.' : 'Bookmarks stay in this demo session.') : selectedTopic?.prompt ?? 'Try another filter, or give people something to talk about.'} action="Write a thread" onPress={startThread} /> : posts.map(post => <View key={post.id} style={m.card}>
        <View style={m.row}><Avatar kind={post.avatar} size={36} /><View style={{ flex: 1 }}><Text style={ui.h3}>{post.alias}</Text><Text style={ui.caption}>/{post.community} · {state.live ? post.mine ? 'your thread' : 'community thread' : post.mine ? 'local post' : 'sample'}</Text></View><Age timestamp={post.createdAt} now={now} /><IconButton name="ellipsis-horizontal" label={'Options for ' + post.alias} onPress={() => openPost(post)} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel={'Open thread: ' + post.title} onPress={() => openPost(post)} style={{ gap: 8 }}><Text style={m.postTitle}>{post.title}</Text><Text numberOfLines={4} style={ui.body}>{post.body}</Text></Pressable>{postActions(post)}
      </View>)}
    </ContentState>
    <Button label="Start a conversation" icon="create-outline" onPress={startThread} />
    {filters && <Sheet title="Your kind of conversation" reduced={reduced} onClose={() => setFilters(false)}><Text style={ui.h3}>Sort threads</Text><View style={m.chips}>{(['new', 'top', 'discussed'] as const).map(value => <Chip key={value} label={value === 'new' ? 'Latest' : value === 'top' ? 'Top voted' : 'Most discussed'} selected={sort === value} onPress={() => setSort(value)} />)}</View><Text style={ui.h3}>When</Text><View style={m.chips}>{(['any', 'today', 'week'] as const).map(value => <Chip key={value} label={value === 'any' ? 'Any time' : value === 'today' ? 'Past 24 hours' : 'Past week'} selected={period === value} onPress={() => setPeriod(value)} />)}</View><Text style={ui.h3}>Topics</Text><View style={m.chips}><Chip label="Everything" selected={!community} onPress={() => setCommunity('')} />{TOPICS.map(topic => <Chip key={topic.id} label={topic.label} selected={community === topic.id} onPress={() => setCommunity(topic.id)} />)}</View><Text style={ui.small}>Filters use the loaded feed. No inferred politics, personal profiling or hidden recommendations.</Text><Button label="Show threads" onPress={() => setFilters(false)} /></Sheet>}
    {compose && <Sheet title="A thought worth sharing" onClose={() => { setCompose(false); setError(''); }} reduced={reduced}>
      <View style={m.row}><Avatar kind={space.profile.avatar} size={34} /><Text style={ui.h3}>Posting as {space.profile.alias}</Text><Pill>{state.active === 'anonymous' ? 'ANONYMOUS' : 'PUBLIC'}</Pill></View>
      <Text style={ui.small}>{state.live ? 'This will publish to other signed-in Lay users under this alias. Keep personal information and exact locations out of your post.' : 'Local preview only—nothing is published. Your draft stays here until you leave this tab or switch personas.'}</Text>
      <View style={m.chips}>{writeTopics.map(value => <Chip key={value} label={topicLabel(value)} selected={draftCommunity === value} onPress={() => setDraftCommunity(value)} />)}</View>
      <Text style={ui.small}>{TOPICS.find(topic => topic.id === draftCommunity)?.prompt}</Text>
      <Field label="Thread title" value={title} onChange={setTitle} placeholder="What’s on your mind?" maxLength={140} />
      <Field label="Your thought" value={body} onChange={setBody} placeholder="A little context goes a long way…" maxLength={2000} multiline />
      {!!error && <Text accessibilityRole="alert" style={m.errorText}>{error}</Text>}
      <Button label={busy ? 'Publishing…' : state.live ? 'Publish thread' : 'Add local thread'} icon="arrow-forward-outline" onPress={() => void submit()} disabled={busy || title.trim().length < 3 || !body.trim()} />
    </Sheet>}
    {open && <Modal visible={foreground} animationType={reduced?'none':'slide'} onRequestClose={close}><SafeAreaView style={m.root} edges={['top','bottom']}><View style={m.frame} accessibilityViewIsModal role="dialog" aria-label="Thread conversation" aria-modal><View style={m.header}><IconButton name="arrow-back" label="Back to Threads" onPress={close}/><View style={{flex:1}}><Text style={m.eyebrow}>{topicLabel(open.community).toUpperCase()}</Text><Text accessibilityRole="header" style={m.sectionTitle}>{confirmDelete?'Remove thread?':'Conversation'}</Text></View><Icon name="chatbubbles-outline" color={c.purple}/></View><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView ref={detailScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[m.content,{paddingTop:14,paddingBottom:40}]} showsVerticalScrollIndicator={false}>
      {confirmDelete ? <><Text style={ui.body}>{state.live ? 'This hides your thread and its replies from feeds. The content is retained in the database until account deletion; there is no in-app restore.' : 'This removes your post and its replies from this device session. This cannot be undone.'}</Text><Button label="Remove my thread" onPress={async () => { const error = await perform({ type: 'delete-post', postId: open.id }); if (!error) close(); else setError(error); }} /><Button label="Keep thread" secondary onPress={() => setConfirmDelete(false)} /></> : <>
        <View style={m.row}><Avatar kind={open.avatar} size={42} /><View style={{flex:1}}><Text style={ui.h3}>{open.alias}</Text><Text style={ui.caption}>{topicLabel(open.community)} · {state.live ? open.mine ? 'your thread' : 'community thread' : open.mine ? 'local post' : 'sample thread'}</Text></View><Age timestamp={open.createdAt} now={now}/></View>
        <View style={{gap:10}}><Text style={[m.postTitle,{fontSize:24,lineHeight:31}]}>{open.title}</Text><Text selectable style={ui.body}>{open.body}</Text></View>{postActions(open,true)}
        {!open.mine && onChat && <Button label={'Message ' + open.alias} secondary icon="chatbubble-outline" disabled={busy} onPress={() => { const alias = open.alias; close(); onChat(alias); }} />}
        <Text style={m.sectionTitle}>Conversation · {open.replies.length}</Text>
        {open.replies.length === 0 && <Text style={ui.small}>There’s room for your perspective.</Text>}
        {open.replies.filter(item => item.parentId === null).map(item => <View key={item.id} style={{gap:10}}>{comment(item)}{open.replies.filter(child => child.parentId === item.id).map(child => comment(child,true))}</View>)}
        {parentId && <View style={m.between}><Text style={ui.small}>Replying to {open.replies.find(item => item.id === parentId)?.alias}</Text><IconButton name="close" label="Cancel nested reply" onPress={() => setParentId(null)} /></View>}
        <Field label="Your reply" value={reply} onChange={setReply} placeholder="Make room for a different point of view." maxLength={1000} multiline />
        <Text style={ui.caption}>Replying as {space.profile.alias}{state.live ? '' : ' · local only'}</Text>
        <Button label={state.live ? 'Post reply' : 'Add local reply'} onPress={() => void respond()} disabled={busy || !reply.trim()} />
        {open.mine ? <Button label="Delete my thread" secondary onPress={() => setConfirmDelete(true)} /> : <View style={{ gap: 9 }}><Button label="Mute author in this persona" secondary onPress={async () => { const e = await perform({ type: 'mute', alias: open.alias }); if (!e) close(); else setError(e); }} /><Button label="Block author in both personas" secondary onPress={async () => { const e = await perform({ type: 'block', alias: open.alias }); if (!e) close(); else setError(e); }} /><Button label="Report this author" secondary onPress={() => { const alias = open.alias; close(); onReport(alias); }} /></View>}
      </>}{!!error && <Text accessibilityRole="alert" style={m.errorText}>{error}</Text>}
    </ScrollView></KeyboardAvoidingView></View></SafeAreaView></Modal>}
  </>;
}
