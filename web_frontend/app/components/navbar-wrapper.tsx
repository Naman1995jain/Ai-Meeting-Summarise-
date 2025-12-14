"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Navbar from "./navbar";

export default function NavbarWrapper() {
  const [isProcessing, setIsProcessing] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    // Listen for custom events to update processing state
    const handleProcessingStart = () => setIsProcessing(true);
    const handleProcessingEnd = () => setIsProcessing(false);

    window.addEventListener('processing-start', handleProcessingStart);
    window.addEventListener('processing-end', handleProcessingEnd);

    return () => {
      window.removeEventListener('processing-start', handleProcessingStart);
      window.removeEventListener('processing-end', handleProcessingEnd);
    };
  }, []);

  // Hide navbar completely on signin page
  if (pathname === '/signin') {
    return null;
  }

  // Hide navbar on these pages for mobile view (handled by CSS)
  const hiddenNavbarPages = ['/feedback', '/subscription', '/privacy-policy', '/terms-and-conditions', '/delete-account'];
  const shouldHideOnMobile = hiddenNavbarPages.includes(pathname || '');

  return <Navbar isProcessing={isProcessing} hideOnMobile={shouldHideOnMobile} />;
}
