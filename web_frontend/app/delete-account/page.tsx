"use client";

import React, { useState, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Loader2, ArrowLeft } from "lucide-react";
import LoginPopup from "../components/login-popup";

export default function DeleteAccountPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>("");
  const [customReason, setCustomReason] = useState<string>("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deleteReasons = [
    "Not using the app anymore",
    "Found an alternative",
    "Privacy concerns", 
    "Technical issues / Bugs",
    "Missing features"
  ];

  // Detect mobile
  useEffect(() => {
    const checkMobile = () => {
      if (typeof window === "undefined") return;
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Auto-open login popup or redirect to signin
  useEffect(() => {
    if (status === "unauthenticated") {
      if (isMobile && typeof window !== "undefined") {
        try { sessionStorage.setItem('authFromDeleteAccount', '1'); } catch (e) {}
        router.push('/signin?redirect=' + encodeURIComponent(window.location.pathname));
      } else {
        setIsLoginOpen(true);
      }
    }
  }, [status, isMobile, router]);

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      router.back();
    } else {
      router.push('/');
    }
  };

  const handleDeleteAccount = async () => {
    if (!selectedReason && !customReason.trim()) {
      setError("Please select a reason or provide custom feedback");
      return;
    }

    setIsDeleting(true);
    setError(null);

    try {
      const deleteReason = customReason.trim() || selectedReason;
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/account/delete`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(session as any)?.accessToken}`,
        },
        body: JSON.stringify({ delete_reason: deleteReason }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.detail || `Failed to delete account (${response.status})`);
      }

      // Account deleted successfully - sign out and redirect
      await signOut({ callbackUrl: '/' });
      
    } catch (err: any) {
      setError(err.message || "Failed to delete account. Please try again.");
      setIsDeleting(false);
    }
  };

  const handleLoginSuccess = () => {
    setIsLoginOpen(false);
    router.refresh();
  };

  return (  
    <>
      {status === "authenticated" ? (
        // add top padding so content doesn't go under a fixed navbar and make layout responsive
        <div
          className="login-hero pt-24 md:pt-28 lg:pt-32 min-h-screen"
          // mobile-only inline background + color to match app design in the screenshot
          style={isMobile ? {
            background: 'linear-gradient(180deg, #2d7bff 0%, rgba(8,16,26,0.9) 45%, #000 100%)',
            color: '#fff',
            minHeight: '100vh',
            paddingTop: 18,
          } : undefined}
        >
          <div className="delete-account-container max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
            <div className="delete-account-content w-full">
              {/* Mobile top bar with back button + centered title (only on mobile) */}
              {isMobile ? (
                <div
                  className="top-bar"
                  style={{
                    position: 'fixed',
                    top: 12,
                    left: 12,
                    right: 12,
                    zIndex: 40,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    pointerEvents: 'none',
                  }}
                >
                  <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, pointerEvents: 'auto' }}>
                    <div style={{ marginLeft: 4 }}>
                      <button
                        onClick={handleBack}
                        aria-label="Back"
                        className="top-bar__back-btn"
                        style={{
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid rgba(255,255,255,0.06)',
                          width: 40,
                          height: 40,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: 9999,
                        }}
                      >
                        <ArrowLeft size={18} color="#fff" />
                      </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <h1
                        className="delete-account-title"
                        style={{
                          margin: 0,
                          color: '#fff',
                          fontSize: 20,
                          fontWeight: 600,
                          lineHeight: '120%',
                          width: 151,
                          height: 24,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginLeft: 50,
                          fontFamily: 'Plus Jakarta Sans, Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
                        }}
                      >
                        Delete Account
                      </h1>
                    </div>
                  </div>
                </div>
              ) : (
                <h1 className="delete-account-title">Delete Account</h1>
              )}
              
              <p className="delete-account-warning-text" style={isMobile ? { color: 'rgba(255,255,255,0.92)', fontSize: 15, marginTop: 54, lineHeight: 1.45 } : {}}>
                Deleting your account is permanent and cannot be undone. All your data will be removed.
              </p>

              <div className="delete-account-form w-full">
                <h3 className="delete-account-section-title">
                  Please tell us why you're leaving (optional):
                </h3>
                
                <div className="delete-account-reasons flex flex-col gap-4 mt-4">
                  {deleteReasons.map((reason) => (
                    <label key={reason} className="delete-account-reason-option flex items-center gap-3">
                      <input
                        type="radio"
                        name="deleteReason"
                        value={reason}
                        checked={selectedReason === reason}
                        onChange={(e) => {
                          setSelectedReason(e.target.value);
                          setCustomReason(""); // Clear custom reason when selecting predefined
                        }}
                        className="delete-account-radio"
                        style={isMobile ? { width: 20, height: 20, accentColor: '#fff' } : { width: 16, height: 16 }}
                      />
                      <span className="delete-account-reason-text text-sm md:text-base" style={isMobile ? { color: '#fff', fontSize: 17 } : {}}>{reason}</span>
                    </label>
                  ))}
                </div>

                <div className="delete-account-custom-reason mt-4">
                  {isMobile ? (
                    <textarea
                      className="delete-account-textarea w-full"
                      placeholder="Some other issue"
                      value={customReason}
                      onChange={(e) => {
                        setCustomReason(e.target.value);
                        if (e.target.value.trim()) {
                          setSelectedReason(""); // Clear radio selection when typing custom reason
                        }
                      }}
                      maxLength={500}   
                      style={{
                        width: '100%',
                        minHeight: 100,
                        borderRadius: 14,
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        color: '#fff',
                        padding: '14px',
                        resize: 'vertical',
                        fontSize: 15,
                        outline: 'none',
                      }}
                    />
                  ) : (
                    <input
                      type="text"
                      className="delete-account-textarea w-full rounded-md bg-transparent border border-gray-700 py-3 px-4 placeholder:text-gray-400"
                      placeholder="Some other issue"
                      value={customReason}
                      onChange={(e) => {
                        setCustomReason(e.target.value);
                        if (e.target.value.trim()) {
                          setSelectedReason(""); // Clear radio selection when typing custom reason
                        }
                      }}
                      maxLength={500}
                    />
                  )}
                </div>

                {error && (
                  <div className="delete-account-error">
                    {error}
                  </div>
                )}

                <div className="delete-account-actions mt-6">
                  <button
                    className="delete-account-btn bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-6 rounded-full w-full sm:w-auto"
                    onClick={handleDeleteAccount}
                    disabled={isDeleting}
                    style={isMobile ? {
                      background: 'linear-gradient(180deg,#ff5a5a,#e03131)',
                      paddingTop: 16,
                      paddingBottom: 16,
                      paddingLeft: 20,
                      paddingRight: 20,
                      fontSize: 18,
                      borderRadius: 40,
                      boxShadow: isDeleting ? '0 12px 30px rgba(224,50,50,0.35), 0 0 24px rgba(62,75,255,0.45)' : '0 10px 24px rgba(224,50,50,0.25), 0 0 20px rgba(62,75,255,0.35)'
                    } : (isDeleting ? { boxShadow: '0 6px 20px rgba(220, 38, 38, 0.3)' } : undefined)}
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 className="animate-spin inline-block mr-2" size={18} />
                        Deleting...
                      </>
                    ) : (
                      "Delete My Account"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="login-hero pt-24 md:pt-28 lg:pt-32 min-h-screen">
          <div className="site-inner feedback-center px-4 sm:px-6 lg:px-8">
            <div style={{ maxWidth: 900, width: "100%" }}>
              <h2 className="text-3xl sm:text-4xl font-roboto-serif mb-5">Delete Account</h2>
              <p className="text-gray-400 mb-6">
                You need to sign in to delete your account.
              </p>
              <div>
                <button
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
                      try { sessionStorage.setItem('authFromDeleteAccount', '1'); } catch (e) {}
                      router.push('/signin?redirect=' + encodeURIComponent(window.location.pathname));
                    } else {
                      setIsLoginOpen(true);
                    }
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-full w-full sm:w-auto"
                >
                  Sign in
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!isMobile && (
        <LoginPopup 
          isOpen={isLoginOpen} 
          onClose={() => setIsLoginOpen(false)} 
          onSuccess={handleLoginSuccess} 
        />
      )}
    </>
  );
}
