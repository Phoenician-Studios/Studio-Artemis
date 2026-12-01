import { ChatPreview } from "@/components/marketing/chat-preview";
import { CheckList } from "@/components/marketing/check-list";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { Section, SectionHeading } from "@/components/marketing/section";
import { aiAssistant } from "@/lib/content/ai-assistant";

type AiAssistantSectionProps = {
  /** Off on /ai-assistants, whose page intro already carries the same eyebrow. */
  showEyebrow?: boolean;
};

export const AiAssistantSection = ({
  showEyebrow = true,
}: AiAssistantSectionProps) => (
  <Section
    id="ai"
    className="bg-card/40"
    containerClassName="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-center gap-10 lg:gap-14"
  >
    <div className="flex flex-col gap-5">
      {showEyebrow && <Eyebrow>{aiAssistant.eyebrow}</Eyebrow>}
      <SectionHeading sectionId="ai">{aiAssistant.heading}</SectionHeading>
      <p className="text-muted-foreground">{aiAssistant.description}</p>
      <CheckList aria-label="Capabilities" items={aiAssistant.capabilities} />
    </div>
    <ChatPreview messages={aiAssistant.conversation} />
  </Section>
);
