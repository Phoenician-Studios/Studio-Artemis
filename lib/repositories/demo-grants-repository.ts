import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { DemoGrant, DemoGrantData } from "@/lib/types/models";
import {
  demoGrantSchema,
  phoneCodeIndexSchema,
} from "@/lib/validation/demo-access";

// Firestore matches at most 30 values in one `in` filter.
const maxInValues = 30;

const newestFirst = (grants: DemoGrant[]) =>
  grants.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

const chunk = <Item>(items: readonly Item[], size: number): Item[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );

export type PhoneCodeAllocation = {
  generatePhoneCode: () => string;
  // Whether a code may be handed out while `holder` (the grant it was last
  // given to, if it still exists) holds it.
  isCodeFree: (holder: DemoGrant | undefined) => boolean;
};

// One in a million codes collides, so a handful of draws always finds one.
const maxPhoneCodeDraws = 10;

export class PhoneCodeUnavailableError extends Error {
  constructor() {
    super("No free phone code was found for the demo grant. Try again.");
    this.name = "PhoneCodeUnavailableError";
  }
}

export const createDemoGrantsRepository = (db: Firestore) => {
  const grants = createEntityCollection(db, "demoGrants", demoGrantSchema);
  const { collection } = grants;
  // `phoneCodes/{code}` names the grant a code was last given to, so callers
  // dialing in can't land on someone else's demo.
  const phoneCodes = createEntityCollection(
    db,
    "phoneCodes",
    phoneCodeIndexSchema,
  ).collection;

  // Draws a code, reserves it and saves the grant in one transaction, so two
  // grants created at once can't take the same code.
  const createWithPhoneCode = (
    data: Omit<DemoGrantData, "phoneCode">,
    { generatePhoneCode, isCodeFree }: PhoneCodeAllocation,
  ): Promise<DemoGrant> =>
    db.runTransaction(async (transaction) => {
      const drawFreeCode = async (): Promise<string> => {
        for (let draw = 0; draw < maxPhoneCodeDraws; draw += 1) {
          const code = generatePhoneCode();
          const reserved = (await transaction.get(phoneCodes.doc(code))).data();
          const holder =
            reserved &&
            (await transaction.get(collection.doc(reserved.grantId))).data();
          if (!reserved || isCodeFree(holder)) return code;
        }
        throw new PhoneCodeUnavailableError();
      };

      const phoneCode = await drawFreeCode();
      const document = collection.doc();
      const grant: DemoGrant = {
        ...demoGrantSchema.parse({ ...data, phoneCode }),
        id: document.id,
      };
      transaction.set(document, grant);
      transaction.set(phoneCodes.doc(phoneCode), {
        id: phoneCode,
        grantId: grant.id,
      });
      return grant;
    });

  const listByPhoneCode = (phoneCode: string) =>
    grants.list(collection.where("phoneCode", "==", phoneCode));

  const findByTokenHash = async (
    tokenHash: string,
  ): Promise<DemoGrant | undefined> => {
    const [grant] = await grants.list(
      collection.where("tokenHash", "==", tokenHash).limit(1),
    );
    return grant;
  };

  // A user holds a handful of grants at most, so they are sorted here rather
  // than with a composite index.
  const listByUid = async (uid: string) =>
    newestFirst(await grants.list(collection.where("uid", "==", uid)));

  const listByRequestIds = async (requestIds: readonly string[]) => {
    const batches = await Promise.all(
      chunk(requestIds, maxInValues).map((ids) =>
        grants.list(collection.where("requestId", "in", ids)),
      ),
    );
    return newestFirst(batches.flat());
  };

  // `update` skips the converter, so the value is validated here instead.
  const revoke = async (id: string, revokedAt: Date) => {
    await collection.doc(id).update({ revokedAt: z.date().parse(revokedAt) });
  };

  return {
    create: grants.create,
    createWithPhoneCode,
    listByPhoneCode,
    findById: grants.findById,
    findByTokenHash,
    listByUid,
    listByRequestIds,
    revoke,
  };
};

export type DemoGrantsRepository = ReturnType<
  typeof createDemoGrantsRepository
>;
