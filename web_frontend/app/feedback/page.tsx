"use client";

import React, { useState, useEffect } from "react";
import LoginPopup from "../components/login-popup";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export default function FeedbackPage() {
  const { status } = useSession();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isJustSigned, setIsJustSigned] = useState(false);
  const router = useRouter();

  const handleBack = () => {
    // If the user just signed in from this feedback flow, send them to home instead
    const fromFeedback = (typeof window !== 'undefined') && (sessionStorage.getItem('authFromFeedback') === '1');

    if (isJustSigned || fromFeedback) {
      // clear the marker so this behavior only happens once
      if (typeof window !== 'undefined') sessionStorage.removeItem('authFromFeedback');
      setIsJustSigned(false);
      router.push('/');
      return;
    }

    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      router.back();
    } else {
      router.push('/');
    }
  };

  // Detect mobile (client-side) and update on resize
  useEffect(() => {
    const checkMobile = () => {
      if (typeof window === "undefined") return;
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Auto-open the login popup (desktop) OR redirect to mobile signin page
  useEffect(() => {
    if (status === "unauthenticated") {
      if (isMobile && typeof window !== "undefined") {
        // mark that signin originated from feedback so we can change back behavior after sign-in
        try { sessionStorage.setItem('authFromFeedback', '1'); } catch (e) {}
        router.push('/signin?redirect=' + encodeURIComponent(window.location.pathname));
      } else {
        // Only show login popup if we're not coming from another page's authentication flow
        const comingFromMainPage = (typeof window !== 'undefined') && 
          (sessionStorage.getItem('postLoginRedirect') === '/feedback');
        
        if (!comingFromMainPage) {
          setIsLoginOpen(true);
        }
      }
    }
  }, [status, isMobile, router]);

  const handleLoginSuccess = () => {
    setIsLoginOpen(false);
    // Refresh so `useSession` updates and the form becomes visible
    router.refresh();
  };

  return (
    <>
      {status === "authenticated" ? (
        <div className="feedback-page-wrapper">
          <div className="feedback-page-header">
            <button className="feedback-back-btn" onClick={handleBack} aria-label="Back to Home">
              <ArrowLeft size={20} />
            </button>
            <h1 className="feedback-page-title">Feedback</h1>
          </div>

          <div className="feedback-page-content">
            <div className="feedback-form-container">
              <h2 className="desktop-feedback-title" style={{ display: 'none' }}>Feedback</h2>
              <FeedbackForm />
            </div>
          </div>
        </div>
      ) : (
        <div className="login-hero min-h-screen">
          <div className="site-inner feedback-center">
            <div style={{ maxWidth: 900, width: "100%" }}>
              <h2 className="text-4xl font-roboto-serif mb-5">Feedback</h2>
              <p className="text-gray-400 mb-6">
                You need to sign in to submit feedback. Use the popup to sign in with email/OTP.
              </p>
              <div>
                <button
                  onClick={() => {
                      // If mobile, go to the dedicated mobile signin page; otherwise open popup
                      if (typeof window !== 'undefined' && window.innerWidth <= 768) {
                        try { sessionStorage.setItem('authFromFeedback', '1'); } catch (e) {}
                        router.push('/signin?redirect=' + encodeURIComponent(window.location.pathname));
                      } else {
                        setIsLoginOpen(true);
                      }
                    }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-full"
                >
                  Sign in
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Only render the popup for non-mobile (web) views; mobile users use the /signin page */}
      {!isMobile && (
        <LoginPopup isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} onSuccess={() => {
          // When user signs in via popup, mark that they just signed here so back button goes home
          setIsJustSigned(true);
          handleLoginSuccess();
        }} />
      )}
    </>
  );
}

function FeedbackForm() {
  const { data: session } = useSession();
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const MAX_WORDS = 300;

  const countWords = (text: string) => {
    return (text || "").trim().split(/\s+/).filter(Boolean).length;
  };

  const trimToMaxWords = (text: string) => {
    const words = (text || "").trim().split(/\s+/).filter(Boolean);
    if (words.length <= MAX_WORDS) return words.join(" ");
    return words.slice(0, MAX_WORDS).join(" ");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return setMessage("Please enter feedback before submitting.");
    if (!(session as any)?.accessToken) return setMessage("You must be signed in to submit feedback.");

    setIsSubmitting(true);
    setMessage(null);
    setShowSuccess(false);
    try {
      const safeComment = trimToMaxWords(comment.trim());
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/feedback/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(session as any).accessToken}`,
        },
        body: JSON.stringify({ comment: safeComment }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMessage(data?.detail?.message || `Submit failed (${res.status})`);
      } else {
        setShowSuccess(true);
        setMessage("Feedback submitted, we appreciate it!");
        setComment("");
        // Hide success message after 3 seconds
        setTimeout(() => {
          setShowSuccess(false);
          setMessage(null);
        }, 3000);
      }
    } catch (err) {
      setMessage("Network error while submitting feedback.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const wordCount = countWords(comment);
  const isAtMax = wordCount >= MAX_WORDS;

  return (
    <>
      <div className="feedback-panel">
        <form id="feedbackForm" onSubmit={submit}>
          <textarea
            className="feedback-textarea"
            placeholder={`Got feedback? Tell us...)`}
            value={comment}
            onKeyDown={(e) => {
              // Block typing when at word limit, but allow deletions and navigation
              const currentWordCount = countWords(comment);
              
              // Allow navigation and deletion keys always
              const allowedKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab', 'Escape', 'Enter'];
              const isModifier = e.metaKey || e.ctrlKey || e.altKey;
              
              // If at limit and trying to type a printable character (not a control key or modifier combo)
              if (currentWordCount >= MAX_WORDS && !allowedKeys.includes(e.key) && !isModifier) {
                // Check if there's selected text - if so, allow typing (it will replace the selection)
                const textarea = e.currentTarget;
                const hasSelection = textarea.selectionStart !== textarea.selectionEnd;
                
                if (!hasSelection) {
                  // No selection, block the keystroke
                  e.preventDefault();
                  // Show brief message
                  setMessage(`Feedback limited to ${MAX_WORDS} words.`);
                  setTimeout(() => setMessage(null), 2000);
                }
              }
            }}
            onChange={(e) => {
              // Always trim to max words, regardless of how the change occurred
              const val = e.target.value;
              const valWordCount = countWords(val);
              
              if (valWordCount > MAX_WORDS) {
                // Exceeds limit - trim it down
                const trimmed = trimToMaxWords(val);
                setComment(trimmed);
                setMessage(`Feedback limited to ${MAX_WORDS} words.`);
                setTimeout(() => setMessage(null), 2500);
              } else if (valWordCount === MAX_WORDS) {
                // Exactly at limit - trim trailing spaces
                const trimmed = trimToMaxWords(val);
                setComment(trimmed);
                setMessage(null);
              } else {
                // Under limit - accept as is
                setComment(val);
                setMessage(null);
              }
            }}
            onPaste={(e) => {
              // Handle paste: trim pasted text so total words do not exceed MAX_WORDS
              e.preventDefault();
              const paste = (e.clipboardData && e.clipboardData.getData('text')) || '';
              const existing = (comment || '').trim();
              const existingWords = existing ? existing.split(/\s+/).filter(Boolean) : [];
              const pasteWords = (paste || '').trim().split(/\s+/).filter(Boolean);
              const allowed = Math.max(0, MAX_WORDS - existingWords.length);
              const toInsert = pasteWords.slice(0, allowed).join(' ');
              const newText = [existing, toInsert].filter(Boolean).join(existing ? ' ' : '');
              setComment(newText);
              if (pasteWords.length > allowed) {
                setMessage(`Feedback limited to ${MAX_WORDS} words.`);
                setTimeout(() => setMessage(null), 2500);
              } else {
                setMessage(null);
              }
            }}
            rows={10}
          />
       
        </form>
      </div>

      <div className="feedback-actions">
        <button 
          form="feedbackForm" 
          type="submit" 
          className="feedback-submit" 
          disabled={isSubmitting || !comment.trim()}
        >
          {isSubmitting ? "Sending..." : "Submit"}
        </button>
      </div>

      {showSuccess && (
        <div className="feedback-success-banner">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="10" cy="10" r="10" fill="#22c55e"/>
            <path d="M6 10l3 3 5-6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>Feedback submitted, we appreciate it!</span>
        </div>
      )}

      {message && !showSuccess && <div className="feedback-error-message">{message}</div>}
    </>
  );
}
