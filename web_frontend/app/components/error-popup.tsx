"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

interface ErrorPopupProps {
  isOpen: boolean;
  onClose: () => void;
  message: string;
  title?: string;
}

export default function ErrorPopup({ isOpen, onClose, message, title = "Invalid Input" }: ErrorPopupProps) {
  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      // Prevent body scroll when popup is open
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Backdrop with blur */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Popup container with glassmorphism */}
      <div
        className="relative w-full max-w-md animate-in fade-in zoom-in-95 duration-200"
        style={{
          animation: "slideUp 0.3s ease-out",
        }}
      >
        {/* Decorative gradient glow behind popup */}
        <div
          aria-hidden
          className="absolute -inset-1 rounded-3xl opacity-50 blur-xl"
          style={{
            background:
              "radial-gradient(circle at 50% 0%, rgba(239, 68, 68, 0.4), rgba(220, 38, 38, 0.3) 40%, transparent 70%)",
          }}
        />

        {/* Main popup card */}
        <div className="relative rounded-3xl border border-red-500/30 bg-gradient-to-br from-gray-900/95 via-gray-800/95 to-gray-900/95 backdrop-blur-xl shadow-2xl">
          {/* Grass/wave effect at top */}
          <div
            aria-hidden
            className="absolute top-0 left-0 right-0 h-32 overflow-hidden rounded-t-3xl pointer-events-none opacity-30"
          >
            <svg
              className="absolute top-0 w-full"
              viewBox="0 0 1200 120"
              preserveAspectRatio="none"
              style={{ height: "120px" }}
            >
              <defs>
                <linearGradient id="errorGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.2" />
                  <stop offset="50%" stopColor="#dc2626" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#b91c1c" stopOpacity="0.2" />
                </linearGradient>
              </defs>
              <path
                d="M0,60 C150,90 250,30 400,60 C550,90 650,30 800,60 C950,90 1050,30 1200,60 L1200,0 L0,0 Z"
                fill="url(#errorGradient)"
                opacity="0.8"
              />
              <path
                d="M0,40 C200,70 300,10 500,40 C700,70 800,10 1000,40 C1100,60 1150,30 1200,40 L1200,0 L0,0 Z"
                fill="url(#errorGradient)"
                opacity="0.5"
              />
            </svg>
          </div>

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-white" />
          </button>

          {/* Content */}
          <div className="relative px-6 pt-16 pb-6">
            {/* Error icon */}
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-red-500/20 border-2 border-red-500/40 flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-red-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
            </div>

            {/* Title */}
            <h3 className="text-2xl font-bold text-center text-white mb-3">
              {title}
            </h3>

            {/* Message with glassmorphism box */}
            <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-4 mb-6">
              <p className="text-center text-gray-300 leading-relaxed">
                {message}
              </p>
            </div>

            {/* Action button */}
            <button
              onClick={onClose}
              className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white font-semibold shadow-lg shadow-red-500/30 transition-all duration-200 hover:shadow-red-500/50 hover:scale-[1.02]"
            >
              Got it
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </div>
  );
}
