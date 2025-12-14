"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { X, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

interface LoginPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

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

export default function LoginPopup({ isOpen, onClose, onSuccess }: LoginPopupProps) {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [userId, setUserId] = useState("");
  const [displayedOtp, setDisplayedOtp] = useState("");
  const [isLocked, setIsLocked] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Reset state when popup closes
  useEffect(() => {
    if (!isOpen) {
      setEmail("");
      setOtp(["", "", "", "", "", ""]);
      setIsOtpSent(false);
      setIsLoading(false);
      setUserId("");
      setDisplayedOtp("");
      setIsLocked(false);
      setCountdown(0);
    }
  }, [isOpen]);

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
          onSuccess();
          onClose();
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-gray-900/40 backdrop-blur-xl border border-gray-700/50 rounded-3xl shadow-2xl p-8 mx-4">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-200 transition-colors"
        >
          <X size={24} />
        </button>

        {/* Header */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-white mb-2">
            Create an account to continue
          </h2>
          <p className="text-gray-400 text-sm">
            {isOtpSent ? "Check your email for the code." : "Enter your email to get started"}
          </p>
        </div>

        {/* Email Form */}
        {!isOtpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-6">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                disabled={isLocked}
                className="w-full px-4 py-3 bg-gray-800/50 border border-gray-600/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-white placeholder-gray-500"
              />
            </div>

            {isLocked && countdown > 0 && (
              <div className="text-red-400 text-sm text-center">
                Account locked. Try again in {countdown} seconds.
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || isLocked}
              className="w-full bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold py-4 rounded-full hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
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
          <form onSubmit={handleVerifyOtp} className="space-y-6">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-4 text-center">
                Code
              </label>
              <div className="flex justify-center gap-2 mb-6">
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
                    data-form-type="other"
                    className="w-14 h-14 text-center text-2xl font-bold bg-gray-800/50 border border-gray-600/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-white"
                  />
                ))}
              </div>
            </div>

            {displayedOtp && (
              <div className="text-center text-sm text-gray-300 bg-blue-900/30 border border-blue-700/30 p-3 rounded-lg">
                Development OTP: <span className="font-bold text-blue-400">{displayedOtp}</span>
              </div>
            )}

            {isLocked && countdown > 0 && (
              <div className="text-red-400 text-sm text-center">
                Account locked. Try again in {countdown} seconds.
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || isLocked || otp.join("").length !== 6}
              className="w-full bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold py-4 rounded-full hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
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
              className="w-full text-gray-400 text-sm hover:text-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Can't find it? Resend
            </button>

            <div className="text-center">
              <div className="inline-flex items-center gap-2 text-green-400 bg-green-900/30 border border-green-700/30 px-4 py-2 rounded-full text-sm">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Signed in successfully — redirecting...</span>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
