"use client";

import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import type { KeyboardEvent } from "react";
import { setTheme, useTheme } from "@/components/theme/theme-store";
import { themes, type Theme } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

const optionLabel: Record<Theme, string> = { light: "Light", dark: "Dark" };

const optionIcon: Record<Theme, typeof SunIcon> = {
  light: SunIcon,
  dark: MoonIcon,
};

// Styled from <html data-theme> rather than React state, so the server HTML
// already shows the visitor's saved theme before hydration.
const checkedOptionClass: Record<Theme, string> = {
  light: "light:text-foreground",
  dark: "dark:text-foreground",
};

const arrowSteps: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};

const nextTheme = (key: string, current: Theme): Theme | null => {
  const step = arrowSteps[key];
  if (step !== undefined) {
    const index =
      (themes.indexOf(current) + step + themes.length) % themes.length;
    return themes[index] ?? null;
  }
  if (key === "Home") return themes[0];
  if (key === "End") return themes[themes.length - 1] ?? null;
  return null;
};

type ThemeToggleProps = {
  /** Shows only the icons; the option names stay for screen readers. */
  iconOnly?: boolean;
  className?: string;
};

/**
 * A radiogroup named "Theme" with Light and Dark, as a native radio group
 * behaves: one tab stop (the checked option), arrow keys move and select with
 * wrapping, Home and End jump. A thumb slides under the checked option.
 */
export const ThemeToggle = ({
  iconOnly = false,
  className,
}: ThemeToggleProps) => {
  const theme = useTheme();

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTheme(event.key, theme);
    if (!next) return;
    event.preventDefault();
    setTheme(next);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[data-theme-option="${next}"]`)
      ?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      onKeyDown={handleKeyDown}
      className={cn(
        "relative isolate inline-grid shrink-0 grid-cols-2 rounded-full border border-border bg-card p-1",
        className,
      )}
    >
      <span
        aria-hidden="true"
        data-theme-thumb=""
        className="absolute inset-y-1 left-1 -z-10 w-[calc(50%-0.25rem)] translate-x-full rounded-full bg-secondary ring-1 ring-input transition-transform duration-200 ease-settle motion-reduce:transition-none light:translate-x-0"
      />
      {themes.map((value) => {
        const Icon = optionIcon[value];
        const isChecked = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={isChecked}
            tabIndex={isChecked ? 0 : -1}
            data-theme-option={value}
            onClick={() => setTheme(value)}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              iconOnly
                ? "size-9 pointer-coarse:size-11"
                : "h-9 px-3 pointer-coarse:h-11",
              checkedOptionClass[value],
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
            <span className={cn(iconOnly && "sr-only")}>
              {optionLabel[value]}
            </span>
          </button>
        );
      })}
    </div>
  );
};
