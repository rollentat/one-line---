import React, { useEffect, useRef } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { cn } from "../lib/utils";

interface KatexProps {
  math: string;
  block?: boolean;
  className?: string;
}

export function Katex({ math, block = false, className }: KatexProps) {
  const containerRef = useRef<HTMLSpanElement | HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      try {
        katex.render(math, containerRef.current, {
          displayMode: block,
          throwOnError: false,
          output: "html",
          strict: false,
        });
      } catch (e) {
        console.error("KaTeX rendering error:", e);
      }
    }
  }, [math, block]);

  const Component = block ? "div" : "span";

  return (
    <Component
      ref={containerRef as any}
      className={cn("katex-container", className)}
    />
  );
}
