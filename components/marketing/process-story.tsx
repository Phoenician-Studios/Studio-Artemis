"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { type ReactNode, useRef } from "react";
import {
  playProcessStory,
  STORY_MEDIA_QUERY,
} from "@/components/marketing/process-story-timeline";

gsap.registerPlugin(useGSAP);

type ProcessStoryProps = {
  children: ReactNode;
};

/**
 * Plays the server-rendered process steps as a pinned scroll story where the
 * screen and settings allow it. Everywhere else the steps stay a plain list.
 */
export const ProcessStory = ({ children }: ProcessStoryProps) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const media = gsap.matchMedia();
      media.add(STORY_MEDIA_QUERY, () => playProcessStory(root));
      return () => media.revert();
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="group/process">
      {children}
    </div>
  );
};
