import "server-only";
import type { FirestoreClient } from "@/lib/firebase/firestore-rest";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { ProcessedStripeEvent } from "@/lib/types/models";
import { stripeEventSchema } from "@/lib/validation/stripe-event";

// Stripe delivers events at least once; recording the ids makes replays no-ops.
export const createStripeEventsRepository = (db: FirestoreClient) => {
  const stripeEvents = createEntityCollection(
    db,
    "stripeEvents",
    stripeEventSchema,
  );

  const hasProcessed = async (eventId: string): Promise<boolean> =>
    (await stripeEvents.findById(eventId)) !== undefined;

  const markProcessed = (event: ProcessedStripeEvent) =>
    stripeEvents.save(event);

  return { hasProcessed, markProcessed };
};

export type StripeEventsRepository = ReturnType<
  typeof createStripeEventsRepository
>;
