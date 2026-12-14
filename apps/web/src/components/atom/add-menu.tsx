"use client";

import { useRef, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { CalendarClock, ImageIcon, Paperclip, Plus, Route, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** These start a message that the user finishes. */
const starters = [
  { label: "Set a deadline", icon: CalendarClock, text: "My deadline is " },
  { label: "Set a budget", icon: Wallet, text: "My budget is " },
  { label: "Change the plan", icon: Route, text: "Change of plan: " },
];

const itemStyle =
  "relative flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm outline-none select-none lg:h-10 [&_svg]:size-4 [&_svg]:text-muted-foreground [&_svg]:transition-[color,translate] [&_svg]:duration-200 data-highlighted:[&_svg]:text-primary motion-safe:data-highlighted:[&_svg]:translate-x-0.5";

/** The plus button next to the message box, with files and quick message starts. */
export function AddMenu({
  messageBox,
  onAddFiles,
  onStartMessage,
}: {
  messageBox: React.RefObject<HTMLTextAreaElement | null>;
  onAddFiles: (files: File[]) => void;
  onStartMessage: (text: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const goToMessageBox = useRef(false);
  /** Where the highlight is. It glides from one option to the next. */
  const [highlight, setHighlight] = useState({ top: 0, height: 0, isVisible: false });

  function moveHighlight(event: React.SyntheticEvent<HTMLElement>) {
    const { offsetTop, offsetHeight } = event.currentTarget;
    setHighlight({ top: offsetTop, height: offsetHeight, isVisible: true });
  }

  function hideHighlight() {
    setHighlight((current) => ({ ...current, isVisible: false }));
  }

  function addFiles(event: React.ChangeEvent<HTMLInputElement>) {
    onAddFiles([...(event.target.files ?? [])]);
    // Otherwise choosing the same file again would do nothing.
    event.target.value = "";
    messageBox.current?.focus();
  }

  const itemProps = { className: itemStyle, onMouseEnter: moveHighlight, onFocus: moveHighlight };

  return (
    <>
      <Menu.Root
        modal={false}
        onOpenChange={(isOpen) => {
          if (!isOpen) return;
          goToMessageBox.current = false;
          hideHighlight();
        }}
      >
        <Menu.Trigger
          render={
            <Button
              type="button"
              variant="ghost"
              aria-label="Add files and more"
              className="group/add size-11 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
            />
          }
        >
          <Plus
            aria-hidden="true"
            className="size-5 transition-transform duration-300 ease-out group-data-popup-open/add:rotate-45 motion-reduce:transition-none"
          />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={12} className="z-40">
            <Menu.Popup
              finalFocus={() => (goToMessageBox.current ? messageBox.current : true)}
              onMouseLeave={hideHighlight}
              className="relative w-60 origin-(--transform-origin) rounded-xl border bg-popover/90 p-1.5 text-popover-foreground shadow-2xl shadow-black/60 backdrop-blur-xl transition-[opacity,scale,translate] duration-250 ease-[cubic-bezier(0.2,0.9,0.3,1)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:-translate-y-2 data-[side=top]:data-starting-style:translate-y-2 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
            >
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-1.5 top-0 rounded-lg bg-foreground/10 transition-[translate,opacity] duration-250 ease-out motion-reduce:transition-none",
                  !highlight.isVisible && "opacity-0",
                )}
                style={{ translate: `0 ${highlight.top}px`, height: highlight.height }}
              />
              <Menu.Item {...itemProps} onClick={() => fileInput.current?.click()}>
                <Paperclip aria-hidden="true" />
                Add files
              </Menu.Item>
              <Menu.Item {...itemProps} onClick={() => photoInput.current?.click()}>
                <ImageIcon aria-hidden="true" />
                Add photos
              </Menu.Item>
              <Menu.Separator className="mx-2 my-1.5 h-px bg-border" />
              {starters.map(({ label, icon: Icon, text }) => (
                <Menu.Item
                  key={label}
                  {...itemProps}
                  onClick={() => {
                    goToMessageBox.current = true;
                    onStartMessage(text);
                  }}
                >
                  <Icon aria-hidden="true" />
                  {label}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <input ref={fileInput} type="file" multiple hidden aria-label="Files" onChange={addFiles} />
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Photos"
        onChange={addFiles}
      />
    </>
  );
}
