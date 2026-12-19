export const THREADS_TRANSITION_MS = 950;
export function threadsCloudMotion(active: boolean, reduced: boolean) {
  return { enabled: active && !reduced, duration: active && !reduced ? THREADS_TRANSITION_MS : 0 };
}
