import {
  defaultTheme,
  themeMaxAgeSeconds,
  themeStorageKey,
} from "@/lib/theme/theme";

/**
 * Runs in <head> while the HTML parses, so the saved theme is on <html>
 * before anything paints. Reading the cookie here instead of with `cookies()`
 * keeps pages prerendered under Cache Components (see the Next.js guide
 * "Preventing flash before hydration").
 *
 * The cookie wins and localStorage is brought in line with it; without a
 * cookie a valid localStorage value is used and the cookie written back;
 * anything else (first visit, tampered values, blocked storage) is the default theme.
 */
export const themeScript = `(function(){var k=${JSON.stringify(themeStorageKey)},d=document.documentElement,t=null,s=null;function v(x){return x==="light"||x==="dark"?x:null}try{var m=document.cookie.match(/(?:^|;\\s*)${themeStorageKey}=([^;]*)/);t=v(m&&m[1])}catch(e){}try{s=v(localStorage.getItem(k))}catch(e){}if(t){if(s!==t)try{localStorage.setItem(k,t)}catch(e){}}else if(s){t=s;try{document.cookie=k+"="+s+"; Path=/; Max-Age=${themeMaxAgeSeconds}; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"")}catch(e){}}if(!t)t=${JSON.stringify(defaultTheme)};d.setAttribute("data-theme",t);d.style.colorScheme=t})();`;
