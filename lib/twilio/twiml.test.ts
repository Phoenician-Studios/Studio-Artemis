// @vitest-environment node
import { describe, expect, it } from "vitest";
import { escapeXml, renderTwiml } from "@/lib/twilio/twiml";

const action =
  "https://studio.example/api/receptionist/twilio/voice?step=code&x=1";

describe("escapeXml", () => {
  it("escapes every character that is special in XML", () => {
    expect(escapeXml(`Tom & Jerry's "<b>" shop`)).toBe(
      "Tom &amp; Jerry&apos;s &quot;&lt;b&gt;&quot; shop",
    );
  });
});

describe("renderTwiml", () => {
  it("wraps verbs in a Response document", () => {
    expect(renderTwiml([{ verb: "hangup" }])).toBe(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>',
    );
  });

  it("speaks escaped text in a neutral voice", () => {
    expect(renderTwiml([{ verb: "say", text: "Q&A <now>" }])).toContain(
      '<Say voice="Polly.Joanna" language="en-US">Q&amp;A &lt;now&gt;</Say>',
    );
  });

  it("gathers six digits with the prompt inside, so a caller can type over it", () => {
    expect(
      renderTwiml([
        { verb: "gatherDigits", action, numDigits: 6, prompt: "Enter it." },
      ]),
    ).toContain(
      '<Gather input="dtmf" numDigits="6" timeout="10" action="https://studio.example/api/receptionist/twilio/voice?step=code&amp;x=1" method="POST" actionOnEmptyResult="true"><Say voice="Polly.Joanna" language="en-US">Enter it.</Say></Gather>',
    );
  });

  it("gathers speech and reports silence to the action too", () => {
    expect(renderTwiml([{ verb: "gatherSpeech", action }])).toContain(
      '<Gather input="speech" speechTimeout="auto" timeout="8" language="en-US" action="https://studio.example/api/receptionist/twilio/voice?step=code&amp;x=1" method="POST" actionOnEmptyResult="true"></Gather>',
    );
  });

  it("renders verbs in order", () => {
    expect(
      renderTwiml([{ verb: "say", text: "Bye." }, { verb: "hangup" }]),
    ).toBe(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Polly.Joanna" language="en-US">Bye.</Say><Hangup/></Response>',
    );
  });
});
