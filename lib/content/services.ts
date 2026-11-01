import {
  ChatBubbleLeftEllipsisIcon,
  CodeBracketIcon,
  ComputerDesktopIcon,
  DevicePhoneMobileIcon,
} from "@heroicons/react/24/outline";
import type { IconComponent } from "@/lib/content/types";

export type Service = {
  title: string;
  description: string;
  icon: IconComponent;
};

export const services: readonly Service[] = [
  {
    title: "Custom websites",
    description:
      "Fast, search-friendly marketing sites built to convert visitors into calls and bookings.",
    icon: ComputerDesktopIcon,
  },
  {
    title: "Web applications",
    description:
      "Dashboards, portals and SaaS products with accounts, payments and real-time data.",
    icon: CodeBracketIcon,
  },
  {
    title: "Mobile platforms",
    description:
      "iOS and Android apps from one codebase, shipped to the App Store and Google Play.",
    icon: DevicePhoneMobileIcon,
  },
  {
    title: "AI phone & chat",
    description:
      "Assistants that answer calls, qualify leads and book appointments, wired into your systems by API.",
    icon: ChatBubbleLeftEllipsisIcon,
  },
];
