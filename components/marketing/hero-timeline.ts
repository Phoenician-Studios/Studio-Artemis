// The hero intro as one timeline, in milliseconds from first paint, so the
// headline, arrow and supporting copy stay in step when one of them changes.
const WORD_START_MS = 150;
const WORD_STAGGER_MS = 60;
// Must match --animate-hero-rise and --animate-hero-arrow-* in app/globals.css.
const WORD_RISE_MS = 700;
const ARROW_FLIGHT_MS = 900;
// The ripple starts a beat before the arrow finishes fading, so they overlap.
const RIPPLE_LEAD_MS = 50;

export const heroWordDelay = (wordIndex: number) =>
  WORD_START_MS + wordIndex * WORD_STAGGER_MS;

export const heroArrowDelay = (wordCount: number) =>
  heroWordDelay(wordCount - 1) + WORD_RISE_MS / 2;

export const heroRippleDelay = (wordCount: number) =>
  heroArrowDelay(wordCount) + ARROW_FLIGHT_MS - RIPPLE_LEAD_MS;

// The supporting copy follows once the headline is mostly up, without waiting
// for the arrow, so the CTAs are usable early.
export const heroCopyDelay = {
  eyebrow: 0,
  description: 700,
  actions: 850,
} as const;

export const delayStyle = (delayMs: number) => ({
  animationDelay: `${delayMs}ms`,
});
