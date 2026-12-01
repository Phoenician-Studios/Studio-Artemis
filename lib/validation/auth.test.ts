import { describe, expect, it } from "vitest";
import {
  createSessionSchema,
  passwordResetSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

describe("signInSchema", () => {
  it("accepts an email and password", () => {
    expect(
      signInSchema.parse({ email: " ada@example.com ", password: "secret" }),
    ).toEqual({ email: "ada@example.com", password: "secret" });
  });

  it("explains a bad email and a missing password", () => {
    const result = signInSchema.safeParse({ email: "ada", password: "" });

    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors).toEqual({
      email: ["Enter a valid email address."],
      password: ["Enter your password."],
    });
  });
});

describe("signUpSchema", () => {
  it("accepts a name, email and long enough password", () => {
    expect(
      signUpSchema.parse({
        name: " Ada Lovelace ",
        email: "ada@example.com",
        password: "correct horse",
      }),
    ).toEqual({
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct horse",
    });
  });

  it("asks for a name and an 8 character password", () => {
    const result = signUpSchema.safeParse({
      name: " ",
      email: "ada@example.com",
      password: "short",
    });

    expect(result.error?.flatten().fieldErrors).toEqual({
      name: ["Enter your name."],
      password: ["Use at least 8 characters."],
    });
  });
});

describe("passwordResetSchema", () => {
  it("accepts a trimmed email", () => {
    expect(passwordResetSchema.parse({ email: " ada@example.com " })).toEqual({
      email: "ada@example.com",
    });
  });

  it("explains a bad email", () => {
    const result = passwordResetSchema.safeParse({ email: "ada" });

    expect(result.error?.flatten().fieldErrors).toEqual({
      email: ["Enter a valid email address."],
    });
  });
});

describe("createSessionSchema", () => {
  it("requires an ID token", () => {
    expect(createSessionSchema.safeParse({}).success).toBe(false);
    expect(createSessionSchema.parse({ idToken: "token" })).toEqual({
      idToken: "token",
    });
  });
});
