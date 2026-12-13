import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { User, UserRole } from "@/lib/types/models";
import {
  stripeCustomerIdSchema,
  userRoleSchema,
  userSchema,
} from "@/lib/validation/user";

// Documents are keyed by the Firebase Auth uid.
export const createUsersRepository = (db: Firestore) => {
  const users = createEntityCollection(db, "users", userSchema);
  const { collection } = users;

  const findByStripeCustomerId = async (
    customerId: string,
  ): Promise<User | undefined> => {
    const [user] = await users.list(
      collection.where("stripeCustomerId", "==", customerId).limit(1),
    );
    return user;
  };

  // Profiles store the email Firebase Auth verified, which it keeps lowercase.
  const findByEmail = async (email: string): Promise<User | undefined> => {
    const [user] = await users.list(
      collection.where("email", "==", email).limit(1),
    );
    return user;
  };

  // For the admin's client list. Small enough to read whole for now.
  const listAll = () => users.list(collection.orderBy("createdAt", "desc"));

  // Sorted here so the role filter needs no composite index.
  const listAdmins = async (): Promise<User[]> => {
    const admins = await users.list(
      collection.where("role", "==", "admin" satisfies UserRole),
    );
    return admins.toSorted(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  };

  // Field updates, so the auth flow (role) and billing (customer id) can't
  // erase each other's writes. `update` skips the converter, so values are
  // validated here instead.
  const setStripeCustomerId = async (uid: string, customerId: string) => {
    await collection
      .doc(uid)
      .update({ stripeCustomerId: stripeCustomerIdSchema.parse(customerId) });
  };

  const setRole = async (uid: string, role: UserRole) => {
    await collection.doc(uid).update({ role: userRoleSchema.parse(role) });
  };

  return {
    findById: users.findById,
    save: users.save,
    findByStripeCustomerId,
    findByEmail,
    listAll,
    listAdmins,
    setStripeCustomerId,
    setRole,
  };
};

export type UsersRepository = ReturnType<typeof createUsersRepository>;
