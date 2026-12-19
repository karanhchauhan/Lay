// Enter sends on a hardware keyboard; Shift+Enter adds a line. Never submit IME composition.
export function shouldSendChatKey(key: string, shift = false, composing = false) {
  return key === 'Enter' && !shift && !composing;
}
export const CHAT_EMOJI_GROUPS = {
  Faces: ['😊','😂','🥹','😍','😎','😅','😮','😢','😡','🤔','😴','🤩'],
  Gestures: ['👋','👍','👎','👏','🙌','🤝','🙏','💪','🤞','👌','✌️','🫶'],
  Vibes: ['💜','❤️','✨','🔥','🌙','⭐','🌈','☀️','🌻','🍀','💫','🎉'],
  Interests: ['🎧','🎵','🎬','🍿','📚','🎮','🎨','📷','☕','🍕','⚽','🏃'],
} as const;
export const CHAT_EMOJIS = Object.values(CHAT_EMOJI_GROUPS).flat();
