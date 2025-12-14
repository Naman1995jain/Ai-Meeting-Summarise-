"use client";
import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import styles from "../subscription/subscription-status.module.css";

interface SubscriptionStatusProps {
  customerEmail?: string;
  subscriptionStatus: string;
  currentPeriodEnd?: number | null;
  subscriptionStartDate?: string;
  subscriptionEndDate?: string;
  yearSubscriptionStartDate?: string;
  yearSubscriptionEndDate?: string;
}

export default function SubscriptionStatus({
  customerEmail,
  subscriptionStatus,
  currentPeriodEnd,
  subscriptionStartDate,
  subscriptionEndDate,
  yearSubscriptionStartDate,
  yearSubscriptionEndDate,
}: SubscriptionStatusProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      router.back();
    } else {
      router.push('/');
    }
  };

  // Format dates
  const formatDate = (timestamp?: number | null, isoString?: string) => {
    if (timestamp) {
      return new Date(timestamp * 1000).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
    if (isoString) {
      return new Date(isoString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
    return "N/A";
  };

  // Determine which subscription is active (yearly takes precedence if both exist)
  const isYearlyActive = yearSubscriptionEndDate && new Date(yearSubscriptionEndDate) > new Date();
  const isMonthlyActive = subscriptionEndDate && new Date(subscriptionEndDate) > new Date();
  
  const startDate = formatDate(null, isYearlyActive ? yearSubscriptionStartDate : subscriptionStartDate);
  const renewalDate = formatDate(currentPeriodEnd, isYearlyActive ? yearSubscriptionEndDate : subscriptionEndDate);
  const planName = isYearlyActive ? "Dot Pro - Yearly" : "Dot Pro";

  return (
    <main className={styles.container}>
      {/* Back button for mobile */}
      <button className={styles.backBtn} onClick={handleBack} aria-label="Back to Home">
        <ArrowLeft size={20} />
      </button>

      {/* Mobile header */}
      <div className={styles.mobileHeader}>
        <h2 className={styles.mobileHeaderTitle}>Subscription</h2>
      </div>

      <div className={styles.inner}>
        <h1 className={styles.title}>You&apos;re Pro</h1>

        <ul className={styles.features}>
          <li>
            <span className={styles.checkmark}>✦</span>
            <span>Unlimited summaries — no limits</span>
          </li>
          <li>
            <span className={styles.checkmark}>✦</span>
            <span>No token caps — paste anything</span>
          </li>
          <li>
            <span className={styles.checkmark}>✦</span>
            <span>Chat with your summaries</span>
          </li>
          <li>
            <span className={styles.checkmark}>✦</span>
            <span>Faster processing</span>
          </li>
        </ul>

        <div className={styles.detailsGrid}>
          <div className={styles.detailCard}>
            <div className={styles.detailLabel}>Plan</div>
            <div className={styles.detailValue}>{planName}</div>
          </div>
          <div className={styles.detailCard}>
            <div className={styles.detailLabel}>Status</div>
            <div className={styles.detailValue}>
              {subscriptionStatus === "active" ? "Active" : subscriptionStatus}
            </div>
          </div>
          <div className={styles.detailCard}>
            <div className={styles.detailLabel}>Start Date</div>
            <div className={styles.detailValue}>{startDate}</div>
          </div>
          <div className={styles.detailCard}>
            <div className={styles.detailLabel}>Renewal Date</div>
            <div className={styles.detailValue}>{renewalDate}</div>
          </div>
        </div>

        <footer className={styles.footerLinks}>
          <Link href="/privacy-policy">Privacy Policy</Link>
          <Link href="/terms-and-conditions">Terms &amp; Conditions</Link>
        </footer>
      </div>
    </main>
  );
}
