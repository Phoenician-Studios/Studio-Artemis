"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type LeaveGuard = {
  hasUnsavedWork: boolean;
  setHasUnsavedWork: (hasUnsavedWork: boolean) => void;
};

// Outside a provider nothing is guarded, so the links work as plain links.
const LeaveGuardContext = createContext<LeaveGuard>({
  hasUnsavedWork: false,
  setHasUnsavedWork: () => {},
});

export const LeaveGuardProvider = ({ children }: { children: ReactNode }) => {
  const [hasUnsavedWork, setHasUnsavedWork] = useState(false);
  const guard = useMemo(
    () => ({ hasUnsavedWork, setHasUnsavedWork }),
    [hasUnsavedWork],
  );

  return <LeaveGuardContext value={guard}>{children}</LeaveGuardContext>;
};

const warnBeforeUnload = (event: Event) => event.preventDefault();

// Guards in-app links through the provider, and closing or reloading the tab
// through the browser's own prompt.
export const useLeaveGuard = (hasUnsavedWork: boolean) => {
  const { setHasUnsavedWork } = useContext(LeaveGuardContext);

  useEffect(() => {
    if (!hasUnsavedWork) return;
    setHasUnsavedWork(true);
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      setHasUnsavedWork(false);
    };
  }, [hasUnsavedWork, setHasUnsavedWork]);
};

// A modified click opens a new tab, which loses nothing here.
const opensElsewhere = (event: MouseEvent) =>
  event.button !== 0 ||
  event.metaKey ||
  event.ctrlKey ||
  event.shiftKey ||
  event.altKey;

type LeaveGuardLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
};

export const LeaveGuardLink = ({
  href,
  className,
  children,
}: LeaveGuardLinkProps) => {
  const { hasUnsavedWork } = useContext(LeaveGuardContext);
  const [isConfirming, setIsConfirming] = useState(false);
  const router = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!hasUnsavedWork || opensElsewhere(event)) return;
    event.preventDefault();
    setIsConfirming(true);
  };

  // Cache Components keeps this page's state after navigating away, so the
  // warning must close first or it greets the visitor when they come back.
  const leave = () => {
    setIsConfirming(false);
    router.push(href);
  };

  return (
    <>
      <Link href={href} className={className} onClick={handleClick}>
        {children}
      </Link>
      <Dialog open={isConfirming} onOpenChange={setIsConfirming}>
        <DialogContent role="alertdialog" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Leave before sending?</DialogTitle>
            <DialogDescription>
              Your answers stay saved in this tab, so you can come back and
              finish later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep editing</Button>
            </DialogClose>
            <Button onClick={leave}>Leave</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
