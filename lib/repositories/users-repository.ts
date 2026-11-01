import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { User } from "@/lib/types/models";
import { userSchema } from "@/lib/validation/user";

const stripeCustomerIdSchema = z.string().min(1);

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

  // A field update, so a concurrent profile save (sign-in) can't erase it.
  // `update` skips the converter, so the id is validated here instead.
  const setStripeCustomerId = async (uid: string, customerId: string) => {
    await collection
      .doc(uid)
      .update({ stripeCustomerId: stripeCustomerIdSchema.parse(customerId) });
  };

  return {
    findById: users.findById,
    save: users.save,
    findByStripeCustomerId,
    setStripeCustomerId,
  };
};

export type UsersRepository = ReturnType<typeof createUsersRepository>;
