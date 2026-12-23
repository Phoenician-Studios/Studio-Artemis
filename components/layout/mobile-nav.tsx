"use client";

import { Bars3Icon } from "@heroicons/react/24/outline";
import { useState, type ReactNode } from "react";
import { SiteNav } from "@/components/layout/site-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type MobileNavProps = {
  showPricing: boolean;
  accountLink: ReactNode;
};

export const MobileNav = ({ showPricing, accountLink }: MobileNavProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const closeMenu = () => setIsOpen(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open menu"
          className="-mr-2"
        >
          <Bars3Icon className="size-6" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        aria-describedby={undefined}
        className="overflow-y-auto"
      >
        <SheetHeader className="px-6 pt-5">
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <SiteNav
          showPricing={showPricing}
          accountLink={accountLink}
          onNavigate={closeMenu}
          className="flex-col items-start gap-6 px-6 text-lg"
        />
        <ThemeToggle className="mx-6 mt-2 mb-6 self-start" />
      </SheetContent>
    </Sheet>
  );
};
