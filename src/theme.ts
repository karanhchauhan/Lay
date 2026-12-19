export const theme = {
  colors: {
    canvas: '#FAF8FD', white: '#FFFFFF', plum: '#342344', muted: '#71647D',
    purple: '#7650A2', lilac: '#ECE3F7', lavender: '#F3EDF9', border: '#E6DDEC',
    green: '#457260', mint: '#E7F0E9', pink: '#F5DFE8', warning: '#785928',
  },
  fonts: { regular: 'Manrope_400Regular', medium: 'Manrope_500Medium', bold: 'Manrope_700Bold', extra: 'Manrope_800ExtraBold' },
  touchTarget: 44,
  motion: { pulseMs: 1800 },
} as const;

export const ROUTES = [
  { key: 'map', label: 'Home', icon: 'map-outline' },
  { key: 'threads', label: 'Threads', icon: 'chatbubbles-outline' },
  { key: 'chats', label: 'Chats', icon: 'paper-plane-outline' },
  { key: 'profile', label: 'Account', icon: 'person-outline' },
] as const;
export type Route = typeof ROUTES[number]['key'];
export const isRoute = (value: string): value is Route => ROUTES.some(route => route.key === value);
export const shouldAnimate = (systemReduced: boolean, preferenceReduced: boolean) => !systemReduced && !preferenceReduced;
