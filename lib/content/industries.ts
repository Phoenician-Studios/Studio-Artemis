import {
  CakeIcon,
  HeartIcon,
  ScissorsIcon,
  ShoppingBagIcon,
  TruckIcon,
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
