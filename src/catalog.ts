export const AVATARS = ['moon', 'leaf', 'star', 'cat', 'bunny', 'bear', 'frog', 'ghost', 'cloud', 'fox', 'panda', 'sun'] as const;
export type AvatarKind = typeof AVATARS[number];
export const TOPICS = [
  { id: 'everyday life', label: 'Daily life', icon: 'cafe-outline', detail: 'Small wins, big feelings, work and relationships.', prompt: 'What’s something you wish more people talked about?' },
  { id: 'on repeat', label: 'Music', icon: 'musical-notes-outline', detail: 'New finds, favourite artists and songs that stay with you.', prompt: 'Which song deserves another listen?' },
  { id: 'screen time', label: 'Films & TV', icon: 'film-outline', detail: 'Reviews, recommendations and spoiler-marked debates.', prompt: 'What did you watch that you can’t stop thinking about?' },
  { id: 'politics', label: 'Politics', icon: 'chatbox-ellipses-outline', detail: 'Policy, current affairs and different perspectives. Challenge ideas, not people.', prompt: 'What issue would you like to understand better?' },
  { id: 'internet culture', label: 'Internet culture', icon: 'at-outline', detail: 'Social media, creators, influencers and the timeline.', prompt: 'What’s everyone talking about on your feed?' },
  { id: 'gaming', label: 'Gaming', icon: 'game-controller-outline', detail: 'Games, esports, co-op friends and side quests.', prompt: 'What are you playing lately?' },
  { id: 'after hours', label: 'After hours', icon: 'moon-outline', detail: 'Late-night thoughts and wonderfully random questions.', prompt: 'What’s on your mind tonight?' },
  { id: 'creative corner', label: 'Creative corner', icon: 'color-palette-outline', detail: 'Art, books, making things and being a beginner.', prompt: 'What have you been making or reading?' },
  { id: 'anime & manga', label: 'Anime & manga', icon: 'planet-outline', detail: 'Favourite worlds, seasonal anime, manga and spoiler-marked theories.', prompt: 'Which story or character has stayed with you?' },
] as const;
// Old posts/memberships remain valid; the retired topic is not offered for new UI selection.
export const COMMUNITIES = [...TOPICS.map(topic => topic.id), 'small discoveries'] as const;
export const LEGACY_COMMUNITIES = ['after hours', 'everyday life', 'small discoveries', 'creative corner', 'on repeat'];
export const topicLabel = (id: string) => TOPICS.find(topic => topic.id === id)?.label ?? (id === 'small discoveries' ? 'Small discoveries' : id);
export const ICEBREAKERS = ['👋 Hey! Your thread caught my eye.', '🎧 What’s one song you’d recommend today?', '🍿 What’s a film you could watch again?', '✨ Sending a little hello. How’s your day going?'] as const;
