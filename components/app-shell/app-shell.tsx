"use client";

import { useId, type ReactNode } from "react";
import { MenuToggleIcon } from "@/components/app-shell/menu-toggle-icon";
import {
  SidebarCloseContext,
  useMobileSidebar,
} from "@/components/app-shell/use-app-sidebar";
import { BackToTopButton } from "@/components/layout/back-to-top-button";
import { Container } from "@/components/layout/container";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AppShellProps = {
  brand: ReactNode;
  /** Section links, rendered with `SidebarNav`. */
  nav: ReactNode;
  /** The signed-in account and sign-out control, pinned to the bottom. */
  account: ReactNode;
  children: ReactNode;
};

// A drawer-like ease: fast out of the gate, long gentle settle.
const drawerEase = "ease-[cubic-bezier(0.32,0.72,0,1)]";

/**
 * The portal and admin frame: a fixed sidebar from `lg` up, and below that a
 * top bar whose menu button slides the same sidebar in as a drawer.
 */
export const AppShell = ({ brand, nav, account, children }: AppShellProps) => {
  const sidebarId = useId();
  const { isOpen, close, toggle, menuButtonRef } = useMobileSidebar();
  const state = isOpen ? "open" : "closed";

  return (
    <SidebarCloseContext value={close}>
      <div className="flex flex-1 flex-col lg:flex-row">
        <header className="sticky top-0 z-50 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-background/85 px-6 backdrop-blur-md lg:hidden">
          {brand}
          <Button
            ref={menuButtonRef}
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Menu"
            aria-expanded={isOpen}
            aria-controls={sidebarId}
            onClick={toggle}
            className="-mr-2"
          >
            <MenuToggleIcon isOpen={isOpen} />
          </Button>
        </header>

        <div
          aria-hidden="true"
          data-testid="sidebar-backdrop"
          data-state={state}
          onClick={close}
          className={cn(
            "fixed inset-x-0 top-16 bottom-0 z-30 bg-background/70 backdrop-blur-sm transition-opacity duration-300 data-[state=closed]:pointer-events-none data-[state=closed]:opacity-0 motion-reduce:transition-none lg:hidden",
            drawerEase,
          )}
        />

        <div
          id={sidebarId}
          data-state={state}
          className={cn(
            "group/sidebar fixed top-16 bottom-0 left-0 z-40 flex w-72 max-w-[calc(100vw-3rem)] flex-col border-r border-border bg-card shadow-2xl shadow-elevation transition-[translate,visibility] duration-300 motion-reduce:transition-none max-lg:data-[state=closed]:invisible max-lg:data-[state=closed]:-translate-x-full lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:bg-card/40 lg:shadow-none",
            drawerEase,
          )}
        >
          <div className="hidden h-20 shrink-0 items-center px-6 lg:flex">
            {brand}
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-6 lg:pt-4">{nav}</div>
          <div className="border-t border-border p-4 transition-[opacity,translate] delay-200 duration-300 ease-out motion-reduce:transition-none max-lg:group-data-[state=closed]/sidebar:translate-y-2 max-lg:group-data-[state=closed]/sidebar:opacity-0 max-lg:group-data-[state=closed]/sidebar:delay-0">
            <ThemeToggle className="mb-4 w-full" />
            {account}
          </div>
        </div>

        <main inert={isOpen} className="min-w-0 flex-1 py-8 lg:py-12">
          <Container>{children}</Container>
          <BackToTopButton />
        </main>
      </div>
    </SidebarCloseContext>
  );
};
