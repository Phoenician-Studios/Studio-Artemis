import {
  BoltIcon,
  BriefcaseIcon,
  BuildingLibraryIcon,
  CakeIcon,
  HeartIcon,
  LightBulbIcon,
  ScissorsIcon,
  ShoppingBagIcon,
} from "@heroicons/react/24/outline";
import type { IconComponent } from "@/lib/content/types";

export type Industry = {
  name: string;
  examples: string;
  icon: IconComponent;
};

export const industries: readonly Industry[] = [
  {
    name: "Contractors and trades",
    examples: "Electricians, HVAC, plumbing, roofing, lawn care",
    icon: BoltIcon,
  },
  {
    name: "Restaurants and food",
    examples: "Cafés, food trucks, bakeries, caterers",
    icon: CakeIcon,
  },
  {
    name: "Salons and personal care",
    examples: "Barbers, stylists, nail and lash studios, spas",
    icon: ScissorsIcon,
  },
  {
    name: "Health and wellness",
    examples: "Clinics, therapists, gyms, chiropractors",
    icon: HeartIcon,
  },
  {
    name: "Shops and retail",
    examples: "Boutiques, gift shops, local makers",
    icon: ShoppingBagIcon,
  },
  {
    name: "Professional services",
    examples: "Law, accounting, insurance, real estate",
    icon: BriefcaseIcon,
  },
  {
    name: "Churches and nonprofits",
    examples: "Ministries, community groups, charities",
    icon: BuildingLibraryIcon,
  },
  {
    name: "Startups and app ideas",
    examples: "Founders turning an idea into a real product",
    icon: LightBulbIcon,
  },
];
