"use client";

import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";
import { useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type">;

// The toggle keeps one label and reports its state through aria-pressed, the
// pattern screen readers announce best for show/hide buttons.
export const PasswordInput = ({ className, ...props }: PasswordInputProps) => {
  const [isVisible, setIsVisible] = useState(false);
  const VisibilityIcon = isVisible ? EyeSlashIcon : EyeIcon;

  return (
    <div className="relative">
      <Input
        {...props}
        type={isVisible ? "text" : "password"}
        className={cn("pr-14", className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Show password"
        aria-pressed={isVisible}
        onClick={() => setIsVisible((visible) => !visible)}
        className="absolute top-1/2 right-1.5 size-11 -translate-y-1/2 text-muted-foreground hover:text-foreground"
      >
        <VisibilityIcon aria-hidden />
      </Button>
    </div>
  );
};
