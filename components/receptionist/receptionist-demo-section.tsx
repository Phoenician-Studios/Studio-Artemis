import { Eyebrow } from "@/components/marketing/eyebrow";
import { Section, SectionHeading } from "@/components/marketing/section";
import { VoiceCallPanel } from "@/components/receptionist/voice-call-panel";
import { receptionistDemo } from "@/lib/content/receptionist-demo";

type ReceptionistDemoSectionProps = {
  available: boolean;
};

export const ReceptionistDemoSection = ({
  available,
}: ReceptionistDemoSectionProps) => (
  <Section
    id="demo"
    containerClassName="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-start gap-10 lg:gap-14"
  >
    <div className="flex flex-col gap-5">
      <Eyebrow>{receptionistDemo.eyebrow}</Eyebrow>
      <SectionHeading sectionId="demo">
        {receptionistDemo.heading}
      </SectionHeading>
      <p className="text-muted-foreground">{receptionistDemo.description}</p>
    </div>
    <VoiceCallPanel available={available} />
  </Section>
);
