// Shared by the inline script, the client store and the toggle, so nothing
// here touches `document`.

export const themes = ["light", "dark"] as const;

export type Theme = (typeof themes)[number];

// A first visit is light whatever the system setting says: shop owners read
// the site on a phone, often outdoors, where dark text on paper is easiest to
// read. Following `prefers-color-scheme` would show some of them a version
// the marketing pages weren't designed in.
export const defaultTheme: Theme = "light";

// Cookie and localStorage key. Not personal: it only says "light" or "dark".
export const themeStorageKey = "studio-artemis-theme";

export const themeMaxAgeSeconds = 60 * 60 * 24 * 365;

export const parseTheme = (value: unknown): Theme | null =>
  value === "light" || value === "dark" ? value : null;

// Read by the inline script before paint, so it can't be httpOnly.
export const themeCookie = (theme: Theme, isSecure: boolean) =>
  `${themeStorageKey}=${theme}; Path=/; Max-Age=${themeMaxAgeSeconds}; SameSite=Lax${isSecure ? "; Secure" : ""}`;
