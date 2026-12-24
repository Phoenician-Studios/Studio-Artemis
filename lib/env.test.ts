// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { getServerEnv, parseClientEnv, parseServerEnv } from "@/lib/env";

describe("parseClientEnv", () => {
  it("defaults the site URL to localhost", () => {
    expect(parseClientEnv({}).NEXT_PUBLIC_SITE_URL).toBe(
      "http://localhost:3000",
    );
  });

  it("accepts a configured site URL", () => {
    const env = parseClientEnv({
      NEXT_PUBLIC_SITE_URL: "https://studioartemis.io",
    });

    expect(env.NEXT_PUBLIC_SITE_URL).toBe("https://studioartemis.io");
  });

  it("rejects a site URL that is not a URL", () => {
    expect(() =>
      parseClientEnv({ NEXT_PUBLIC_SITE_URL: "not a url" }),
    ).toThrow();
  });
});

describe("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", () => {
  it("is optional, and blank counts as unset", () => {
    expect(
      parseClientEnv({}).NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    ).toBeUndefined();
    expect(
      parseClientEnv({ NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: "" })
        .NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    ).toBeUndefined();
  });

  it("reads the Search Console token", () => {
    expect(
      parseClientEnv({ NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: "abc123" })
        .NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    ).toBe("abc123");
  });
});

describe("NEXT_PUBLIC_GA_MEASUREMENT_ID", () => {
  const read = (value?: string) =>
    parseClientEnv({ NEXT_PUBLIC_GA_MEASUREMENT_ID: value })
      .NEXT_PUBLIC_GA_MEASUREMENT_ID;

  it("reads a GA4 measurement ID", () => {
    expect(read(" G-ABC123DEF4 ")).toBe("G-ABC123DEF4");
  });

  it.each([undefined, "", "UA-1234-1", "G-ABC';alert(1)"])(
    "leaves analytics off for %s instead of breaking the site",
    (value) => expect(read(value)).toBeUndefined(),
  );
});

describe("NEXT_PUBLIC_BOOKING_URL", () => {
  it("is optional, and blank counts as unset", () => {
    expect(parseClientEnv({}).NEXT_PUBLIC_BOOKING_URL).toBeUndefined();
    expect(
      parseClientEnv({ NEXT_PUBLIC_BOOKING_URL: "" }).NEXT_PUBLIC_BOOKING_URL,
    ).toBeUndefined();
  });

  it("accepts a booking link", () => {
    const env = parseClientEnv({
      NEXT_PUBLIC_BOOKING_URL: "https://cal.com/studio-artemis/discovery",
    });

    expect(env.NEXT_PUBLIC_BOOKING_URL).toBe(
      "https://cal.com/studio-artemis/discovery",
    );
  });

  it("rejects a booking link that is not a URL", () => {
    expect(() =>
      parseClientEnv({ NEXT_PUBLIC_BOOKING_URL: "cal.com" }),
    ).toThrow();
  });
});

describe("SHOW_PRICING", () => {
  it.each([
    [undefined, false],
    ["", false],
    ["false", false],
    ["true", true],
  ])("reads %j as %j", (value, isShown) => {
    expect(parseServerEnv({ SHOW_PRICING: value }).SHOW_PRICING).toBe(isShown);
  });
});

describe("getServerEnv", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses the server environment", () => {
    expect(getServerEnv().NODE_ENV).toBe("test");
  });

  it("refuses to run in the browser", () => {
    vi.stubGlobal("window", {});

    expect(() => getServerEnv()).toThrow(/server/);
  });
});

describe("parseClientEnv Firebase config", () => {
  it("defaults to the emulator demo project when nothing is configured", () => {
    const env = parseClientEnv({});

    expect(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID).toBe("demo-studio-artemis");
    expect(env.NEXT_PUBLIC_FIREBASE_API_KEY).toBe("demo-api-key");
  });

  it("treats empty strings as unset", () => {
    const env = parseClientEnv({ NEXT_PUBLIC_FIREBASE_PROJECT_ID: "" });

    expect(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID).toBe("demo-studio-artemis");
  });

  it("accepts the real project config", () => {
    const env = parseClientEnv({
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "studio-artemis-app",
      NEXT_PUBLIC_FIREBASE_APP_ID: "1:123:web:abc",
    });

    expect(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID).toBe("studio-artemis-app");
    expect(env.NEXT_PUBLIC_FIREBASE_APP_ID).toBe("1:123:web:abc");
  });
});

