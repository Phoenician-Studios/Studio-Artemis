export class WorkItemNotFoundError extends Error {
  constructor(id: string) {
    super(`Work item ${id} does not exist.`);
    this.name = "WorkItemNotFoundError";
  }
}
