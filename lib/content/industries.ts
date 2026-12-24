import {
  BoltIcon,
  CakeIcon,
  FireIcon,
  HeartIcon,
  HomeModernIcon,
  ScissorsIcon,
  ShoppingBagIcon,
  SparklesIcon,
  SunIcon,
  TruckIcon,
  WrenchIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import type { IconComponent } from "@/lib/content/types";

export type Industry = {
  name: string;
  icon: IconComponent;
};

export const industries: readonly Industry[] = [
  { name: "Contractors and trades", icon: WrenchScrewdriverIcon },
  { name: "Salons and barbers", icon: ScissorsIcon },
  { name: "Restaurants and food", icon: CakeIcon },
  { name: "Car lots", icon: TruckIcon },
  { name: "Shops", icon: ShoppingBagIcon },
  { name: "Clinics", icon: HeartIcon },
];

export const homeServices: readonly Industry[] = [
  { name: "Electricians", icon: BoltIcon },
  { name: "Plumbers", icon: WrenchIcon },
  { name: "Heating and air", icon: FireIcon },
  { name: "Roofers", icon: HomeModernIcon },
  { name: "Lawn and landscaping", icon: SunIcon },
  { name: "Cleaners", icon: SparklesIcon },
];
