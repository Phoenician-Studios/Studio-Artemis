// Server actions return failures as data so the client can show the message;
// thrown errors would surface as the generic error page instead.
export type ActionResult =
  { status: "success" } | { status: "error"; message: string };
