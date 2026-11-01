// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emulatorHosts, usesEmulators } from "@/lib/firebase/emulators";

type EmulatorConfig = { host: string; port: number };
type FirebaseJson = {
  emulators: { auth: EmulatorConfig; firestore: EmulatorConfig };
};

const firebaseJson: FirebaseJson = JSON.parse(
  readFileSync("firebase.json", "utf8"),
);
const hostOf = ({ host, port }: EmulatorConfig) => `${host}:${port}`;

describe("emulatorHosts", () => {
  it("matches the ports in firebase.json", () => {
    expect(emulatorHosts.auth).toBe(hostOf(firebaseJson.emulators.auth));
    expect(emulatorHosts.firestore).toBe(
      hostOf(firebaseJson.emulators.firestore),
    );
  });
});

describe("usesEmulators", () => {
  it("is true for demo projects, which only exist on the emulators", () => {
    expect(usesEmulators("demo-studio-artemis")).toBe(true);
  });

  it("is false for the real project", () => {
    expect(usesEmulators("studio-artemis-app")).toBe(false);
  });
});
