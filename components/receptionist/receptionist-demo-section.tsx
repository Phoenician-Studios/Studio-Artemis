import { Suspense } from "react";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { Section, SectionHeading } from "@/components/marketing/section";
import { ReceptionistDemoPanel } from "@/components/receptionist/receptionist-demo-panel";
import { VoiceCallPanelSkeleton } from "@/components/receptionist/voice-call-panel";
import { receptionistDemo } from "@/lib/content/receptionist-demo";

// The availability check streams in behind a same-sized skeleton, so the rest
// of the section stays in the prerendered shell.
export const ReceptionistDemoSection = () => (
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
    <Suspense fallback={<VoiceCallPanelSkeleton />}>
      <ReceptionistDemoPanel />
    </Suspense>
  </Section>
);
