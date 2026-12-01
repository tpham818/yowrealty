"use client";

import { Loader2Icon } from "lucide-react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SubmitButtonProps extends Omit<
  React.ComponentProps<typeof Button>,
  "type"
> {
  pendingLabel?: string;
}

/**
 * Submit button with a pending state derived from the enclosing form.
 * `useFormStatus` only works in a child component, hence this wrapper.
 */
export function SubmitButton({
  children,
  pendingLabel,
  disabled,
  className,
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      className={cn("min-h-9", className)}
      {...props}
    >
      {pending ? (
        <>
          <Loader2Icon
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
          {pendingLabel ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
