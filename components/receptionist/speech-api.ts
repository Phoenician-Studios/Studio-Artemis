// The Web Speech API's recognition half isn't in TypeScript's DOM types yet,
// and Chrome and Safari still ship it under a webkit prefix.
type RecognitionResult = ArrayLike<{ transcript: string }> & {
  isFinal: boolean;
};

export type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

export const findSpeechRecognition = ():
  SpeechRecognitionConstructor | undefined => {
  if (typeof window === "undefined") return undefined;
  const speechWindow: SpeechWindow = window;
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
};

export const hasSpeechSynthesis = (): boolean =>
  typeof window !== "undefined" && "speechSynthesis" in window;

export const finalTranscriptOf = (
  results: ArrayLike<RecognitionResult>,
): string =>
  Array.from(results)
    .filter((result) => result.isFinal)
    .map((result) => result[0]?.transcript ?? "")
    .join(" ")
    .trim();

// Support never changes while the page is open, so there is nothing to
// subscribe to; the server snapshot says "unsupported" until hydration.
export const subscribeToNothing = () => () => undefined;
