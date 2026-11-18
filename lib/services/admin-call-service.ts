import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createDemoGrantsRepository,
  type DemoGrantsRepository,
} from "@/lib/repositories/demo-grants-repository";
import {
  createReceptionistCallsRepository,
  type ReceptionistCallsRepository,
} from "@/lib/repositories/receptionist-calls-repository";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import type { DemoGrant, ReceptionistCall } from "@/lib/types/models";

type AdminCallServiceDependencies = {
  calls: Pick<ReceptionistCallsRepository, "listRecent" | "findById">;
  grants: Pick<DemoGrantsRepository, "findById">;
};

// Callers must have checked the admin claim; nothing here is scoped to a user.
export const createAdminCallService = ({
  calls,
  grants,
}: AdminCallServiceDependencies) => {
  const listCalls = () => calls.listRecent();

  const getCall = async (id: string): Promise<ReceptionistCall> => {
    const call = await calls.findById(id);
    if (!call) throw new CallNotFoundError();
    return call;
  };

  const getCallGrant = async (
    call: ReceptionistCall,
  ): Promise<DemoGrant | undefined> =>
    call.grantId ? grants.findById(call.grantId) : undefined;

  return { listCalls, getCall, getCallGrant };
};

export type AdminCallService = ReturnType<typeof createAdminCallService>;

export const getAdminCallService = (): AdminCallService => {
  const db = getAdminFirestore();
  return createAdminCallService({
    calls: createReceptionistCallsRepository(db),
    grants: createDemoGrantsRepository(db),
  });
};
