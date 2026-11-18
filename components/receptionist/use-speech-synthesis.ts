import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  hasSpeechSynthesis,
  subscribeToNothing,
} from "@/components/receptionist/speech-api";
import { useLatestRef } from "@/components/receptionist/use-latest-ref";

type SpeechSynthesisOptions = {
  // Called once everything queued has been spoken.
  onQueueEmpty?: () => void;
};

/** Speaks text in order, sentence by sentence, as it is queued. */
export const useSpeechSynthesis = (options: SpeechSynthesisOptions = {}) => {
  const isSupported = useSyncExternalStore(
    subscribeToNothing,
    hasSpeechSynthesis,
    () => false,
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  // Chrome drops end events of utterances nothing references, so queued ones
  // are held here until they finish.
  const queuedRef = useRef(new Set<SpeechSynthesisUtterance>());
  const optionsRef = useLatestRef(options);

  const speak = useCallback(
    (text: string) => {
      if (!hasSpeechSynthesis() || !text.trim()) return;

      const queued = queuedRef.current;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      const settle = () => {
        // Already cleared by cancel(), which reports nothing.
        if (!queued.delete(utterance)) return;
        if (queued.size > 0) return;
        setIsSpeaking(false);
        optionsRef.current.onQueueEmpty?.();
      };
      utterance.onend = settle;
      utterance.onerror = settle;

      queued.add(utterance);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [optionsRef],
  );

  const cancel = useCallback(() => {
    queuedRef.current.clear();
    setIsSpeaking(false);
    if (hasSpeechSynthesis()) window.speechSynthesis.cancel();
  }, []);

  const hasQueuedSpeech = useCallback(() => queuedRef.current.size > 0, []);

  useEffect(() => cancel, [cancel]);

  return { isSupported, isSpeaking, speak, cancel, hasQueuedSpeech };
};
