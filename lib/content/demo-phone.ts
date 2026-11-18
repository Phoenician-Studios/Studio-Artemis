// What the phone demo says before and around the receptionist, and the hub
// copy for it. Read aloud, so sentences stay short.
export const phoneDemoScript = {
  welcome:
    "Hi, this is the Studio Artemis demo line. Please enter the six digit code from your demo page.",
  noCode: "I didn't get a code. Please enter your six digit code.",
  wrongCode:
    "Sorry, that code didn't work. Please enter your six digit code again.",
  tooManyAttempts:
    "Sorry, that code still didn't work. Check the code on your demo page and call back. Goodbye.",
  tooManyCalls:
    "You've tried several times in a short while. Please wait a few minutes and call back. Goodbye.",
  minutesSpent:
    "This demo has used all its minutes. Ask us if you'd like more time. Goodbye.",
  accessEnded:
    "This demo is no longer available, so I'll end the call here. Goodbye.",
  notHeard: "Sorry, I didn't catch that. Could you say it again?",
  tooSlow: "Sorry, I'm taking too long to answer that. Could you ask me again?",
  stillSilent:
    "I haven't heard anything for a while, so I'll end the call here. Thanks for calling Studio Artemis. Goodbye.",
  timeLimit:
    "We've reached the time limit for a demo call. Thanks for calling Studio Artemis. Goodbye.",
  unavailable:
    "Sorry, the phone demo isn't available right now. Please try again later. Goodbye.",
  failed:
    "Sorry, something went wrong on our side. Please call back in a moment. Goodbye.",
} as const;

export const phoneDemo = {
  intro:
    "Call the receptionist from any phone, the way your customers would. When it asks, key in your code.",
  numberLabel: "Call",
  codeLabel: "Your code",
  minutesLabel: "Minutes left",
  privacyNote:
    "Each call lasts up to 5 minutes and uses your demo minutes. Calls are transcribed and saved so our team can follow up; we don't keep your phone number.",
  comingSoon:
    "The phone demo is almost ready. We'll email you as soon as the number is live.",
  noMinutes:
    "You've used all the minutes on this demo. Ask us if you'd like more time.",
} as const;
