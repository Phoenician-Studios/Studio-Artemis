// Shared by the inline script, the client store and the toggle, so nothing
// here touches `document`.

export const themes = ["light", "dark"] as const;

export type Theme = (typeof themes)[number];

// The brand is dark-first, so a first visit is dark whatever the system
// setting says. Following `prefers-color-scheme` would show most visitors a
// version of the site that isn't the one the brand was designed in.
export const defaultTheme: Theme = "dark";

// Cookie and localStorage key. Not personal: it only says "light" or "dark".
export const themeStorageKey = "studio-artemis-theme";

export const themeMaxAgeSeconds = 60 * 60 * 24 * 365;

export const parseTheme = (value: unknown): Theme | null =>
  value === "light" || value === "dark" ? value : null;

// Read by the inline script before paint, so it can't be httpOnly.
export const themeCookie = (theme: Theme, isSecure: boolean) =>
  `${themeStorageKey}=${theme}; Path=/; Max-Age=${themeMaxAgeSeconds}; SameSite=Lax${isSecure ? "; Secure" : ""}`;
