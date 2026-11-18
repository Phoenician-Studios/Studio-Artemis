import { randomBytes, randomInt } from "node:crypto";
import { expect, test } from "@playwright/test";
import { expectNoBlockingA11yViolations } from "./support/accessibility";
import {
  findDemoGrantMinutesUsed,
  findReceptionistCallsForGrant,
  seedDemoLinkGrant,
} from "./support/emulators";
import { postTwilioWebhook } from "./support/twilio";

// The dev server runs with a stand-in Twilio token and number, and the
// stand-in model from playwright.config.ts answers "What do you build?" with a
// stock reply. Twilio itself is played by signed webhook posts.
const voicePath = "/api/receptionist/twilio/voice";
const statusPath = "/api/receptionist/twilio/status";

const newDemoToken = () => randomBytes(32).toString("base64url");
const newPhoneCode = () => randomInt(0, 1_000_000).toString().padStart(6, "0");
const newCallSid = () => `CA${randomBytes(16).toString("hex")}`;
// Code attempts are rate limited per caller, so each test calls from its own.
const newCaller = () => `+1555${randomInt(1_000_000, 9_999_999)}`;

test("a link holder sees the number to call and their code", async ({
  page,
}, testInfo) => {
  const token = newDemoToken();
  const phoneCode = newPhoneCode();
  await seedDemoLinkGrant(token, { channels: ["phone", "chat"], phoneCode });

  await page.goto(`/demo/${token}`);

  const phone = page.getByRole("region", { name: "Phone demo" });
  await expect(phone.getByText("Unlocked")).toBeVisible();
  await expect(
    phone.getByRole("link", { name: "Call +1 (555) 010-2030" }),
  ).toHaveAttribute("href", "tel:+15550102030");
  await expect(phone.getByText(phoneCode, { exact: true })).toBeVisible();
  await expect(phone.getByText("30 of 30")).toBeVisible();
  await expectNoBlockingA11yViolations(page, testInfo);
});

test("a caller keys in their code, talks to the receptionist and is charged", async ({
  request,
}) => {
  const token = newDemoToken();
  const phoneCode = newPhoneCode();
  const grantId = await seedDemoLinkGrant(token, {
    channels: ["phone"],
    phoneCode,
  });
  const call = { CallSid: newCallSid(), From: newCaller() };

  const answered = await postTwilioWebhook(request, voicePath, call);
  expect(answered.status()).toBe(200);
  expect(await answered.text()).toContain('<Gather input="dtmf"');

  const wrong = await postTwilioWebhook(request, `${voicePath}?step=code`, {
    ...call,
    Digits: phoneCode === "000000" ? "000001" : "000000",
  });
  expect(await wrong.text()).toContain("that code didn&apos;t work");

  const connected = await postTwilioWebhook(request, `${voicePath}?step=code`, {
    ...call,
    Digits: phoneCode,
  });
  const greeting = await connected.text();
  expect(greeting).toContain("thanks for calling Studio Artemis");
  expect(greeting).toContain('<Gather input="speech"');

  const replied = await postTwilioWebhook(request, `${voicePath}?step=speech`, {
    ...call,
    SpeechResult: "What do you build?",
  });
  expect(await replied.text()).toContain(
    "We build websites, web apps and AI assistants.",
  );

  const completed = await postTwilioWebhook(request, statusPath, {
    CallSid: call.CallSid,
    CallStatus: "completed",
  });
  expect(completed.status()).toBe(204);

  const [phoneCall] = await findReceptionistCallsForGrant(grantId);
  expect(phoneCall).toMatchObject({
    channel: "phone",
    status: "ended",
    summary:
      "The caller asked about Studio Artemis and talked to the receptionist.",
  });
  expect(await findDemoGrantMinutesUsed(grantId)).toBeGreaterThan(0);
});

test("the voice webhook refuses a request Twilio didn't sign", async ({
  request,
}) => {
  const response = await request.post(voicePath, {
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": "forged",
    },
    data: new URLSearchParams({ CallSid: newCallSid() }).toString(),
  });

  expect(response.status()).toBe(403);
});
