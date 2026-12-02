import { useState, useEffect } from "react";
import { ProductLandingPage } from "./pages/ProductLandingPage";
import { ProductTikTokPage } from "./pages/ProductTikTokPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { ThankYouPage } from "./pages/ThankYouPage";
import { TrackingPage } from "./pages/TrackingPage";
import { RefundPolicyPage } from "./pages/RefundPolicyPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { PreCheckoutOfferPage } from "./pages/PreCheckoutOfferPage";
import { SutiaSustentacaoPage } from "./pages/SutiaSustentacaoPage";
import { CintaQuatroFechosPage } from "./pages/CintaQuatroFechosPage";
import { CombosPage } from "./pages/CombosPage";
import { initMetaPixel, trackPageView } from "./services/metaPixel";
import { initTikTokPixel, trackTikTokPageView } from "./services/tiktokPixel";
import { initLiveTracker, trackLiveEvent, sendHeartbeat } from "./services/liveTracker";
import { captureUTMParams } from "./utils/utm";

// Rotas que são exclusivas para mobile (bloqueadas no desktop)
const MOBILE_ONLY_PATHS = ["/", "/combos", "/checkout", "/obrigado", "/rastreio", "/politica-de-reembolso", "/politica-de-devolucao", "/trocas-e-devolucoes", "/oferta-especial", "/produtotiktok", "/produto-tiktok", "/sutia-premium-sustentacao", "/sutia-sustentacao", "/sutia", "/cinta-modeladora-feminina-4-fechos", "/cinta-4-fechos", "/cinta-4-regulagens"];

function isMobile(): boolean {
  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
  ) {
    return true;
  }
  if (typeof navigator === "undefined") return false;

  // Bloquear navegadores automatizados de IA (Playwright, Puppeteer, Selenium, Headless)
  if ((navigator as any).webdriver === true) {
    return false;
  }

  // Bloquear PC Desktop (Windows / Mac / Linux Desktop) mesmo quando usa F12 para emular iPhone/Android
  const platform = String(navigator.platform || "").toLowerCase();
  const uaDataPlatform = String((navigator as any).userAgentData?.platform || "").toLowerCase();
  const isMacDesktop = /macintel|macppc|mac68k/i.test(platform) && (navigator.maxTouchPoints || 0) <= 1;
  if (
    isMacDesktop ||
    /win32|win64|windows|linux x86_64|x86_64/i.test(platform) ||
    /windows|macos|linux/i.test(uaDataPlatform)
  ) {
    return false;
  }

  const ua = navigator.userAgent || navigator.vendor || (window as any).opera || "";
  if (/headlesschrome|phantomjs|puppeteer|playwright|antigravity|lovable|firecrawl|jina/i.test(ua)) {
    return false;
  }

  return /android|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile|tablet/i.test(ua);
}

function isDesktopBlockedRoute(path: string): boolean {
  return MOBILE_ONLY_PATHS.some((p) => path === p || path.startsWith(p + "/"));
}

function DesktopBlockPage() {
  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      minHeight: "100vh",
      background: "#0f0f0f",
      color: "#fff",
      fontFamily: "sans-serif",
      textAlign: "center",
      padding: "40px 20px",
    }}>
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#E54E88" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 24 }}>
        <circle cx="12" cy="12" r="10" />
        <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
      </svg>
      <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 12 }}>Acesso Restrito</h1>
      <p style={{ fontSize: 16, color: "#aaa", maxWidth: 420, lineHeight: 1.6 }}>
        Esta página está disponível <strong style={{ color: "#fff" }}>apenas para dispositivos móveis</strong>.<br />
        Acesse pelo seu celular para continuar.
      </p>
    </div>
  );
}