describe("parseServerEnv", () => {
  it("defaults the Firebase project to the emulator demo project", () => {
    const env = parseServerEnv({});

    expect(env.FIREBASE_PROJECT_ID).toBe("demo-studio-artemis");
    expect(env.FIREBASE_CLIENT_EMAIL).toBeUndefined();
    expect(env.FIREBASE_PRIVATE_KEY).toBeUndefined();
  });

  it("reads service account credentials and emulator hosts", () => {
    const env = parseServerEnv({
      FIREBASE_PROJECT_ID: "studio-artemis-app",
      FIREBASE_CLIENT_EMAIL: "sa@studio-artemis-app.iam.gserviceaccount.com",
      FIREBASE_PRIVATE_KEY: "key",
      FIRESTORE_EMULATOR_HOST: "127.0.0.1:8380",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9399",
    });

    expect(env.FIREBASE_CLIENT_EMAIL).toBe(
      "sa@studio-artemis-app.iam.gserviceaccount.com",
    );
    expect(env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8380");
    expect(env.FIREBASE_AUTH_EMULATOR_HOST).toBe("127.0.0.1:9399");
  });

  it("rejects a client email that is not an email", () => {
    expect(() =>
      parseServerEnv({ FIREBASE_CLIENT_EMAIL: "not an email" }),
    ).toThrow();
  });
});

describe("Stripe env", () => {
  it("is optional so builds and CI need no Stripe keys", () => {
    const serverEnv = parseServerEnv({});

    expect(serverEnv.STRIPE_SECRET_KEY).toBeUndefined();
    expect(serverEnv.STRIPE_WEBHOOK_SECRET).toBeUndefined();
    expect(
      parseClientEnv({}).NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    ).toBeUndefined();
  });

  it("treats blank keys as unset", () => {
    const serverEnv = parseServerEnv({
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
    });

    expect(serverEnv.STRIPE_SECRET_KEY).toBeUndefined();
    expect(serverEnv.STRIPE_WEBHOOK_SECRET).toBeUndefined();
  });

  it("reads configured keys", () => {
    const serverEnv = parseServerEnv({
      STRIPE_SECRET_KEY: "sk_test_123",
      STRIPE_WEBHOOK_SECRET: "whsec_123",
    });
    const clientEnv = parseClientEnv({
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_123",
    });

    expect(serverEnv.STRIPE_SECRET_KEY).toBe("sk_test_123");
    expect(serverEnv.STRIPE_WEBHOOK_SECRET).toBe("whsec_123");
    expect(clientEnv.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY).toBe("pk_test_123");
  });
});

describe("Anthropic env", () => {
  it("is optional so builds and CI need no Anthropic key", () => {
    const serverEnv = parseServerEnv({ ANTHROPIC_API_KEY: "" });

    expect(serverEnv.ANTHROPIC_API_KEY).toBeUndefined();
    expect(serverEnv.ANTHROPIC_API_URL).toBeUndefined();
  });

  it("defaults the receptionist model", () => {
    expect(parseServerEnv({}).RECEPTIONIST_MODEL).toBe("claude-opus-5-5");
    expect(parseServerEnv({ RECEPTIONIST_MODEL: "" }).RECEPTIONIST_MODEL).toBe(
      "claude-opus-5-5",
    );
  });

  it("reads a configured key, model and stand-in API", () => {
    const serverEnv = parseServerEnv({
      ANTHROPIC_API_KEY: "sk-ant-test",
      RECEPTIONIST_MODEL: "claude-sonnet-5-5",
      ANTHROPIC_API_URL: "http://127.0.0.1:12112",
    });

    expect(serverEnv.ANTHROPIC_API_KEY).toBe("sk-ant-test");
    expect(serverEnv.RECEPTIONIST_MODEL).toBe("claude-sonnet-5-5");
    expect(serverEnv.ANTHROPIC_API_URL).toBe("http://127.0.0.1:12112");
  });
});

describe("Twilio env", () => {
  it("is optional so builds and CI need no Twilio account", () => {
    const serverEnv = parseServerEnv({
      TWILIO_AUTH_TOKEN: "",
      TWILIO_PHONE_NUMBER: "",
    });

    expect(serverEnv.TWILIO_AUTH_TOKEN).toBeUndefined();
    expect(serverEnv.TWILIO_PHONE_NUMBER).toBeUndefined();
  });

  it("reads the auth token and an E.164 number, ignoring spacing", () => {
    const serverEnv = parseServerEnv({
      TWILIO_AUTH_TOKEN: "twilio-token",
      TWILIO_PHONE_NUMBER: "+1 (555) 010-2030",
    });

    expect(serverEnv.TWILIO_AUTH_TOKEN).toBe("twilio-token");
    expect(serverEnv.TWILIO_PHONE_NUMBER).toBe("+15550102030");
  });

  it("rejects a number that is not in E.164 form", () => {
    expect(() =>
      parseServerEnv({ TWILIO_PHONE_NUMBER: "555 010 2030" }),
    ).toThrow();
  });
});

describe("STRIPE_AUTOMATIC_TAX", () => {
  it("is off unless set to true", () => {
    expect(parseServerEnv({}).STRIPE_AUTOMATIC_TAX).toBe(false);
    expect(
      parseServerEnv({ STRIPE_AUTOMATIC_TAX: "" }).STRIPE_AUTOMATIC_TAX,
    ).toBe(false);
    expect(
      parseServerEnv({ STRIPE_AUTOMATIC_TAX: "yes" }).STRIPE_AUTOMATIC_TAX,
    ).toBe(false);
  });

  it("turns Stripe Tax on with true", () => {
    expect(
      parseServerEnv({ STRIPE_AUTOMATIC_TAX: "true" }).STRIPE_AUTOMATIC_TAX,
    ).toBe(true);
  });
});
