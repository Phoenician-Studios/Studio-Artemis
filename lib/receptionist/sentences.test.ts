import { describe, expect, it } from "vitest";
import { takeCompleteSentences } from "@/lib/receptionist/sentences";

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
