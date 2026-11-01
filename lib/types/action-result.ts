// Server actions return failures as data so the client can show the message;
// thrown errors would surface as the generic error page instead. `Data` adds
// fields to a success, such as the URL an action created.
export type ActionResult<Data extends object = Record<never, never>> =
  ({ status: "success" } & Data) | { status: "error"; message: string };
