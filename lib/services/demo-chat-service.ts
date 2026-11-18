import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { hasDemoMinutesLeft } from "@/lib/receptionist/demo-minutes";
import {
  createDemoChatUsageRepository,
  type DemoChatUsageRepository,
} from "@/lib/repositories/demo-chat-usage-repository";
import {
  DemoChatAccessError,
  DemoMinutesSpentError,
} from "@/lib/services/demo-access-errors";
import {
  getDemoAccessService,
  type DemoAccessService,
} from "@/lib/services/demo-access-service";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import {
  callLimits,
  getReceptionistService,
  type ReceptionistService,
  type TurnOutcome,
} from "@/lib/services/receptionist-service";
import type {
  DemoGrant,
  EndedCall,
  ReceptionistCall,
  StartedCall,
} from "@/lib/types/models";

// What a chat request proves it holds: a signed-in account, or the token from
// a private demo link. The grant is always looked up from it on the server.
export type DemoCredential =
  { kind: "account"; uid: string } | { kind: "link"; token: string };

type DemoChatServiceDependencies = {
  grants: Pick<
    DemoAccessService,
    "resolveGrantForUser" | "resolveGrantByToken"
  >;
  receptionist: Pick<ReceptionistService, "startCall" | "runTurn" | "endCall">;
  usage: Pick<DemoChatUsageRepository, "chargeCall">;
  now: () => Date;
};

type ChatRequest = { credential: DemoCredential; clientKey: string };

type ChatTurn = ChatRequest & {
  callId: string;
  utterance: string;
  onText: (delta: string) => void;
};

type EndChat = ChatRequest & { callId: string };

const minuteMs = 60 * 1000;

// A chat costs the wall-clock time from its start to `until`, or to its end if
// sooner, never more than the longest call allowed.
export const billableMinutes =
  (until: Date) =>
  (call: ReceptionistCall): number => {
    const stoppedAt = Math.min(
      until.getTime(),
      call.endedAt?.getTime() ?? Number.POSITIVE_INFINITY,
    );
    const elapsed = stoppedAt - call.startedAt.getTime();
    return Math.min(Math.max(elapsed, 0), callLimits.maxDurationMs) / minuteMs;
  };

/**
 * The gated text chat demo. Every request resolves its grant from the
 * credential and checks it, and the chat's time is charged to the grant on
 * every message and at the end.
 */
export const createDemoChatService = ({
  grants,
  receptionist,
  usage,
  now,
}: DemoChatServiceDependencies) => {
  const resolveGrant = (credential: DemoCredential) =>
    credential.kind === "account"
      ? grants.resolveGrantForUser(credential.uid)
      : grants.resolveGrantByToken(credential.token);

  // Only active grants resolve, so expired and revoked ones land here too.
  const resolveChatGrant = async (credential: DemoCredential) => {
    const grant = await resolveGrant(credential);
    if (!grant?.channels.includes("chat")) throw new DemoChatAccessError();
    return grant;
  };

  const assertMinutesLeft = (grant: DemoGrant) => {
    if (!hasDemoMinutesLeft(grant)) throw new DemoMinutesSpentError();
  };

  // Fails like a missing call when the call isn't this grant's.
  const charge = async (callId: string, grant: DemoGrant) => {
    const charged = await usage.chargeCall({
      callId,
      grantId: grant.id,
      billableMinutes: billableMinutes(now()),
    });
    if (!charged) throw new CallNotFoundError();
    return charged;
  };

  const startChat = async ({
    credential,
    clientKey,
  }: ChatRequest): Promise<StartedCall> => {
    const grant = await resolveChatGrant(credential);
    assertMinutesLeft(grant);
    return receptionist.startCall({
      channel: "chat",
      grantId: grant.id,
      clientKey,
    });
  };

  // The time so far is charged before the reply, so a chat stops as soon as
  // the budget is spent; the reply's own time is charged after it.
  const runChatTurn = async ({
    credential,
    callId,
    ...turn
  }: ChatTurn): Promise<TurnOutcome> => {
    const grant = await resolveChatGrant(credential);
    assertMinutesLeft(await charge(callId, grant));
    const outcome = await receptionist.runTurn({
      ...turn,
      callId,
      grantId: grant.id,
    });
    await charge(callId, grant);
    return outcome;
  };

  // No budget check: the chat that spends the last minute still gets its
  // summary, and a call is summarized only once.
  const endChat = async ({
    credential,
    callId,
    clientKey,
  }: EndChat): Promise<EndedCall> => {
    const grant = await resolveChatGrant(credential);
    const ended = await receptionist.endCall({
      callId,
      grantId: grant.id,
      clientKey,
    });
    await charge(callId, grant);
    return ended;
  };

  return { startChat, runChatTurn, endChat };
};

export type DemoChatService = ReturnType<typeof createDemoChatService>;

let demoChatService: DemoChatService | undefined;

// Throws AnthropicNotConfiguredError while ANTHROPIC_API_KEY is unset.
export const getDemoChatService = (): DemoChatService => {
  demoChatService ??= createDemoChatService({
    grants: getDemoAccessService(),
    receptionist: getReceptionistService(),
    usage: createDemoChatUsageRepository(getAdminFirestore()),
    now: () => new Date(),
  });
  return demoChatService;
};