export function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [orderId, setOrderId] = useState<string>("");
  const [trackingCode, setTrackingCode] = useState<string>("");

  useEffect(() => {
    // 1. Capture UTMs and Meta cookies (_fbp, _fbc)
    captureUTMParams();

    // 2. Initialize Meta & TikTok Pixel Browser Scripts (Once)
    initMetaPixel();
    initTikTokPixel();

    // 3. Initialize Miracle Control Center Live Telemetry Tracker & Heartbeat
    initLiveTracker();

    // 4. Track initial PageView
    trackPageView(window.location.pathname);
    trackTikTokPageView(window.location.pathname);

    const handlePopState = () => {
      const newPath = window.location.pathname;
      setCurrentPath(newPath);
      trackPageView(newPath);
      trackTikTokPageView(newPath);
      trackLiveEvent('page_view', { path: newPath });
      sendHeartbeat();
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const isAdmin = currentPath === "/admin" || currentPath.startsWith("/admin/");
    document.documentElement.classList.toggle("admin-route", isAdmin);
  }, [currentPath]);

  const navigateTo = (path: string) => {
    window.history.pushState({}, "", path);
    setCurrentPath(path);
    trackPageView(path);
    trackTikTokPageView(path);
    trackLiveEvent('page_view', { path });
    sendHeartbeat();
    window.scrollTo(0, 0);
  };

  // Bloquear desktop nas rotas mobile-only
  if (!isMobile() && isDesktopBlockedRoute(currentPath)) {
    return <DesktopBlockPage />;
  }

  // Route matching logic
  if (currentPath === "/checkout") {
    return (
      <CheckoutPage
        onNavigateToThankYou={(newOrderId) => {
          setOrderId(newOrderId);
          navigateTo(`/obrigado/${newOrderId}`);
        }}
        onNavigateBack={() => navigateTo("/")}
      />
    );
  }

  if (currentPath.startsWith("/obrigado")) {
    const parts = currentPath.split("/");
    const idFromUrl = parts[2] || orderId || "ORD-2026-DEMO";
    return (
      <ThankYouPage
        orderId={idFromUrl}
        onNavigateToTracking={(code) => {
          setTrackingCode(code);
          navigateTo("/rastreio");
        }}
      />
    );
  }

  if (currentPath === "/rastreio") {
    return (
      <TrackingPage
        initialCode={trackingCode}
        onNavigateHome={() => navigateTo("/")}
      />
    );
  }

  if (currentPath === "/admin" || currentPath.startsWith("/admin/")) {
    return <AdminDashboardPage />;
  }

  if (currentPath === "/oferta-especial") {
    return (
      <PreCheckoutOfferPage
        onAccept={() => navigateTo("/checkout")}
        onDecline={() => navigateTo("/checkout")}
      />
    );
  }

  if (
    currentPath === "/politica-de-reembolso" ||
    currentPath === "/politica-de-devolucao" ||
    currentPath === "/trocas-e-devolucoes"
  ) {
    return (
      <RefundPolicyPage
        onNavigateHome={() => navigateTo("/")}
      />
    );
  }

  if (currentPath === "/combos" || currentPath === "/combos/") {
    return (
      <CombosPage
        onNavigateToProduct={(path) => navigateTo(path)}
        onNavigateToCheckout={() => navigateTo("/oferta-especial")}
        onNavigateToTracking={() => navigateTo("/rastreio")}
      />
    );
  }

  if (
    currentPath === "/cinta-modeladora-feminina-4-fechos" ||
    currentPath === "/cinta-4-fechos" ||
    currentPath === "/cinta-4-regulagens"
  ) {
    return (
      <CintaQuatroFechosPage
        onNavigateToCheckout={() => navigateTo("/oferta-especial")}
        onNavigateToTracking={() => navigateTo("/rastreio")}
      />
    );
  }

  if (
    currentPath === "/sutia-premium-sustentacao" ||
    currentPath === "/sutia-sustentacao" ||
    currentPath === "/sutia"
  ) {
    return (
      <SutiaSustentacaoPage
        onNavigateToCheckout={() => navigateTo("/oferta-especial")}
        onNavigateToTracking={() => navigateTo("/rastreio")}
      />
    );
  }

  if (currentPath === "/produtotiktok" || currentPath === "/produto-tiktok") {
    return (
      <ProductTikTokPage
        onNavigateToCheckout={() => navigateTo("/oferta-especial")}
        onNavigateToTracking={() => navigateTo("/rastreio")}
      />
    );
  }

  return (
    <ProductLandingPage
      onNavigateToCheckout={() => navigateTo("/oferta-especial")}
      onNavigateToTracking={() => navigateTo("/rastreio")}
    />
  );
}

export default App;


