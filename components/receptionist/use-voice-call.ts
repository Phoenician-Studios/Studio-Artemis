import { useCallback, useRef, useState } from "react";
import { useReceptionistCall } from "@/components/receptionist/use-receptionist-call";
import {
  useSpeechRecognition,
  type SpeechRecognitionFailure,
} from "@/components/receptionist/use-speech-recognition";
import { useSpeechSynthesis } from "@/components/receptionist/use-speech-synthesis";
import {
  callNotices,
  type VoiceCallStatus,
} from "@/lib/content/receptionist-demo";

/**
 * A browser voice call: the receptionist's replies are spoken, and the caller
 * is listened to whenever it's their turn. Typing works when there is no
 * microphone or speech recognition.
 */
export const useVoiceCall = () => {
  const [microphoneFailure, setMicrophoneFailure] =
    useState<SpeechRecognitionFailure | null>(null);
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
      setMicrophoneFailure(null);
      void call.send(transcript);
    },
    onFailure: (failure) => {
      setMicrophoneFailure(failure);
      call.setNotice(
        failure === "blocked"
          ? callNotices.microphoneBlocked
          : callNotices.notHeard,
      );
    },
  });

  const canTalk = recognition.isSupported && microphoneFailure !== "blocked";

  const call = useReceptionistCall({
    onSentence: synthesis.speak,
    onReplyComplete: ({ callEnded }) => {
      if (callEnded || !canTalk) return;
      if (synthesis.hasQueuedSpeech()) listenAfterSpeechRef.current = true;
      else recognition.start();
    },
  });

  const { hangUp: endCall } = call;
  const { cancel: stopListening } = recognition;
  const { cancel: stopSpeaking } = synthesis;
  const hangUp = useCallback(() => {
    listenAfterSpeechRef.current = false;
    stopListening();
    stopSpeaking();
    void endCall();
  }, [endCall, stopListening, stopSpeaking]);

  const status = ((): VoiceCallStatus => {
    if (call.phase !== "active") return call.phase;
    if (recognition.isListening) return "listening";
    if (call.isReplying) return "thinking";
    if (synthesis.isSpeaking) return "speaking";
    return "waiting";
  })();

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
    hangUp,
    reset: call.reset,
  };
};
