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

  const hangUp = () => {
    listenAfterSpeechRef.current = false;
    recognition.cancel();
    synthesis.cancel();
    void call.hangUp();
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
    hangUp,
    reset: call.reset,
  };
};
