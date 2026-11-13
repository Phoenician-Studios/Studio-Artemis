import "server-only";
import type { FirestoreClient } from "@/lib/firebase/firestore-rest";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { User, UserRole } from "@/lib/types/models";
import {
  stripeCustomerIdSchema,
  userRoleSchema,
  userSchema,
} from "@/lib/validation/user";

// Documents are keyed by the Firebase Auth uid.
export const createUsersRepository = (db: FirestoreClient) => {
  const users = createEntityCollection(db, "users", userSchema);
  const findByStripeCustomerId = async (
    customerId: string,
  ): Promise<User | undefined> => {
    const [user] = await users.list({
      where: [{ field: "stripeCustomerId", equals: customerId }],
      limit: 1,
    });
    return user;
  };

  // Field updates, so the auth flow (role) and billing (customer id) can't
  // erase each other's writes. Field updates skip the schema, so values are
  // validated here instead.
  const setStripeCustomerId = async (uid: string, customerId: string) => {
    await users.updateFields(uid, {
      stripeCustomerId: stripeCustomerIdSchema.parse(customerId),
    });
  };

  const setRole = async (uid: string, role: UserRole) => {
    await users.updateFields(uid, { role: userRoleSchema.parse(role) });
  };

  return {
    findById: users.findById,
    save: users.save,
    findByStripeCustomerId,
    setStripeCustomerId,
    setRole,
  };
};

export type UsersRepository = ReturnType<typeof createUsersRepository>;
