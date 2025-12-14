"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { toast, Toaster } from "react-hot-toast";

interface LoginResponse {
  status: boolean;
  status_code: number;
  message: string;
  data: {
    user_id?: string;
    otp?: string;
    token?: string;
  };
}

interface ErrorResponse {
  detail: {
    status: boolean;
    status_code: number;
    message: string;
    data: object;
  };
}

function SignInContent() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [userId, setUserId] = useState("");
  const [displayedOtp, setDisplayedOtp] = useState("");
  const [isLocked, setIsLocked] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();

  // Get redirect URL from query params
  const redirectUrl = searchParams.get("redirect") || "/";

  // If user is already authenticated, redirect them
  useEffect(() => {
    if (status === "authenticated") {
      router.push(redirectUrl);
    }
  }, [status, redirectUrl, router]);

  // Helper function to extract remaining time from error message
  const extractTimeFromMessage = (message: string): number => {
    const timeMatch = message.match(/try again in (\d+) seconds?/i) || 
                     message.match(/in (\d+) seconds?/i);
    
    if (timeMatch && timeMatch[1]) {
      return parseInt(timeMatch[1], 10);
    }
    
    return 60;
  };

  // Countdown timer effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    if (isLocked && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setIsLocked(false);
            toast.success("Account unlocked! You can try again now.");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isLocked, countdown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/auth/register-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data: LoginResponse | ErrorResponse = await response.json();

      if (response.status === 429) {
        const errorData = data as ErrorResponse;
        const message = errorData.detail?.message || "Too many attempts";
        const remainingTime = extractTimeFromMessage(message);
        
        setIsLocked(true);
        setCountdown(remainingTime);
        toast.error(message);
      } else if (!response.ok) {
        const errorData = data as ErrorResponse;
        toast.error(errorData.detail?.message || "Failed to send OTP");
      } else {
        const successData = data as LoginResponse;
        setUserId(successData.data.user_id || "");
        setDisplayedOtp(successData.data.otp || "");
        setIsOtpSent(true);
        toast.success("OTP sent to your email!");
      }
    } catch (error) {
      console.error("Error sending OTP:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    // Only allow single digits 0-9
    const numericValue = value.replace(/[^0-9]/g, '');
    if (numericValue.length > 1) return;
    
    const newOtp = [...otp];
    newOtp[index] = numericValue;
    setOtp(newOtp);

    // Auto-focus next input
    if (numericValue && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      prevInput?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const otpString = otp.join("");
    
    if (otpString.length !== 6) {
      toast.error("Please enter the complete OTP");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, otp: otpString }),
      });

      const data: LoginResponse | ErrorResponse = await response.json();

      if (response.status === 429) {
        const errorData = data as ErrorResponse;
        const message = errorData.detail?.message || "Too many attempts";
        const remainingTime = extractTimeFromMessage(message);
        
        setIsLocked(true);
        setCountdown(remainingTime);
        toast.error(message);
      } else if (!response.ok) {
        const errorData = data as ErrorResponse;
        toast.error(errorData.detail?.message || "Invalid OTP");
      } else {
        const successData = data as LoginResponse;
        const token = successData.data.token;

        if (!token) {
          toast.error("No token received from server");
          return;
        }

        // Use NextAuth to sign in with the token
        const result = await signIn("credentials", {
          token,
          redirect: false,
        });

        if (result?.error) {
          toast.error("Authentication failed");
        } else {
          toast.success("Signed in successfully!");
          // Redirect to the original page or home
          setTimeout(() => {
            router.push(redirectUrl);
          }, 500);
        }
      }
    } catch (error) {
      console.error("Error verifying OTP:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setOtp(["", "", "", "", "", ""]);
    await handleSendOtp({ preventDefault: () => {} } as React.FormEvent);
  };

  return (
    <div className="mobile-signin-page">
      <Toaster position="top-center" />
      
      <div className="mobile-signin-container">
        {/* Logo */}
        <div className="mobile-signin-logo">
          <img src="/Symbol.png" alt="Logo" width="80" height="80" />
        </div>

        {/* Header */}
        <div className="mobile-signin-header">
          <h1 className="mobile-signin-title">
            {isOtpSent ? "Verify Code" : "Sign In"}
          </h1>
          <p className="mobile-signin-subtitle">
            {isOtpSent ? "Check your email for the code." : "Enter your email to get started."}
          </p>
        </div>

        {/* Email Form */}
        {!isOtpSent ? (
          <form onSubmit={handleSendOtp} className="mobile-signin-form">
            <div className="mobile-form-group">
              <label className="mobile-form-label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="meena907@gmail.com"
                required
                disabled={isLocked}
                className="mobile-form-input"
                autoComplete="email"
              />
            </div>

            {isLocked && countdown > 0 && (
              <div className="mobile-error-message">
                Account locked. Try again in {countdown} seconds.
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || isLocked}
              className="mobile-submit-button"
            >
              {isLoading ? (
                <Loader2 className="animate-spin mx-auto" size={24} />
              ) : (
                "Next"
              )}
            </button>
          </form>
        ) : (
          /* OTP Form */
          <form onSubmit={handleVerifyOtp} className="mobile-signin-form">
            <div className="mobile-form-group">
              <label className="mobile-form-label">Code</label>
              <div className="mobile-otp-container">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    id={`otp-${index}`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    disabled={isLocked}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    className="mobile-otp-input"
                  />
                ))}
              </div>
            </div>

            {displayedOtp && (
              <div className="mobile-dev-otp">
                Development OTP: <span className="mobile-dev-otp-code">{displayedOtp}</span>
              </div>
            )}

            {isLocked && countdown > 0 && (
              <div className="mobile-error-message">
                Account locked. Try again in {countdown} seconds.
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || isLocked || otp.join("").length !== 6}
              className="mobile-submit-button"
            >
              {isLoading ? (
                <Loader2 className="animate-spin mx-auto" size={24} />
              ) : (
                "Verify"
              )}
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isLoading || isLocked}
              className="mobile-resend-button"
            >
              Can't find it? <span className="mobile-resend-link">Resend</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={
      <div className="mobile-signin-page">
        <div className="mobile-signin-container">
          <div className="mobile-signin-logo">
            <img src="/Symbol.png" alt="Logo" width="80" height="80" />
          </div>
          <div className="mobile-signin-header">
            <h1 className="mobile-signin-title">Sign In</h1>
            <p className="mobile-signin-subtitle">Loading...</p>
          </div>
        </div>
      </div>
    }>
      <SignInContent />
    </Suspense>
  );
}
