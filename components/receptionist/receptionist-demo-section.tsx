import { Suspense } from "react";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { Section, SectionHeading } from "@/components/marketing/section";
import { DemoRequestForm } from "@/components/receptionist/demo-request-form";
import { ReceptionistDemoPanel } from "@/components/receptionist/receptionist-demo-panel";
import { VoiceCallPanelSkeleton } from "@/components/receptionist/voice-call-panel";
import { demoRequestForm } from "@/lib/content/demo-access";
import { receptionistDemo } from "@/lib/content/receptionist-demo";
import type { ActionResult } from "@/lib/types/action-result";

type ReceptionistDemoSectionProps = {
  // A server action that saves a request for the phone and chat demo.
  onRequestDemo: (input: unknown) => Promise<ActionResult>;
};

const DemoRequestPanel = ({ onRequestDemo }: ReceptionistDemoSectionProps) => (
  <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-7">
    <div className="flex flex-col gap-2">
      <h3 className="font-heading text-xl font-bold">
        {demoRequestForm.title}
      </h3>
      <p className="text-[15px] text-muted-foreground">
        {demoRequestForm.description}
      </p>
    </div>
    <DemoRequestForm onSubmit={onRequestDemo} />
  </div>
);

// The availability check streams in behind a same-sized skeleton, so the rest
// of the section stays in the prerendered shell.
export const ReceptionistDemoSection = ({
  onRequestDemo,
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
      <DemoRequestPanel onRequestDemo={onRequestDemo} />
    </div>
    <Suspense fallback={<VoiceCallPanelSkeleton />}>
      <ReceptionistDemoPanel />
    </Suspense>
  </Section>
);
