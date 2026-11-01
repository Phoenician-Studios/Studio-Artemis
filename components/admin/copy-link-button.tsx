"use client";

import { CheckIcon, ClipboardDocumentIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type CopyState = "idle" | "copied" | "failed";

export const CopyLinkButton = ({ url }: { url: string }) => {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  // Browsers can refuse clipboard access (permissions, insecure origins).
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  const isCopied = copyState === "copied";
  const Icon = isCopied ? CheckIcon : ClipboardDocumentIcon;

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" onClick={copy}>
        <Icon aria-hidden />
        {isCopied ? "Copied" : "Copy link"}
      </Button>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {copyState === "failed" &&
          "Your browser blocked the clipboard. Copy the link by hand."}
      </p>
    </div>
  );
};
