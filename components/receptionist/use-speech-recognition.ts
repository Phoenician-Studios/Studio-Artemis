import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  finalTranscriptOf,
  findSpeechRecognition,
  subscribeToNothing,
  type SpeechRecognitionLike,
} from "@/components/receptionist/speech-api";
import { useLatestRef } from "@/components/receptionist/use-latest-ref";

export type SpeechRecognitionFailure =
  "blocked" | "no-microphone" | "no-speech" | "failed";

type SpeechRecognitionOptions = {
  onResult: (transcript: string) => void;
  onFailure?: (failure: SpeechRecognitionFailure) => void;
};

const toFailure = (error: string): SpeechRecognitionFailure => {
  if (error === "not-allowed" || error === "service-not-allowed") {
    return "blocked";
  }
  if (error === "audio-capture") return "no-microphone";
  return error === "no-speech" ? "no-speech" : "failed";
};

const isRecognitionSupported = () => findSpeechRecognition() !== undefined;

/** Listens for one utterance at a time and reports what was said. */
export const useSpeechRecognition = (options: SpeechRecognitionOptions) => {
  const isSupported = useSyncExternalStore(
    subscribeToNothing,
    isRecognitionSupported,
    () => false,
  );
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const optionsRef = useLatestRef(options);

  const start = useCallback(() => {
    const Recognition = findSpeechRecognition();
    if (!Recognition || recognitionRef.current) return;

    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = ({ results }) => {
      const transcript = finalTranscriptOf(results);
      if (transcript) optionsRef.current.onResult(transcript);
    };
    recognition.onerror = ({ error }) => {
      // An abort is ours (hanging up), not a failure to report.
      if (error !== "aborted") optionsRef.current.onFailure?.(toFailure(error));
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }, [optionsRef]);

  // Drops anything half-heard, for hanging up mid-sentence.
  const cancel = useCallback(() => {
    recognitionRef.current?.abort();
  }, []);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  return { isSupported, isListening, start, cancel };
};
