// A malformed body reads as missing, so the schema check answers with a 400.
export const readJsonBody = async (request: Request): Promise<unknown> => {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
};
