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
const MOBILE_ONLY_PATHS = ["/", "/combos", "/checkout", "/obrigado", "/rastreio", "/politica-de-reembolso", "/politica-de-devolucao", "/trocas-e-devolucoes", "/oferta-especial", "/oferta-pos-pix", "/produtotiktok", "/produto-tiktok", "/sutia-premium-sustentacao", "/sutia-sustentacao", "/sutia", "/cinta-modeladora-feminina-4-fechos", "/cinta-4-fechos", "/cinta-4-regulagens"];

function isMobile(): boolean {
  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
  ) {
    return true;
  }
  if (typeof navigator === "undefined") return true;

  const ua = navigator.userAgent || navigator.vendor || (window as any).opera || "";

  // Bloquear apenas navegadores automatizados de IA/scrapers (Headless, Puppeteer, Playwright, Selenium)
  if (
    (navigator as any).webdriver === true ||
    /headlesschrome|phantomjs|puppeteer|playwright|antigravity|lovable|firecrawl|jina/i.test(ua)
  ) {
    return false;
  }

  // 1. Liberar imediatamente qualquer celular, tablet ou navegador in-app (Instagram, Facebook, TikTok, WhatsApp)
  const uaDataMobile = (navigator as any).userAgentData?.mobile === true;
  const isMobileUA = /android|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile|tablet|instagram|fban|fbav|fb_iab|tiktok|musical_ly|whatsapp|wv\)/i.test(ua);
  const isTouchDevice = (navigator.maxTouchPoints || 0) > 0;
  const isSmallScreen = typeof window !== "undefined" && Math.min(window.innerWidth || 9999, window.screen?.width || 9999) <= 1024;

  if (uaDataMobile || isMobileUA || (isTouchDevice && isSmallScreen)) {
    return true;
  }

  // 2. Bloquear apenas PCs Desktop tradicionais (sem touch e tela grande)
  const platform = String(navigator.platform || "").toLowerCase();
  const uaDataPlatform = String((navigator as any).userAgentData?.platform || "").toLowerCase();
  if (
    !isTouchDevice &&
    (/win32|win64|windows|macintel|macppc|mac68k/i.test(platform) ||
      /windows|macos/i.test(uaDataPlatform))
  ) {
    return false;
  }

  // Na dúvida (dispositivos móveis exóticos / WebViews), libera o acesso para não perder clientes
  return true;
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
        onNavigateToPostPixUpsell={(paidId) => {
          setOrderId(paidId);
          navigateTo(`/oferta-pos-pix/${paidId}`);
        }}
      />
    );
  }

  if (currentPath === "/oferta-pos-pix" || currentPath.startsWith("/oferta-pos-pix/")) {
    const parts = currentPath.split("/");
    const paidId = parts[2] || orderId || "";
    return (
      <PreCheckoutOfferPage
        mode="post-pix"
        paidOrderId={paidId}
        onAccept={() => navigateTo("/checkout")}
        onDecline={() => navigateTo(paidId ? `/obrigado/${paidId}` : "/")}
        onPixCreated={(newUpsellOrderId) => {
          setOrderId(newUpsellOrderId);
          navigateTo(`/obrigado/${newUpsellOrderId}`);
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
        onNavigateToCheckout={() => navigateTo("/checkout")}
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
        onNavigateToCheckout={() => navigateTo("/checkout")}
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
        onNavigateToCheckout={() => navigateTo("/checkout")}
        onNavigateToTracking={() => navigateTo("/rastreio")}
      />
    );
  }

  if (currentPath === "/produtotiktok" || currentPath === "/produto-tiktok") {
    return (
      <ProductTikTokPage
        onNavigateToCheckout={() => navigateTo("/checkout")}
        onNavigateToTracking={() => navigateTo("/rastreio")}
      />
    );
  }

  return (
    <ProductLandingPage
      onNavigateToCheckout={() => navigateTo("/checkout")}
      onNavigateToTracking={() => navigateTo("/rastreio")}
    />
  );
}

export default App;


