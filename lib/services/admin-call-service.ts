import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createReceptionistCallsRepository,
  type ReceptionistCallsRepository,
} from "@/lib/repositories/receptionist-calls-repository";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import type { ReceptionistCall } from "@/lib/types/models";

type AdminCallServiceDependencies = {
  calls: Pick<ReceptionistCallsRepository, "listRecent" | "findById">;
};

// Callers must have checked the admin claim; nothing here is scoped to a user.
export const createAdminCallService = ({
  calls,
}: AdminCallServiceDependencies) => {
  const listCalls = () => calls.listRecent();

  const getCall = async (id: string): Promise<ReceptionistCall> => {
    const call = await calls.findById(id);
    if (!call) throw new CallNotFoundError();
    return call;
  };

  return { listCalls, getCall };
};

export type AdminCallService = ReturnType<typeof createAdminCallService>;

export const getAdminCallService = (): AdminCallService =>
  createAdminCallService({
    calls: createReceptionistCallsRepository(getAdminFirestore()),
  });
