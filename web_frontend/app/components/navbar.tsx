"use client";

import { useState, useEffect } from "react";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { 
  LaptopMinimalCheck, 
  SquareCheckBig, 
  Settings, 
  Download, 
  Menu,
  ArrowLeft,
  X,
  Diamond,
  MessageSquare,
  ShieldCheck,
  FileText,
  LogOut,
  LogIn,
  Trash2
} from "lucide-react";
import HoverHint from "./ui/hoverhint";
import { usePathname, useRouter } from 'next/navigation';

export default function Navbar({ hideMenu = false, isProcessing = false, hideOnMobile = false }: { hideMenu?: boolean; isProcessing?: boolean; hideOnMobile?: boolean }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [animateCenter, setAnimateCenter] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status } = useSession();

  // Detect mobile view
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Consider task detail pages to be routes like /tasks/[id]
  const isTaskDetail = !!pathname && pathname.startsWith('/tasks/');

  // Trigger a slide-in animation when entering a task detail page
  useEffect(() => {
    if (isTaskDetail) {
      // reset then set to trigger transition
      setAnimateCenter(false);
      // next frame -> start animation
      requestAnimationFrame(() => setAnimateCenter(true));
    } else {
      setAnimateCenter(false);
    }
  }, [isTaskDetail]);

  const toggleMenu = () => {
    if (isMobile) {
      setIsMobileMenuOpen(!isMobileMenuOpen);
    } else {
      setIsDropdownOpen(!isDropdownOpen);
    }
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  // Check if we're on one of the special pages that should show close button instead of menu
  const specialPages = ['/feedback', '/subscription', '/privacy-policy', '/terms-and-conditions', '/delete-account'];
  const isSpecialPage = specialPages.includes(pathname || '');

  // Always render the same header structure. When processing, add a modifier class
  const headerClass = `top-bar ${isProcessing ? 'top-bar--processing' : ''} ${hideOnMobile ? 'top-bar--hide-mobile' : ''}`;

  return (
    <>
      <header className={headerClass} suppressHydrationWarning={true}>
        <div className="top-bar__inner">
          {/* Left: back button on task detail pages, logo otherwise */}
          <div className="top-bar__left">
            {isTaskDetail ? (
              <button
                className="top-bar__back-btn"
                onClick={() => router.back()}
                aria-label="Back"
              >
                <ArrowLeft size={18} />
              </button>
            ) : (
              <button className="top-bar__logo-btn" onClick={() => router.push('/')} aria-label="Home">
                <img src="/Symbol.png" alt="Logo" className="top-bar__logo" />
              </button>
            )}
          </div>

          {/* Center: absolute-centered logo used for task detail pages (keeps centered in processing too) */}
          <div className={`top-bar__center ${animateCenter ? 'slide-in' : 'slide-out'}`}>
            <button className="top-bar__logo-btn top-bar__logo-btn--center" onClick={() => router.push('/')} aria-label="Home">
              <img src="/Symbol.png" alt="Logo" className="top-bar__logo top-bar__logo--center" />
            </button>
          </div>

          {/* Right: menu or close button */}
          {!hideMenu && (
            <div className="top-bar__right" style={{ position: 'relative' }}>
              {isSpecialPage ? (
                // Show close button on special pages
                // On mobile, go back in history so we return to the previous page (e.g. task detail).
                // On desktop/web, keep the existing behaviour of navigating to home (/).
                <button
                  className={`top-bar__close-btn ${isSpecialPage ? 'animate-to-close' : ''}`}
                  onClick={() => {
                    if (isMobile) {
                      // Prefer going back if there's history, otherwise go home
                      if (typeof window !== 'undefined' && window.history && window.history.length > 1) {
                        router.back();
                      } else {
                        router.push('/');
                      }
                    } else {
                      router.push('/');
                    }
                  }}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              ) : (
                // Show menu button on regular pages
                <button
                  className="top-bar__menu-btn"
                  onClick={toggleMenu}
                  aria-label="Open menu"
                >
                  <span style={{fontSize:18}}>···</span>
                </button>
              )}

              {/* Desktop dropdown */}
              {!isMobile && isDropdownOpen && !isSpecialPage && (
                <div className="top-dropdown" onMouseLeave={() => setIsDropdownOpen(false)}>
                  {status === 'authenticated' ? (
                    // Authenticated user menu
                    <>
                      <Link href="/subscription" onClick={() => setIsDropdownOpen(false)} className="highlight">Subscription</Link>
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsDropdownOpen(false);
                          router.push('/feedback');
                        }}
                      >
                        Feedback
                      </a>
                      <Link href="/privacy-policy" onClick={() => setIsDropdownOpen(false)}>Privacy Policy</Link>
                      <Link href="/terms-and-conditions" onClick={() => setIsDropdownOpen(false)}>Terms & Conditions</Link>
                      <Link href="/delete-account" onClick={() => setIsDropdownOpen(false)}>Delete Account</Link>
                      <a
                        href="#"
                        className="danger"
                        onClick={async (e) => {
                          e.preventDefault();
                          setIsDropdownOpen(false);
                          await signOut({ callbackUrl: '/' });
                        }}
                      >
                        Log out
                      </a>
                    </>
                  ) : (
                    // Unauthenticated user menu
                    <>
                      <a
                        href="#"
                        style={{ color: '#34D399' }}
                        onClick={(e) => {
                          e.preventDefault();
                          setIsDropdownOpen(false);
                          // On mobile we prefer sending the user to the mobile signin page
                          if (isMobile) {
                            router.push('/signin?redirect=' + encodeURIComponent(pathname || '/'));
                          } else {
                            // Notify page-level components to open the login popup
                            window.dispatchEvent(new CustomEvent('open-login-popup'));
                          }
                        }}
                      >
                        Login
                      </a>
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsDropdownOpen(false);
                          
                          // If unauthenticated, show login popup on current page
                          if (isMobile) {
                            // On mobile, redirect to signin page with feedback as redirect target
                            router.push('/signin?redirect=' + encodeURIComponent('/feedback'));
                          } else {
                            // On desktop, dispatch event to open login popup on current page
                            window.dispatchEvent(new CustomEvent('open-login-popup', { detail: { redirectTo: '/feedback' } }));
                          }
                        }}
                      >
                        Feedback
                      </a>
                      <Link href="/privacy-policy" onClick={() => setIsDropdownOpen(false)}>Privacy Policy</Link>
                      <Link href="/terms-and-conditions" onClick={() => setIsDropdownOpen(false)}>Terms & Conditions</Link>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

        </div>
      </header>

      {/* Mobile Full-Screen Menu Overlay */}
      {isMobile && isMobileMenuOpen && (
        <div className="mobile-menu-overlay">
          <div className="mobile-menu-header">
            <button
              className="mobile-menu-close"
              onClick={closeMobileMenu}
              aria-label="Close menu"
            >
              <X size={24} />
            </button>
          </div>

          <div className="mobile-menu-content">
            {status === 'authenticated' ? (
              // Authenticated user mobile menu
              <>
                <Link href="/subscription" className="mobile-menu-item mobile-menu-item--highlight" onClick={closeMobileMenu}>
                  <Diamond size={24} />
                  <span>Subscription</span>
                </Link>

                <a
                  href="#"
                  className="mobile-menu-item"
                  onClick={(e) => {
                    e.preventDefault();
                    closeMobileMenu();
                    router.push('/feedback');
                  }}
                >
                  <MessageSquare size={24} />
                  <span>Feedback</span>
                </a>

                <Link href="/privacy-policy" className="mobile-menu-item" onClick={closeMobileMenu}>
                  <ShieldCheck size={24} />
                  <span>Privacy Policy</span>
                </Link>

                <Link href="/terms-and-conditions" className="mobile-menu-item" onClick={closeMobileMenu}>
                  <FileText size={24} />
                  <span>Terms & Conditions</span>
                </Link>

                <Link href="/delete-account" className="mobile-menu-item mobile-menu-item--danger" onClick={closeMobileMenu}>
                  <Trash2 size={24} />
                  <span style={{ color: '#fca5a5' }}>Delete Account</span>
                </Link>

                <button
                  className="mobile-menu-item mobile-menu-item--logout"
                  onClick={async () => {
                    closeMobileMenu();
                    await signOut({ callbackUrl: '/' });
                  }}
                >
                  <LogOut size={24} />
                  <span>Log out</span>
                </button>
              </>
            ) : (
              // Unauthenticated user mobile menu
              <>
                <button
                  className="mobile-menu-item mobile-menu-item--login"
                  onClick={() => {
                    closeMobileMenu();
                    // mobile -> go to signin page (preserves redirect flow)
                    router.push('/signin?redirect=' + encodeURIComponent(pathname || '/'));
                  }}
                >
                  <LogIn size={24} />
                  <span style={{ color: '#34D399' }}>Login</span>
                </button>

                <a
                  href="#"
                  className="mobile-menu-item"
                  onClick={(e) => {
                    e.preventDefault();
                    closeMobileMenu();
                    // If unauthenticated, redirect to signin page with feedback as redirect target
                    router.push('/signin?redirect=' + encodeURIComponent('/feedback'));
                  }}
                >
                  <MessageSquare size={24} />
                  <span>Feedback</span>
                </a>

                <Link href="/privacy-policy" className="mobile-menu-item" onClick={closeMobileMenu}>
                  <ShieldCheck size={24} />
                  <span>Privacy Policy</span>
                </Link>

                <Link href="/terms-and-conditions" className="mobile-menu-item" onClick={closeMobileMenu}>
                  <FileText size={24} />
                  <span>Terms & Conditions</span>
                </Link>
              </>
            )}
          </div>

          <div className="mobile-menu-footer">
            <div className="mobile-menu-version">Version 1.0.0</div>
            <div className="mobile-menu-brand">
              <img src="/Symbol.png" alt="Zephyr" style={{ width: 24, height: 24, marginRight: 8 }} />
              <span>Zephyr</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}