import {
  ArrowPathIcon,
  GlobeAltIcon,
  MegaphoneIcon,
  PhoneIcon,
  ServerStackIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import type { ServiceKind } from "@/lib/content/monthly-services";
import type { IconComponent } from "@/lib/content/types";

export const serviceIcons: Record<ServiceKind, IconComponent> = {
  hosting: ServerStackIcon,
  care: WrenchScrewdriverIcon,
  receptionist: PhoneIcon,
  ads: MegaphoneIcon,
  website: GlobeAltIcon,
  custom: ArrowPathIcon,
};
