import type { ComponentType, SVGProps } from "react";

export type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

/** A titled, iconed item shown as a card, such as a service. */
export type FeatureItem = {
  title: string;
  description: string;
  icon: IconComponent;
};
