"use client";
import React from "react";

interface LoadingSpinnerProps {
  size?: "small" | "medium" | "large";
  text?: string;
  fullScreen?: boolean;
}

export default function LoadingSpinner({ size = "medium", text = "", fullScreen = false }: LoadingSpinnerProps) {
  const sizeClasses: Record<string, string> = {
    small: "w-8 h-8 border-4",
    medium: "w-12 h-12 border-4",
    large: "w-16 h-16 border-4",
  };

  // Do NOT rely on the document body background while loading: the task
  // details background (the decorative gradient and glow) is applied to the
  // `.login-hero` element which is only rendered when the page content is
  // mounted. When we show a fullscreen loader before the page mounts we need
  // to render that same background so the loading screen matches the final
  // page (as in your second screenshot). For fullscreen mode we render a
  // full-viewport container that includes `.login-hero` and centers the
  // spinner inside it. For inline usage we keep a compact glass/card spinner.
  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 pointer-events-auto">
        <div className="login-hero w-full h-full flex items-center justify-center">
          {/* Removed the dark glass/card so only the spinner appears on the decorative background */}
          <div className="flex flex-col items-center gap-4">
            <div
              className={`rounded-full border-t-transparent border-white/30 border-solid animate-spin ${sizeClasses[size]}`}
              style={{ borderStyle: "solid", borderColor: "rgba(255,255,255,0.12)", borderTopColor: "rgba(255,255,255,0.85)" }}
            />
            {text ? <div className="text-sm text-gray-300">{text}</div> : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center" aria-live="polite" aria-busy="true">
      {/* Compact spinner without the dark background box */}
      <div className="flex flex-col items-center gap-2">
        <div
          className={`rounded-full border-t-transparent border-white/30 border-solid animate-spin ${sizeClasses[size]}`}
          style={{ borderStyle: "solid", borderColor: "rgba(255,255,255,0.12)", borderTopColor: "rgba(255,255,255,0.85)" }}
        />
        {text ? <div className="text-sm text-gray-300">{text}</div> : null}
      </div>
    </div>
  );
}
