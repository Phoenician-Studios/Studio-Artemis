import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSpeechSynthesis } from "@/components/receptionist/use-speech-synthesis";

class FakeUtterance {
  lang = "";
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

const spoken: FakeUtterance[] = [];
const speechSynthesis = {
  speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)),
  cancel: vi.fn(),
};

const finishNext = () => {
  const utterance = spoken.shift();
  if (!utterance) throw new Error("Nothing is being spoken.");
  utterance.onend?.();
};

beforeEach(() => {
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", speechSynthesis);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  spoken.length = 0;
});

describe("useSpeechSynthesis", () => {
  it("queues sentences and reports when the queue empties", () => {
    const onQueueEmpty = vi.fn();
    const { result } = renderHook(() => useSpeechSynthesis({ onQueueEmpty }));

    act(() => {
      result.current.speak("Hi there.");
      result.current.speak("How can I help?");
    });

    expect(spoken.map(({ text, lang }) => [text, lang])).toEqual([
      ["Hi there.", "en-US"],
      ["How can I help?", "en-US"],
    ]);
    expect(result.current.isSpeaking).toBe(true);
    expect(result.current.hasQueuedSpeech()).toBe(true);

    act(() => finishNext());
    expect(onQueueEmpty).not.toHaveBeenCalled();

    act(() => finishNext());
    expect(onQueueEmpty).toHaveBeenCalledTimes(1);
    expect(result.current.isSpeaking).toBe(false);
    expect(result.current.hasQueuedSpeech()).toBe(false);
  });

  it("skips blank text", () => {
    const { result } = renderHook(() => useSpeechSynthesis());

    act(() => result.current.speak("  "));

    expect(speechSynthesis.speak).not.toHaveBeenCalled();
  });

  it("stops speaking on cancel without reporting an empty queue", () => {
    const onQueueEmpty = vi.fn();
    const { result } = renderHook(() => useSpeechSynthesis({ onQueueEmpty }));
    act(() => result.current.speak("A long answer."));

    act(() => result.current.cancel());
    act(() => finishNext());

    expect(speechSynthesis.cancel).toHaveBeenCalled();
    expect(onQueueEmpty).not.toHaveBeenCalled();
    expect(result.current.isSpeaking).toBe(false);
  });

  it("does nothing in a browser without speech synthesis", () => {
    vi.unstubAllGlobals();
    const { result } = renderHook(() => useSpeechSynthesis());

    expect(result.current.isSupported).toBe(false);
    act(() => result.current.speak("Hello."));
    expect(result.current.isSpeaking).toBe(false);
  });
});
