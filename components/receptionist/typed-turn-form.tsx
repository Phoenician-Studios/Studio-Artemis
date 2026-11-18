"use client";

import { PaperAirplaneIcon } from "@heroicons/react/24/outline";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maxUtteranceLength } from "@/lib/validation/receptionist";

type TypedTurnFormProps = {
  disabled: boolean;
  onSend: (message: string) => void;
};

/** Talking to the receptionist by keyboard, when speech isn't available. */
export const TypedTurnForm = ({ disabled, onSend }: TypedTurnFormProps) => {
  const inputId = useId();
  const [message, setMessage] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || !message.trim()) return;
    onSend(message);
    setMessage("");
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <Label htmlFor={inputId}>Your message</Label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          value={message}
          maxLength={maxUtteranceLength}
          autoComplete="off"
          placeholder="Ask about services or book a call"
          onChange={(event) => setMessage(event.target.value)}
        />
        <Button type="submit" disabled={disabled || !message.trim()}>
          <PaperAirplaneIcon aria-hidden="true" />
          Send
        </Button>
      </div>
    </form>
  );
};
