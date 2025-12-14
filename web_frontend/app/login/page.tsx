"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Lock, Mail, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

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

function LoginContent() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [userId, setUserId] = useState("");
  const [displayedOtp, setDisplayedOtp] = useState("");
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutTime, setLockoutTime] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const router = useRouter();
  const searchParams = useSearchParams();

  // Check for NextAuth error in URL query
  useEffect(() => {
    const error = searchParams.get("error");
    if (error) {
      toast.error(`Authentication error: ${error}`);
    }
  }, [searchParams]);

  // Helper function to extract remaining time from error message
  const extractTimeFromMessage = (message: string): number => {
    // Look for patterns like "Try again in 45 seconds" or "in 45 seconds"
    const timeMatch = message.match(/try again in (\d+) seconds?/i) || 
                     message.match(/in (\d+) seconds?/i);
    
    if (timeMatch && timeMatch[1]) {
      return parseInt(timeMatch[1], 10);
    }
    
    // Default to 60 seconds if we can't parse the time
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
            setLockoutTime(0);
            toast.success("Account unlocked! You can try again now.");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timer) {
        clearInterval(timer);
      }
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

      if ("detail" in data) {
        toast.error(data.detail.message);
        return;
      }

      if (data.status && data.data.otp) {
        setIsOtpSent(true);
        setUserId(data.data.user_id || "");
        setDisplayedOtp(data.data.otp);
        toast.success("OTP sent successfully! Check below for the OTP.");
      } else {
        toast.error(data.message || "Failed to send OTP");
      }
    } catch (error) {
      toast.error("An error occurred. Please try again.");
      console.error("Send OTP error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, otp }),
      });

      const data: LoginResponse | ErrorResponse = await response.json();

      // Handle account lockout (HTTP 429)
      if (response.status === 429) {
        const errorMessage = "detail" in data ? data.detail.message : data.message || "";
        const remainingTime = extractTimeFromMessage(errorMessage);
        
        setIsLocked(true);
        setLockoutTime(remainingTime);
        setCountdown(remainingTime);
        
        toast.error("Account temporarily locked due to too many failed attempts.");
        setIsLoading(false);
        return;
      }

      if ("detail" in data) {
        toast.error(data.detail.message);
        setIsLoading(false);
        return;
      }

      if (data.status && data.data.token) {
        // Reset lockout state on successful login
        setIsLocked(false);
        setCountdown(0);
        
        // Store token in localStorage before signing in
        localStorage.setItem("auth_token", data.data.token);

        // Call NextAuth signIn with the token
        const result = await signIn("credentials", {
          redirect: false,
          email: email,
          token: data.data.token,
          callbackUrl: "/",
        });

        if (result?.error) {
          console.error("NextAuth signIn error:", result.error);
          toast.error(`Authentication failed: ${result.error}`);
        } else {
          toast.success("Login successful");
          router.push("/");
        }
      } else {
        toast.error(data.message || "Invalid OTP");
      }
    } catch (error) {
      console.error("Verify OTP error:", error);
      toast.error("An error occurred during authentication.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#1A1A1A] p-4 sm:p-6">
      <div className="bg-[#232424] rounded-[15px] p-6 sm:p-8 w-full max-w-md">
        <h1 className="text-xl sm:text-2xl font-roboto-serif text-white mb-4 sm:mb-6 text-center">
          {isOtpSent ? "Verify OTP" : "Login"}
        </h1>

        {!isOtpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-3 sm:space-y-4">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 sm:w-5 sm:h-5" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full bg-[#1A1A1A] border border-[#676564] rounded-full py-2 sm:py-2.5 pl-9 sm:pl-10 pr-4 text-sm sm:text-base text-gray-200 focus:outline-none focus:ring-1 focus:ring-gray-700"
                required
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#3B3B3B] hover:bg-[#4B4B4B] text-white rounded-full py-2 sm:py-2.5 flex items-center justify-center disabled:opacity-50 text-sm sm:text-base"
            >
              {isLoading ? <Loader2 className="animate-spin w-4 h-4 sm:w-5 sm:h-5" /> : "Send OTP"}
            </button>
          </form>
        ) : (
          <>
            <div className="mb-3 sm:mb-4 p-3 bg-[#3B3B3B] rounded-[10px] text-center">
              <p className="text-gray-200 text-xs sm:text-sm">Your OTP (for testing):</p>
              <p className="text-white text-base sm:text-lg font-roboto-serif">{displayedOtp}</p>
            </div>
            
            {/* Account Lockout Warning */}
            {isLocked && (
              <div className="mb-3 sm:mb-4 p-3 sm:p-4 bg-red-900/30 border border-red-500/50 rounded-[10px] text-center">
                <div className="flex items-center justify-center mb-2">
                  <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-red-400 mr-2" />
                  <p className="text-red-400 font-medium text-sm sm:text-base">Account Temporarily Locked</p>
                </div>
                <p className="text-red-300 text-xs sm:text-sm mb-3">
                  Too many failed attempts. Please wait before trying again.
                </p>
                <div className="bg-red-800/40 rounded-lg p-2 sm:p-3">
                  <p className="text-red-200 text-xl sm:text-2xl font-bold font-mono">
                    {Math.floor(countdown / 60).toString().padStart(2, '0')}:
                    {(countdown % 60).toString().padStart(2, '0')}
                  </p>
                  <p className="text-red-300 text-xs mt-1">Time remaining</p>
                </div>
              </div>
            )}
            
            <form onSubmit={handleVerifyOtp} className="space-y-3 sm:space-y-4">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 sm:w-5 sm:h-5" />
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP"
                  disabled={isLocked}
                  className={`w-full bg-[#1A1A1A] border border-[#676564] rounded-full py-2 pl-10 pr-4 text-gray-200 focus:outline-none focus:ring-1 focus:ring-gray-700 ${
                    isLocked ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isLoading || isLocked}
                className={`w-full bg-[#3B3B3B] hover:bg-[#4B4B4B] text-white rounded-full py-2 flex items-center justify-center disabled:opacity-50 ${
                  isLocked ? 'cursor-not-allowed' : ''
                }`}
              >
                {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : 
                 isLocked ? `Locked (${countdown}s)` : "Verify OTP"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOtpSent(false);
                  setOtp("");
                  setDisplayedOtp("");
                  setIsLocked(false);
                  setCountdown(0);
                }}
                className="w-full text-gray-400 hover:text-gray-200 text-sm"
              >
                Back to Email
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// Export the page component wrapped in Suspense
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#1A1A1A]"><Loader2 className="animate-spin w-8 h-8 text-gray-200" /></div>}>
      <LoginContent />
    </Suspense>
  );
}

// Force dynamic rendering to avoid prerendering issues
export const dynamic = "force-dynamic";