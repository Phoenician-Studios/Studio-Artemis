import { describe, expect, it } from "vitest";
import { decodeFields, encodeFields } from "@/lib/firebase/firestore-value";

describe("encodeFields", () => {
  it("encodes every value type the schemas store", () => {
    expect(
      encodeFields({
        name: "Ada",
        amount: 250000,
        ratio: 0.5,
        paid: true,
        uid: null,
        services: ["web-app", "ai-assistant"],
        address: { city: "Izmir" },
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
      }),
    ).toEqual({
      name: { stringValue: "Ada" },
      amount: { integerValue: "250000" },
      ratio: { doubleValue: 0.5 },
      paid: { booleanValue: true },
      uid: { nullValue: null },
      services: {
        arrayValue: {
          values: [{ stringValue: "web-app" }, { stringValue: "ai-assistant" }],
        },
      },
      address: { mapValue: { fields: { city: { stringValue: "Izmir" } } } },
      createdAt: { timestampValue: "2026-04-01T00:00:00.000Z" },
    });
  });

  it("encodes an empty array without a values list", () => {
    expect(encodeFields({ services: [] })).toEqual({
      services: { arrayValue: {} },
    });
  });

  it("leaves out undefined fields, which Firestore cannot store", () => {
    expect(encodeFields({ website: undefined, name: "Ada" })).toEqual({
      name: { stringValue: "Ada" },
    });
  });

  it("rejects values it cannot represent", () => {
    expect(() => encodeFields({ count: Number.NaN })).toThrow(/count/);
    expect(() => encodeFields({ callback: () => undefined })).toThrow(
      /callback/,
    );
  });
});

describe("decodeFields", () => {
  it("decodes what encodeFields wrote", () => {
    const data = {
      name: "Ada",
      amount: 250000,
      ratio: 0.5,
      paid: false,
      uid: null,
      services: ["web-app"],
      address: { city: "Izmir" },
      createdAt: new Date("2026-04-01T00:00:00.000Z"),
    };

    expect(decodeFields(encodeFields(data))).toEqual(data);
  });

  it("decodes empty arrays and maps, which the API sends without entries", () => {
    expect(
      decodeFields({ tags: { arrayValue: {} }, meta: { mapValue: {} } }),
    ).toEqual({ tags: [], meta: {} });
  });

  it("reads timestamps with nanosecond precision as Dates", () => {
    expect(
      decodeFields({ at: { timestampValue: "2026-04-01T10:20:30.123456Z" } }),
    ).toEqual({ at: new Date("2026-04-01T10:20:30.123Z") });
  });

  it("rejects value types the app never stores", () => {
    expect(() =>
      decodeFields({ place: { geoPointValue: { latitude: 1, longitude: 2 } } }),
    ).toThrow(/place/);
  });
});
