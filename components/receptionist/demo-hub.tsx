import {
  ChatBubbleLeftRightIcon,
  ClockIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import { useId, type ReactNode } from "react";
import { ChatDemo } from "@/components/receptionist/chat-demo";
import { PhoneDemo } from "@/components/receptionist/phone-demo";
import { Badge } from "@/components/ui/badge";
import { demoAccessSummary, demoHub } from "@/lib/content/demo-access";
import type { IconComponent } from "@/lib/content/types";
import { hasDemoMinutesLeft } from "@/lib/receptionist/demo-minutes";
import type { DemoChannel, DemoGrant } from "@/lib/types/models";
import { demoChannels } from "@/lib/validation/demo-access";

const channelIcons: Record<DemoChannel, IconComponent> = {
  chat: ChatBubbleLeftRightIcon,
  phone: PhoneIcon,
};

type DemoChannelCardProps = {
  channel: DemoChannel;
  isUnlocked: boolean;
  children: ReactNode;
};

const DemoChannelCard = ({
  channel,
  isUnlocked,
  children,
}: DemoChannelCardProps) => {
  const headingId = useId();
  const Icon = channelIcons[channel];

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id={headingId}
          className="flex items-center gap-2 font-heading text-xl font-bold"
        >
          <Icon aria-hidden className="size-6 text-primary" />
          {demoHub.channelsTitle[channel]}
        </h2>
        <Badge variant={isUnlocked ? "default" : "outline"}>
          {isUnlocked ? "Unlocked" : "Not included"}
        </Badge>
      </div>
      {isUnlocked ? (
        children
      ) : (
        <p className="text-muted-foreground">{demoHub.notIncluded}</p>
      )}
    </section>
  );
};

type DemoHubProps = {
  grant: DemoGrant;
  // Decided on the server: false while no Anthropic key is configured.
  chatAvailable: boolean;
  // Set on a private demo link, whose token the chat sends with each request.
  token?: string;
  // The demo number in E.164 form; unset while the phone demo is off.
  phoneNumber?: string;
};

/** What a demo grant unlocks, shared by the portal and private demo links. */
export const DemoHub = ({
  grant,
  chatAvailable,
  token,
  phoneNumber,
}: DemoHubProps) => {
  const demos: Record<DemoChannel, ReactNode> = {
    chat: (
      <ChatDemo
        available={chatAvailable}
        hasMinutesLeft={hasDemoMinutesLeft(grant)}
        token={token}
      />
    ),
    phone: <PhoneDemo grant={grant} phoneNumber={phoneNumber} />,
  };

  return (
    <div className="flex flex-col gap-6">
      <p className="flex items-center gap-2 text-[15px] text-muted-foreground">
        <ClockIcon aria-hidden className="size-5 shrink-0" />
        {demoAccessSummary(grant)}
      </p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-6">
        {demoChannels.map((channel) => (
          <DemoChannelCard
            key={channel}
            channel={channel}
            isUnlocked={grant.channels.includes(channel)}
          >
            {demos[channel]}
          </DemoChannelCard>
        ))}
      </div>
    </div>
  );
};
