// The few TwiML verbs the phone demo answers with, as data, so the voice flow
// can be tested without parsing XML. https://www.twilio.com/docs/voice/twiml
export type TwimlVerb =
  | { verb: "say"; text: string }
  | { verb: "gatherDigits"; action: string; numDigits: number; prompt: string }
  | { verb: "gatherSpeech"; action: string }
  | { verb: "hangup" };

export const sayAndHangUp = (text: string): TwimlVerb[] => [
  { verb: "say", text },
  { verb: "hangup" },
];

const xmlEntities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

// Everything placed in TwiML passes through here: replies come from the model
// and could hold anything.
export const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => xmlEntities[character] ?? character);

const attributes = (values: Record<string, string | number>) =>
  Object.entries(values)
    .map(([name, value]) => ` ${name}="${escapeXml(String(value))}"`)
    .join("");

// A standard Amazon Polly voice: clearer than Twilio's basic voices and
// available on every account.
const say = (text: string) =>
  `<Say${attributes({ voice: "Polly.Joanna", language: "en-US" })}>${escapeXml(text)}</Say>`;

// Twilio calls the action even on silence, so the flow decides what happens
// next instead of falling through to the following verb.
const gatherTarget = (action: string) => ({
  action,
  method: "POST",
  actionOnEmptyResult: "true",
});

const renderVerb = (verb: TwimlVerb): string => {
  switch (verb.verb) {
    case "say":
      return say(verb.text);
    case "gatherDigits":
      return `<Gather${attributes({
        input: "dtmf",
        numDigits: verb.numDigits,
        timeout: 10,
        ...gatherTarget(verb.action),
      })}>${say(verb.prompt)}</Gather>`;
    case "gatherSpeech":
      return `<Gather${attributes({
        input: "speech",
        speechTimeout: "auto",
        timeout: 8,
        language: "en-US",
        ...gatherTarget(verb.action),
      })}></Gather>`;
    case "hangup":
      return "<Hangup/>";
  }
};

export const renderTwiml = (verbs: readonly TwimlVerb[]) =>
  `<?xml version="1.0" encoding="UTF-8"?><Response>${verbs.map(renderVerb).join("")}</Response>`;
