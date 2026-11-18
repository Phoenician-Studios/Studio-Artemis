import { useRef, useState } from "react";
import {
  useReceptionistCall,
  type CallPhase,
} from "@/components/receptionist/use-receptionist-call";
import {
  useSpeechRecognition,
  type SpeechRecognitionFailure,
} from "@/components/receptionist/use-speech-recognition";
import { useSpeechSynthesis } from "@/components/receptionist/use-speech-synthesis";
import {
  callNotices,
  type VoiceCallStatus,
} from "@/lib/content/receptionist-demo";

type CallActivity = {
  phase: CallPhase;
  isListening: boolean;
  isReplying: boolean;
  isSpeaking: boolean;
};

type InputMode = "voice" | "typing";

type FailureResponse = {
  inputMode: InputMode;
  notice: string;
};

// Only a retry can fix a missed utterance; a blocked or missing microphone
// will fail every time, so those move the caller to typing.
const respondToFailure = (
  failure: SpeechRecognitionFailure,
): FailureResponse => {
  switch (failure) {
    case "blocked":
      return { inputMode: "typing", notice: callNotices.microphoneBlocked };
    case "no-microphone":
      return { inputMode: "typing", notice: callNotices.microphoneMissing };
    case "no-speech":
    case "failed":
      return { inputMode: "voice", notice: callNotices.notHeard };
    default: {
      const unhandled: never = failure;
      throw new Error(`Unhandled recognition failure: ${String(unhandled)}`);
    }
  }
};

// During a call, whose turn it is decides what the panel says.
const voiceCallStatus = ({
  phase,
  isListening,
  isReplying,
  isSpeaking,
}: CallActivity): VoiceCallStatus => {
  if (phase !== "active") return phase;
  if (isListening) return "listening";
  if (isReplying) return "thinking";
  if (isSpeaking) return "speaking";
  return "waiting";
};

/**
 * A browser voice call: the receptionist's replies are spoken, and the caller
 * is listened to whenever it's their turn. Typing takes over when there is no
 * usable microphone or speech recognition, or when the caller chooses it.
 */
export const useVoiceCall = () => {
  const [inputMode, setInputMode] = useState<InputMode>("voice");
  // Set when it's the caller's turn but the receptionist is still talking.
  const listenAfterSpeechRef = useRef(false);

  const synthesis = useSpeechSynthesis({
    onQueueEmpty: () => {
      if (!listenAfterSpeechRef.current) return;
      listenAfterSpeechRef.current = false;
      recognition.start();
    },
  });

  const recognition = useSpeechRecognition({
    onResult: (transcript) => {
      void call.send(transcript);
    },
    onFailure: (failure) => {
      const response = respondToFailure(failure);
      setInputMode(response.inputMode);
      call.setNotice(response.notice);
    },
  });

  const canTalk = recognition.isSupported && inputMode === "voice";

  const call = useReceptionistCall({
    onSentence: synthesis.speak,
    onReplyComplete: ({ callEnded }) => {
      if (callEnded || !canTalk) return;
      if (synthesis.hasQueuedSpeech()) listenAfterSpeechRef.current = true;
      else recognition.start();
    },
  });

  const hangUp = () => {
    listenAfterSpeechRef.current = false;
    recognition.cancel();
    synthesis.cancel();
    void call.hangUp();
  };

  const typeInstead = () => {
    listenAfterSpeechRef.current = false;
    recognition.cancel();
    setInputMode("typing");
  };

  const status = voiceCallStatus({
    phase: call.phase,
    isListening: recognition.isListening,
    isReplying: call.isReplying,
    isSpeaking: synthesis.isSpeaking,
  });

  return {
    status,
    transcript: call.transcript,
    endedCall: call.endedCall,
    notice: call.notice,
    canTalk,
    canSend: call.phase === "active" && !call.isReplying,
    start: call.start,
    send: call.send,
    talk: recognition.start,
    typeInstead,
    hangUp,
    reset: call.reset,
  };
};
