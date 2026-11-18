import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SpeechRecognitionLike } from "@/components/receptionist/speech-api";
import { useSpeechRecognition } from "@/components/receptionist/use-speech-recognition";

const instances: FakeRecognition[] = [];

class FakeRecognition implements SpeechRecognitionLike {
  lang = "";
  continuous = true;
  interimResults = true;
  maxAlternatives = 0;
  onresult: SpeechRecognitionLike["onresult"] = null;
  onerror: SpeechRecognitionLike["onerror"] = null;
  onend: SpeechRecognitionLike["onend"] = null;
  start = vi.fn();
  abort = vi.fn(() => {
    this.onerror?.({ error: "aborted" });
    this.onend?.();
  });

  constructor() {
    instances.push(this);
  }

  hear(transcript: string) {
    this.onresult?.({
      results: [Object.assign([{ transcript }], { isFinal: true })],
    });
    this.onend?.();
  }

  fail(error: string) {
    this.onerror?.({ error });
    this.onend?.();
  }
}

const latestRecognition = () => {
  const recognition = instances.at(-1);
  if (!recognition) throw new Error("Nothing is listening.");
  return recognition;
};

afterEach(() => {
  vi.unstubAllGlobals();
  instances.length = 0;
});

const setup = () => {
  const onResult = vi.fn();
  const onFailure = vi.fn();
  const hook = renderHook(() => useSpeechRecognition({ onResult, onFailure }));
  return { onResult, onFailure, ...hook };
};

describe("useSpeechRecognition", () => {
  it("reports no support when the browser has no recognition", () => {
    const { result } = setup();

    expect(result.current.isSupported).toBe(false);
    act(() => result.current.start());
    expect(result.current.isListening).toBe(false);
  });

  it("uses the webkit-prefixed recognition and hears one utterance", () => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    const { result, onResult } = setup();
    expect(result.current.isSupported).toBe(true);

    act(() => result.current.start());
    const recognition = latestRecognition();
    expect(result.current.isListening).toBe(true);
    expect(recognition).toMatchObject({
      lang: "en-US",
      continuous: false,
      interimResults: false,
    });
    expect(recognition.start).toHaveBeenCalled();

    act(() => recognition.hear("Do you build apps?"));

    expect(onResult).toHaveBeenCalledWith("Do you build apps?");
    expect(result.current.isListening).toBe(false);
  });

  it("listens with one recognizer at a time", () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result } = setup();

    act(() => result.current.start());
    act(() => result.current.start());

    expect(instances).toHaveLength(1);
  });

  it("reports a blocked microphone", () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result, onFailure } = setup();
    act(() => result.current.start());

    act(() => latestRecognition().fail("not-allowed"));

    expect(onFailure).toHaveBeenCalledWith("blocked");
    expect(result.current.isListening).toBe(false);
  });

  it.each([
    ["audio-capture", "no-microphone"],
    ["no-speech", "no-speech"],
    ["network", "failed"],
  ])("reports a %s error as %s", (error, failure) => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result, onFailure } = setup();
    act(() => result.current.start());

    act(() => latestRecognition().fail(error));

    expect(onFailure).toHaveBeenCalledWith(failure);
  });

  it("cancels without reporting a failure or a result", () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const { result, onResult, onFailure } = setup();
    act(() => result.current.start());

    act(() => result.current.cancel());

    expect(latestRecognition().abort).toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
    expect(onResult).not.toHaveBeenCalled();
    expect(result.current.isListening).toBe(false);
  });
});
