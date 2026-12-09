"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { type ReactNode, useRef } from "react";
import {
  MOTION_MEDIA_QUERY,
  playProcessScenesInView,
  playProcessStory,
  STORY_MEDIA_QUERY,
} from "@/components/marketing/process-story-timeline";

gsap.registerPlugin(useGSAP);

type ProcessStoryProps = {
  children: ReactNode;
};

/**
 * Plays the server-rendered process steps as a pinned scroll story where the
 * screen allows it. On smaller screens the steps stay a list and each scene
 * plays once as it scrolls into view. With reduced motion nothing animates.
 */
export const ProcessStory = ({ children }: ProcessStoryProps) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const media = gsap.matchMedia();
      media.add(
        { story: STORY_MEDIA_QUERY, motion: MOTION_MEDIA_QUERY },
        ({ conditions }) => {
          if (conditions?.story) return playProcessStory(root);
          if (conditions?.motion) return playProcessScenesInView(root);
        },
      );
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
