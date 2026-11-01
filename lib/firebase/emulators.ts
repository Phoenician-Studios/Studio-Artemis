// Keep in sync with firebase.json (a unit test checks). The ports avoid the
// Firebase defaults so this project's emulators can run beside other projects.
export const emulatorHosts = {
  auth: "127.0.0.1:9399",
  firestore: "127.0.0.1:8380",
} as const;

// Firebase reserves the `demo-` prefix for emulator-only projects.
export const usesEmulators = (projectId: string): boolean =>
  projectId.startsWith("demo-");
