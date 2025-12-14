"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

const TermsAndConditions = () => {
  const router = useRouter();

  return (
    <div className="policy-page-wrapper">
      <div className="policy-page-header">
        <button className="policy-back-btn" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <h1 className="policy-page-title">Terms & Conditions</h1>
      </div>

      <div className="policy-page-content">
        <div className="policy-section">
          <p className="policy-intro">By using this app, you agree to the following terms:</p>
          
          <p className="policy-text">
            This app helps you capture, convert, and organize your meeting notes or daily logs using voice or text. 
            We provide tools that turn your input into smart summaries using on-device or secure AI processing. 
            The accuracy of AI-generated summaries may vary and should be reviewed before sharing or relying on them.
          </p>
          
          <p className="policy-text">
            You are responsible for the content you input and generate. Do not use the app to submit harmful, 
            illegal, or offensive material. We reserve the right to restrict access in cases of misuse.
          </p>
          
          <p className="policy-text">
            We strive to keep the app stable and secure, but we are not liable for any data loss, interruption, 
            or inaccuracies in summaries. Your continued use means you accept these conditions.
          </p>
        </div>
      </div>
    </div>
  );
};

export default TermsAndConditions;