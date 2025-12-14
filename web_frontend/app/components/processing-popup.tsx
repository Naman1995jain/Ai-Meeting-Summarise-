"use client";

import { useEffect, useState } from "react";

interface ProcessingPopupProps {
  isOpen: boolean;
}

export default function ProcessingPopup({ isOpen }: ProcessingPopupProps) {
  const [progress, setProgress] = useState(0);
  const [isDesktop, setIsDesktop] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setProgress(0);

      const interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) return prev;
          return prev + 10;
        });
      }, 300);

      return () => {
        clearInterval(interval);
      };
    }
  }, [isOpen]);

  // Track desktop vs mobile for exact positioning from Figma
  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // No extra positioning or "Wait outside" button required — simplified for clarity.

  if (!isOpen) return null;

  return (
    <div className="processing-overlay">
      <div className="flex flex-col items-center justify-center gap-8 w-full max-w-full mx-auto px-4">
        {/* Main processing card */}
        <div className="processing-card w-full">
          <div className="processing-card-inner">
            <h3 className="processing-card-title">Crafting your smart summary…</h3>
            <div className="processing-card-bar-wrap">
              <div className="processing-card-bar" style={{ width: `${Math.max(6, progress)}%` }} />
            </div>
            <p className="processing-card-sub">This may take a few moments</p>
          </div>
        </div>

        {/* Removed "Wait outside" CTA and related positioning — purely show processing card */}
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
