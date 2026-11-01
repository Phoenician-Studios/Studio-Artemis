"use client";

import { Bars3Icon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { SiteNav } from "@/components/layout/site-nav";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export const MobileNav = () => {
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
          onNavigate={closeMenu}
          className="flex-col items-start gap-6 px-6 text-lg"
        />
      </SheetContent>
    </Sheet>
  );
};
