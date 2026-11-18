import { describe, expect, it } from "vitest";
import {
  takeCompleteSentences,
  truncateText,
} from "@/lib/receptionist/sentences";

describe("takeCompleteSentences", () => {
  it("returns finished sentences and keeps the unfinished rest", () => {
    expect(takeCompleteSentences("Hi there. We build apps! Do you")).toEqual({
      sentences: ["Hi there.", "We build apps!"],
      rest: "Do you",
    });
  });

  it("waits for the space after a full stop, so decimals and emails stay whole", () => {
    expect(takeCompleteSentences("It costs $29.")).toEqual({
      sentences: [],
      rest: "It costs $29.",
    });
    expect(takeCompleteSentences("Email hello@studio.io today. Ok")).toEqual({
      sentences: ["Email hello@studio.io today."],
      rest: "Ok",
    });
  });

  it("splits on question marks and line breaks", () => {
    expect(takeCompleteSentences("Which day?\nFriday works")).toEqual({
      sentences: ["Which day?"],
      rest: "Friday works",
    });
  });

  it("returns nothing for empty text", () => {
    expect(takeCompleteSentences("")).toEqual({ sentences: [], rest: "" });
  });
});

describe("truncateText", () => {
  it("leaves text within the limit alone", () => {
    expect(truncateText("Hi there.", 9)).toBe("Hi there.");
  });

  it("cuts at the last sentence that fits", () => {
    expect(truncateText("We build apps. We build sites too.", 25)).toBe(
      "We build apps.",
    );
  });

  it("cuts at a word when no sentence ends in the first half", () => {
    expect(truncateText("Hi. We build websites and apps", 20)).toBe(
      "Hi. We build",
    );
  });

  it("cuts mid-word only when the first word is too long", () => {
    expect(truncateText("Supercalifragilistic", 5)).toBe("Super");
  });

  it("never cuts a decimal at its point", () => {
    expect(truncateText("It costs $29.99 a month", 14)).toBe("It costs");
  });
});
