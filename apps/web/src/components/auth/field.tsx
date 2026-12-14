"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { passwordStrength } from "@/lib/auth";
import { cn } from "@/lib/utils";

type FieldProps = Omit<React.ComponentProps<"input">, "id"> & {
  label: string;
  error?: string | null;
  hint?: React.ReactNode;
  /** Something on the right of the label, such as "Forgot password?". */
  aside?: React.ReactNode;
};

/** A labelled input with its hint and its problem, both read out by screen readers. */
export function Field({ label, error, hint, aside, className, ...props }: FieldProps) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1.5 text-left">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {aside}
      </div>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
        className={cn("h-11 rounded-xl bg-background/40 px-3.5 text-base md:text-[15px]", className)}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive animate-rise">
          {error}
        </p>
      )}
    </div>
  );
}

const strengthWords = ["Too short", "Weak", "Okay", "Good", "Strong"];

/** A password box with a show/hide button and, for new passwords, a strength bar. */
export function PasswordField({
  showStrength,
  value,
  ...props
}: Omit<FieldProps, "type"> & { showStrength?: boolean; value: string }) {
  const [isVisible, setIsVisible] = useState(false);
  const strength = passwordStrength(value);
  return (
    <div className="relative">
      <Field
        type={isVisible ? "text" : "password"}
        value={value}
        className="pr-12"
        hint={
          showStrength && value ? (
            <span className="flex items-center gap-2">
              <span className="flex flex-1 gap-1" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1 flex-1 rounded-full bg-foreground/10 transition-colors duration-300",
                      i < strength && (strength <= 1 ? "bg-destructive" : strength === 2 ? "bg-chart-2" : "bg-chart-3"),
                    )}
                  />
                ))}
              </span>
              <span>{strengthWords[strength]}</span>
            </span>
          ) : (
            props.hint
          )
        }
        {...props}
      />
      <button
        type="button"
        onClick={() => setIsVisible(!isVisible)}
        aria-label={isVisible ? "Hide password" : "Show password"}
        aria-pressed={isVisible}
        className="absolute top-[1.95rem] right-1.5 grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {isVisible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

/** Six boxes for a code. Pasting the whole code fills all of them. */
export function CodeField({
  value,
  onChange,
  error,
  label = "Code",
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  label?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [isFocused, setIsFocused] = useState(false);
  const digits = value.padEnd(6, " ").slice(0, 6).split("");
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          maxLength={6}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
        />
        <div className="grid grid-cols-6 gap-2" aria-hidden="true">
          {digits.map((digit, i) => {
            const isCurrent = i === Math.min(value.length, 5);
            return (
              <span
                key={i}
                className={cn(
                  "grid h-13 place-items-center rounded-xl border bg-background/40 text-xl font-medium tabular-nums transition-[border-color,box-shadow,transform] duration-200",
                  digit.trim() && "border-foreground/30",
                  isCurrent && isFocused && "border-ring ring-3 ring-ring/40",
                  error && "border-destructive/70",
                )}
                style={digit.trim() ? { animation: "rise-in 0.3s cubic-bezier(0.16,1,0.3,1)" } : undefined}
              >
                {digit.trim()}
              </span>
            );
          })}
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive animate-rise">
          {error}
        </p>
      )}
    </div>
  );
}
