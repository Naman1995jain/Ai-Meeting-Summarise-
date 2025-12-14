"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useState, useEffect } from "react";

interface DislikeFeedbackPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (feedback: string | null) => void;
}

export default function DislikeFeedbackPopup({
  isOpen,
  onClose,
  onSubmit,
}: DislikeFeedbackPopupProps) {
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (isOpen) setFeedback("");
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = () => {
    onSubmit(feedback.trim() || null);
    onClose();
  };

  const handleClose = () => {
    onSubmit(null);
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) handleClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-lg mx-4">
        <div className="relative bg-gradient-to-br from-[#1a1d2e]/90 to-[#16213e]/90 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />

          {/* Close button */}
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/5 hover:bg-white/10 transition-all duration-200 z-10"
            aria-label="Close"
          >
            <X size={20} className="text-white/70" />
          </button>

          <div className="relative p-8">
            <h2
              id="feedback-title"
              className="text-2xl font-bold text-white mb-2"
            >
              Submit Feedback
            </h2>

            <p className="text-white/60 text-sm mb-6">
              Please provide details: (optional)
            </p>

            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Not understood the context properly."
              className="w-full h-32 px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-white/40 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 backdrop-blur-md"
            />

            <p className="text-white/50 text-xs mt-4 mb-6">
              Submitting this report will send the entire current conversation
              to App for future improvements to our model.{" "}
              <Link
                href="/privacy-policy"
                className="text-blue-400 hover:text-blue-300 underline"
              >
                Learn More
              </Link>
            </p>

            {/* === FIGMA PERFECT BLACK BUTTON === */}
            <button
              onClick={handleSubmit}
              className="relative w-full py-[18px] px-[10px] rounded-full font-semibold text-white text-lg transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] overflow-hidden"
              style={{
                background: "#000000",
                borderRadius: "999px",
                boxShadow: `
                  inset 0 4px 6px rgba(255,255,255,0.12),
                  inset 0 -8px 14px rgba(139,92,246,0.55),
                  inset 8px 0 12px rgba(139,92,246,0.45)
                `,
              }}
            >
              Submit Feedback

              {/* Inner violet glow - stronger and larger */}
              <span
                className="absolute inset-0 rounded-full pointer-events-none"
                style={{
                  background:
                    "radial-gradient(circle at 25% 100%, rgba(139,92,246,0.45) 0%, rgba(0,0,0,0.8) 75%)",
                  mixBlendMode: "soft-light",
                  opacity: 1,
                }}
              />

              {/* Gentle top white highlight */}
              <span
                className="absolute inset-x-0 top-0 h-[35%] rounded-t-full pointer-events-none"
                style={{
                  background:
                    "linear-gradient(to bottom, rgba(255,255,255,0.12), transparent)",
                }}
              />
            </button>

          </div>

          <div className="px-8 pb-6 text-center">
            <p className="text-white/40 text-xs">
              AI can make mistakes, so double-check it
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
