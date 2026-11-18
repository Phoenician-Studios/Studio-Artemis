import type { Page } from "@playwright/test";

const hearEvent = "e2e:hear";

type SpeechStubOptions = {
  // Without it the browser has no speech recognition, so the demo falls back
  // to typing.
  recognition: boolean;
};

type RecognitionEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
};

// Replaces the Web Speech API before the page loads: speech finishes almost
// at once, and the recognizer "hears" only what the test passes to `say`.
export const stubSpeech = (page: Page, options: SpeechStubOptions) =>
  page.addInitScript(
    ({ recognition, eventName }) => {
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          speak: (utterance: SpeechSynthesisUtterance) => {
            setTimeout(() => utterance.dispatchEvent(new Event("end")), 20);
          },
          cancel: () => undefined,
        },
      });
      Reflect.deleteProperty(window, "webkitSpeechRecognition");
      Reflect.deleteProperty(window, "SpeechRecognition");
      if (!recognition) return;

      const heard: string[] = [];
      window.addEventListener(eventName, (event) => {
        if (event instanceof CustomEvent && typeof event.detail === "string") {
          heard.push(event.detail);
        }
      });

      class FakeRecognition {
        lang = "";
        continuous = false;
        interimResults = false;
        maxAlternatives = 1;
        onresult: ((event: RecognitionEvent) => void) | null = null;
        onerror: ((event: { error: string }) => void) | null = null;
        onend: (() => void) | null = null;
        private aborted = false;

        start() {
          const listen = () => {
            if (this.aborted) return;
            const transcript = heard.shift();
            if (!transcript) {
              setTimeout(listen, 50);
              return;
            }
            this.onresult?.({
              results: [Object.assign([{ transcript }], { isFinal: true })],
            });
            this.onend?.();
          };
          setTimeout(listen, 50);
        }

        abort() {
          this.aborted = true;
          this.onerror?.({ error: "aborted" });
          this.onend?.();
        }
      }

      Reflect.set(window, "SpeechRecognition", FakeRecognition);
    },
    { recognition: options.recognition, eventName: hearEvent },
  );

/** What the caller says next, picked up the next time the demo listens. */
export const say = (page: Page, utterance: string) =>
  page.evaluate(
    ({ text, eventName }) =>
      window.dispatchEvent(new CustomEvent(eventName, { detail: text })),
    { text: utterance, eventName: hearEvent },
  );
