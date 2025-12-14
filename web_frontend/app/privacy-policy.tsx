"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

const PrivacyPolicy = () => {
  const router = useRouter();

  return (
    <div className="policy-page-wrapper">
      <div className="policy-page-header">
        <button className="policy-back-btn" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <h1 className="policy-page-title">Privacy Policy</h1>
      </div>

      <div className="policy-page-content">
        <div className="policy-section">
          <p className="policy-intro">Your privacy is important to us.</p>
          
          <p className="policy-text">
            We do not collect or store your voice recordings, audio files, summaries, or personal notes. 
            All data processing happens on your device, ensuring your content remains private and secure. 
            We don't use your inputs for training any AI models, nor do we sell or share your data with third parties.
          </p>
          
          <p className="policy-text">
            The app only asks for permissions that are essential—like microphone access for audio input or 
            file access for uploaded recordings. Notification permissions are used solely to inform you when 
            your summary is ready or if your attention is needed.
          </p>
          
          <p className="policy-text">
            You stay in full control of your data. You can delete summaries anytime. No hidden tracking. No spam.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;