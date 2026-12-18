import b from "@/components/landing/buttons.module.css";
import { cn } from "@/lib/utils";
import s from "./auth.module.css";

/** The landing page's polished button, as wide as the form. `solid` is for the main step. */
export function AuthButton({
  look = "solid",
  className,
  ...props
}: React.ComponentProps<"button"> & { look?: "solid" | "glass" }) {
  return <button type="button" className={cn(b.btn, b[look], s.wide, className)} {...props} />;
}

/** The same look for a link. */
export const authButtonClass = cn(b.btn, b.solid, s.wide);
