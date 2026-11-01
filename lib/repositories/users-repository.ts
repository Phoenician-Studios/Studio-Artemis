import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import { userSchema } from "@/lib/validation/user";

// Documents are keyed by the Firebase Auth uid.
export const createUsersRepository = (db: Firestore) => {
  const users = createEntityCollection(db, "users", userSchema);

  return { findById: users.findById, save: users.save };
};

export type UsersRepository = ReturnType<typeof createUsersRepository>;
