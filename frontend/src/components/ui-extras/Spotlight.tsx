"use client";

import { useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Wrapper that makes a soft light follow the pointer (see `.spotlight` in globals.css).
 * Writes CSS variables straight to the DOM, so moving the mouse never re-renders React.
 */
export function Spotlight({ className, onPointerMove, ...props }: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className={cn("spotlight", className)}
      onPointerMove={(e) => {
        const el = ref.current;
        if (el) {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${e.clientX - r.left}px`);
          el.style.setProperty("--my", `${e.clientY - r.top}px`);
        }
        onPointerMove?.(e);
      }}
      {...props}
    />
  );
}
