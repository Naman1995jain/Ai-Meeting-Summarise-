'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export default function PrivacyPolicyPage() {
  const router = useRouter();
  const handleBack = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      // On mobile prefer history back so we return to the previous page (e.g. task detail)
      router.back();
    } else {
      // On desktop keep existing behavior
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
        <h1 className="pointer-events-auto text-center text-xl sm:text-2xl font-semibold text-white">Privacy Policy</h1>
      </div>

      {/* Main content container */}
      <div className="w-full flex-1 flex items-start md:items-center justify-center px-4 py-4 md:py-20">
        <div className="site-inner">
          <div className="w-full flex-1 flex items-start md:items-center justify-center md:px-6 md:py-12 md:pt-28">
            {/* Content container with proper mobile spacing */}
            <div className="privacy-content-container max-w-3xl mx-auto transform md:-translate-y-12">
              {/* Desktop title: hidden on small screens to avoid duplication with mobile header */}
              <h1 className="hidden md:block text-4xl font-semibold mb-8">Privacy Policy</h1>
              {/* hide decorative rule on mobile, keep on md+ */}
              <hr className="hidden md:block border-t border-white/10 mb-6" />

              <div className="prose-mobile privacy-text text-left md:text-base md:leading-7 text-white">
                <p className="mb-4">Your privacy is important to us.</p>

                <p className="mb-4">
                  We do not collect or store your voice recordings, audio files, summaries, or personal notes. All data
                  processing happens on your device, ensuring your content remains private and secure. We don't use your
                  inputs for training any AI models, nor do we sell or share your data with third parties.
                </p>

                <p className="mb-4">
                  The app only asks for permissions that are essential—like microphone access for audio input or file access
                  for uploaded recordings. Notification permissions are used solely to inform you when your summary is ready or
                  if your attention is needed.
                </p>

                <p className="mb-4">
                  You stay in full control of your data. You can delete summaries anytime. No hidden tracking. No spam.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
