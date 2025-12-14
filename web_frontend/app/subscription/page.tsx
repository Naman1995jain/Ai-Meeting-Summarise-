"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import styles from "./subscription.module.css";
import { SubscriptionAPI } from "../lib/subscriptionUtils";
import { useSession } from "next-auth/react";
import LoginPopup from "../components/login-popup";
import SubscriptionStatus from "../components/subscription-status";

export default function SubscriptionPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [showLoginPopup, setShowLoginPopup] = useState(false);
  const [checkingSubscription, setCheckingSubscription] = useState(true);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [subscriptionData, setSubscriptionData] = useState<any>(null);
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [monthlyPriceDisplay, setMonthlyPriceDisplay] = useState<string | null>(null);
  const [yearlyPriceDisplay, setYearlyPriceDisplay] = useState<string | null>(null);
  const [yearlyUnitPrice, setYearlyUnitPrice] = useState<string | null>(null);
  const { data: session, status } = useSession();
  const router = useRouter();

  // Check subscription status when user is authenticated
  useEffect(() => {
    const checkSubscription = async () => {
      if (status === "authenticated" && session?.accessToken) {
        try {
          setCheckingSubscription(true);
          
          // First check basic subscription status
          const statusData = await SubscriptionAPI.getSubscriptionStatus(session.accessToken as string);
          
          if (statusData.is_subscribed && statusData.subscription_status === "active") {
            setHasActiveSubscription(true);
            
            // Try to get detailed Stripe subscription info
            try {
              const customerData = await SubscriptionAPI.getCustomerSubscription(session.accessToken as string);
              setSubscriptionData({
                ...statusData,
                ...customerData,
              });
            } catch (err) {
              console.log("Could not fetch detailed Stripe data, using basic status");
              setSubscriptionData(statusData);
            }
          } else {
            setHasActiveSubscription(false);
            setSubscriptionData(null);
          }
        } catch (error) {
          console.error("Error checking subscription:", error);
          setHasActiveSubscription(false);
          setSubscriptionData(null);
        } finally {
          setCheckingSubscription(false);
        }
      } else {
        setCheckingSubscription(false);
      }
    };

    checkSubscription();
  }, [status, session]);

  // Fetch Stripe price for configured product and show monthly price when available
  useEffect(() => {
    const fetchPrices = async () => {
      try {
        // Fetch monthly price
        const monthlyPrice = await SubscriptionAPI.getPrice();
        if (monthlyPrice && monthlyPrice.display_price) {
          setMonthlyPriceDisplay(monthlyPrice.display_price);
        } else if (monthlyPrice && monthlyPrice.unit_amount && monthlyPrice.currency) {
          const amount = monthlyPrice.unit_amount / 100.0;
          setMonthlyPriceDisplay(`$${amount.toFixed(2)}${monthlyPrice.interval === 'month' ? '/mo' : ''}`);
        }

        // Fetch yearly price
        const yearlyPrice = await SubscriptionAPI.getYearlyPrice();
        if (yearlyPrice && yearlyPrice.unit_amount && yearlyPrice.currency) {
          const amount = yearlyPrice.unit_amount / 100.0;
          const monthlyEquivalent = amount / 12.0;
          setYearlyUnitPrice(`$${amount.toFixed(2)} / year`);
          setYearlyPriceDisplay(`$${monthlyEquivalent.toFixed(2)}/mo`);
        }
      } catch (err) {
        console.warn('Could not fetch prices', err);
      }
    };

    fetchPrices();
  }, []);

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      router.back();
    } else {
      router.push('/');
    }
  };

  const handleUpgrade = async () => {
    // If user is not authenticated, open the login popup first. After successful
    // sign in, the onLoginSuccess handler will continue to the payment link.
    if (status !== "authenticated") {
      setShowLoginPopup(true);
      return;
    }

    try {
      setIsLoading(true);
      
      // Get the appropriate payment link based on selected plan
      const res = selectedPlan === 'yearly' 
        ? await SubscriptionAPI.getYearlyPaymentLink()
        : await SubscriptionAPI.getPaymentLink();
        
      const url = res?.payment_link;
      if (!url) throw new Error("Payment link not available");
      // open Stripe payment link in same tab
      window.location.href = url;
    } catch (err) {
      console.error("Failed to get payment link:", err);
      // Fallback: if a direct public payment link is configured, use it
      const fallback = selectedPlan === 'yearly'
        ? (process.env.NEXT_PUBLIC_YEARLY_SUBSCRIPTION_PAYMENT_LINK as string) || ''
        : (process.env.NEXT_PUBLIC_SUBSCRIPTION_PAYMENT_LINK as string) || '';
      if (fallback) {
        window.location.href = fallback;
        return;
      }
      alert("Unable to start payment - please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  const onLoginSuccess = async () => {
    // Close popup and continue to payment
    setShowLoginPopup(false);
    try {
      setIsLoading(true);
      
      // Get the appropriate payment link based on selected plan
      const res = selectedPlan === 'yearly'
        ? await SubscriptionAPI.getYearlyPaymentLink()
        : await SubscriptionAPI.getPaymentLink();
        
      const url = res?.payment_link;
      if (!url) throw new Error("Payment link not available");
      window.location.href = url;
    } catch (err) {
      console.error("Failed to get payment link after login:", err);
      const fallback = selectedPlan === 'yearly'
        ? (process.env.NEXT_PUBLIC_YEARLY_SUBSCRIPTION_PAYMENT_LINK as string) || ''
        : (process.env.NEXT_PUBLIC_SUBSCRIPTION_PAYMENT_LINK as string) || '';
      if (fallback) {
        window.location.href = fallback;
        return;
      }
      alert("Unable to start payment - please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  // Show subscription status page if user has active subscription
  if (hasActiveSubscription && subscriptionData) {
    return (
      <SubscriptionStatus
        customerEmail={subscriptionData.customer_email}
        subscriptionStatus={subscriptionData.subscription_status}
        currentPeriodEnd={subscriptionData.current_period_end}
        subscriptionStartDate={subscriptionData.subscription_start_date}
        subscriptionEndDate={subscriptionData.subscription_end_date}
        yearSubscriptionStartDate={subscriptionData.year_subscription_start_date}
        yearSubscriptionEndDate={subscriptionData.year_subscription_end_date}
      />
    );
  }

  // Show loading state while checking subscription
  if (checkingSubscription && status === "authenticated") {
    return (
      <main className={styles.container}>
        <div className={styles.loaderContainer}>
          <div className={styles.loaderWrapper}>
            <div className={styles.spinner} role="status" aria-label="Loading"></div>
            <div className={styles.loaderText}>Checking subscription status...</div>
          </div>
        </div>
      </main>
    );
  }

  // Show pricing/upgrade page for non-subscribed users
  return (
    <main className={styles.container}>
      {/* Back button for mobile */}
      <button className={styles.backBtn} onClick={handleBack} aria-label="Back to Home">
        <ArrowLeft size={20} />
      </button>

      <div className={styles.inner}>
        <header className={styles.header}>
          <h1>Summarize More. <span>Go Pro.</span></h1>
          <ul className={styles.features}>
            <li>
              <Image src="/Icon.png" alt="star" width={18} height={18} className={styles.starIcon} />
              <span>Unlimited summaries — no limits</span>
            </li>
            <li>
              <Image src="/Icon.png" alt="star" width={18} height={18} className={styles.starIcon} />
              <span>No token caps — paste anything</span>
            </li>
            <li>
              <Image src="/Icon.png" alt="star" width={18} height={18} className={styles.starIcon} />
              <span>Chat with your summaries</span>
            </li>
            <li>
              <Image src="/Icon.png" alt="star" width={18} height={18} className={styles.starIcon} />
              <span>Faster processing</span>
            </li>
          </ul>
        </header>

        <section className={styles.pricingSection}>
          <div className={styles.pricingCards}>
            <div
              role="button"
              tabIndex={0}
              aria-pressed={selectedPlan === 'monthly'}
              className={`${styles.card} ${selectedPlan === 'monthly' ? styles.selected : ''}`}
              onClick={() => setSelectedPlan('monthly')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedPlan('monthly');
              }}
            >
              <div className={styles.cardTitle}>Monthly</div>
              <div className={styles.price}>{monthlyPriceDisplay ?? '$4.99/mo'}</div>
            </div>

            <div
              role="button"
              tabIndex={0}
              aria-pressed={selectedPlan === 'yearly'}
              className={`${styles.card} ${selectedPlan === 'yearly' ? styles.selected : ''}`}
              onClick={() => setSelectedPlan('yearly')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedPlan('yearly');
              }}
            >
              <div className={styles.cardTitle}>Yearly</div>
              <div className={styles.price}>
                <strong>{yearlyPriceDisplay ?? '$3.99/mo'}</strong> 
                <span className={styles.muted}>{yearlyUnitPrice ?? '$47.90 / year'}</span>
              </div>
              <div className={styles.badge}>20% OFF</div>
            </div>
          </div>

          <div className={styles.ctaRow}>
            <button className={styles.upgradeBtn} onClick={handleUpgrade} disabled={isLoading}>
              {isLoading ? "Processing..." : "Upgrade to Pro"}
            </button>
          </div>

          {/* Login popup shown when user needs to authenticate before purchasing */}
          <LoginPopup isOpen={showLoginPopup} onClose={() => setShowLoginPopup(false)} onSuccess={onLoginSuccess} />

          <div className={styles.restoreRow}>
            <Link href="#" className={styles.restoreLink}>Restore Purchase</Link>
          </div>

          <footer className={styles.footerLinks}>
            <Link href="/privacy-policy">Privacy Policy</Link>
            <Link href="/terms-and-conditions">Terms & Conditions</Link>
          </footer>
        </section>
      </div>
    </main>
  );
}
