import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Button, Icon, IconButton, Pill, ui } from './components';
import { Age, Chip, ContentState, Empty, Field, Sheet, c, m, type ViewState } from './mobile';
import { visibleChats } from './social';
import type { SocialProps } from './ThreadsScreen';

export function ChatsScreen({ state, perform, now, reduced, onReport, viewState, onRestore }: SocialProps & { viewState: ViewState; onRestore: () => void }) {
  const [filter, setFilter] = useState<'accepted' | 'request'>('accepted');
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [options, setOptions] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const chats = visibleChats(state);
  const selected = chats.find(item => item.id === openId);
  const close = () => { setOpenId(null); setMessage(''); setError(''); setOptions(false); setDeleting(false); };
  const send = () => {
    if (!selected) return;
    const error = perform({ type: 'message', chatId: selected.id, body: message, offline: viewState === 'offline' });
    setError(error ?? ''); if (!error) setMessage('');
  };
  return <>
    <View><Text style={m.eyebrow}>A LITTLE CLOSER</Text><Text accessibilityRole="header" style={m.headline}>From a thread to a hello.</Text></View>
    <Text style={ui.body}>Conversations at your pace. New people start with a request, never a demand.</Text>
    <View style={m.chips}><Chip label="Conversations" selected={filter === 'accepted'} onPress={() => setFilter('accepted')} /><Chip label={'Requests · ' + chats.filter(item => item.status === 'request').length} selected={filter === 'request'} onPress={() => setFilter('request')} /></View>
    <View style={m.softNotice}><Icon name="lock-closed-outline" color={c.purple} size={18} /><Text style={[ui.small, { flex: 1 }]}>Only your {state.active} persona’s chats appear here. These are fictional conversations; local messages aren’t delivered.</Text></View>
    <ContentState state={viewState} onRestore={onRestore}>
      {chats.filter(item => item.status === filter).length === 0 ? <Empty icon="paper-plane-outline" title={filter === 'request' ? 'No introductions waiting.' : 'Good conversations take their time.'} detail={filter === 'request' ? 'You decide who gets to start a conversation.' : 'Accepted requests appear here. Try the Requests tab.'} /> : chats.filter(item => item.status === filter).map(chat => <Pressable key={chat.id} accessibilityRole="button" accessibilityLabel={'Open chat with ' + chat.alias} onPress={() => { close(); setOpenId(chat.id); perform({ type: 'read', chatId: chat.id }); }} style={m.conversation}><Avatar kind={chat.avatar} size={54} /><View style={{ flex: 1, gap: 5 }}><View style={m.between}><Text style={ui.h3}>{chat.alias}</Text><Age timestamp={chat.messages.at(-1)?.createdAt ?? now} now={now} /></View><Text numberOfLines={2} style={ui.small}>{chat.messages.at(-1)?.body}</Text><Text style={ui.caption}>{chat.status === 'request' ? 'Sample request' : 'Local preview'}</Text></View>{chat.unread && <View accessibilityLabel="Unread conversation" style={m.unread} />}<Icon name="chevron-forward" size={17} /></Pressable>)}
    </ContentState>
    <Text style={m.info}>No typing indicators, delivery receipts or online-status claims. There is no connected messaging service yet.</Text>
    {selected && <Sheet title={deleting ? 'Delete this local chat?' : selected.alias} onClose={close} reduced={reduced}>
      {deleting ? <><Text style={ui.body}>This removes the conversation from this session. It does not send a deletion request to anyone else.</Text><Button label="Delete local chat" onPress={() => { perform({ type: 'delete-chat', chatId: selected.id }); close(); }} /><Button label="Keep chat" secondary onPress={() => setDeleting(false)} /></> : <>
        <View style={m.between}><View style={m.row}><Avatar kind={selected.avatar} size={36} /><View><Text style={ui.small}>{selected.intro}</Text><Text style={ui.caption}>You are {state.spaces[state.active].profile.alias}</Text></View></View><IconButton name="ellipsis-horizontal" label="Chat safety options" onPress={() => setOptions(!options)} /></View>
        {options && <View style={m.card}><Button label="Block in both personas" secondary onPress={() => { perform({ type: 'block', alias: selected.alias }); close(); }} /><Button label="Report conversation" secondary onPress={() => { const alias = selected.alias; close(); onReport(alias); }} /><Button label="Delete local chat" secondary onPress={() => setDeleting(true)} /></View>}
        <Pill>FICTIONAL CONVERSATION · NO DELIVERY</Pill>
        {selected.messages.map(item => <View key={item.id} style={[m.bubble, item.mine && m.mine]}><Text style={[ui.body, { color: c.plum }]}>{item.body}</Text><View style={m.between}><Age timestamp={item.createdAt} now={now} /><Text style={ui.caption}>{item.status === 'sample' ? 'Sample message' : item.status === 'local' ? 'Local only · not delivered' : 'Failed · offline preview'}</Text></View>{item.status === 'failed' && <Button label="Retry local message" secondary onPress={() => setError(perform({ type: 'retry', chatId: selected.id, messageId: item.id, offline: viewState === 'offline' }) ?? '')} />}</View>)}
        {selected.status === 'request' ? <View style={m.card}><Text style={m.sectionTitle}>Your space. Your invitation.</Text><Text style={ui.small}>Accept to try replying locally. Declining removes this sample request. Neither action contacts the author.</Text><Button label="Accept request" onPress={() => { perform({ type: 'accept', chatId: selected.id }); setFilter('accepted'); }} /><Button label="Decline request" secondary onPress={() => { perform({ type: 'decline', chatId: selected.id }); close(); }} /></View> : <><Field label="Message" value={message} onChange={setMessage} placeholder="Say a little hello…" maxLength={1000} multiline /><Button label="Send locally" icon="paper-plane-outline" onPress={send} disabled={!message.trim()} /><Text style={ui.caption}>Messages stay in memory and disappear when the app restarts. Don’t enter sensitive information into this preview.</Text></>}
        {!!error && <Text accessibilityRole="alert" style={m.errorText}>{error}</Text>}
      </>}
    </Sheet>}
  </>;
}
