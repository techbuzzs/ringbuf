export const themes = {
  "paper-light": "Paper Light",
  "terminal-dark": "Terminal Dark",
  "tactile-pop": "Tactile Pop",
  "editorial-warm": "Editorial Warm",
  "midnight-indigo": "Midnight Indigo",
} as const;

export type Theme = keyof typeof themes;

export const APP_CONFIG = {
  APP_ID: "33",
  APP_SLUG: "ringbuf",
  APP_NAME: "Lock-Free Ring Buffer Simulator",
  APP_SHORT_NAME: "RingBuf",
  APP_TAGLINE: "Step an SPSC ring queue and see how cache-line layout affects modeled coherence costs.",
  CATEGORY: "dev",
  DEFAULT_THEME: "terminal-dark" as Theme,
};
