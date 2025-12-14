'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export default function TermsAndConditionsPage() {
  const router = useRouter();
  const handleBack = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      router.back();
    } else {
      router.push('/');
    }
  };

  return (
    <main className="login-hero min-h-screen flex flex-col">
      {/* Navbar is rendered in layout */}

      {/* Mobile-only centered title and back button (keeps desktop header unchanged) */}
  <div className="w-full md:hidden relative flex items-center justify-center py-2 px-4 pointer-events-none">
        <button className="page-back-btn" onClick={handleBack} aria-label="Back to Home">
          <ArrowLeft size={20} />
        </button>
        <h1 className="pointer-events-auto text-center text-xl sm:text-2xl font-semibold text-white">Terms & Conditions</h1>
      </div>

      {/* Main content container */}
      <div className="w-full flex-1 flex items-start md:items-center justify-center px-4 py-4 md:py-20">
        <div className="site-inner">
          <div className="w-full flex-1 flex items-start md:items-center justify-center md:px-6 md:py-12 md:pt-28">
            {/* Content container with proper mobile spacing */}
            <div className="terms-content-container max-w-3xl mx-auto transform md:-translate-y-12">
              {/* Desktop title: hidden on small screens to avoid duplication with mobile header */}
              <h1 className="hidden md:block text-4xl font-semibold mb-8">Terms & Conditions</h1>
              {/* hide decorative rule on mobile, keep on md+ */}
              <hr className="hidden md:block border-t border-white/10 mb-6" />

              <div className="terms-text text-left md:text-base md:leading-7 text-white">
                <p className="mb-4">By using this app, you agree to the following terms:</p>

                <p className="mb-4">
                  This app helps you capture, convert, and organize your meeting notes or daily logs using voice or text. We
                  provide tools that turn your input into smart summaries using on-device or secure AI processing. The accuracy
                  of AI-generated summaries may vary and should be reviewed before sharing or relying on them.
                </p>

                <p className="mb-4">
                  You are responsible for the content you input and generate. Do not use the app to submit harmful, illegal, or
                  offensive material. We reserve the right to restrict access in cases of misuse.
                </p>

                <p className="mb-4">
                  We strive to keep the app stable and secure, but we are not liable for any data loss, interruption, or
                  inaccuracies in summaries. Your continued use means you accept these conditions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
