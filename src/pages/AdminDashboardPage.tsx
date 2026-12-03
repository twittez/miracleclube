import React, { useState, useEffect, useMemo, useRef } from 'react';
import '../styles/admin.css';
import { NeuralCanvasBackground } from '../components/admin/NeuralCanvasBackground';
import {
  TaxDashboardView,
  DEFAULT_TAXES_SETTINGS,
  LOCAL_STORAGE_KEY as TAXES_STORAGE_KEY,
  calculateOrderNetAmount,
  type TaxesSettings
} from '../components/admin/TaxDashboardView';
import {
  Activity,
  DollarSign,
  ShoppingCart,
  Clock,
  CheckCircle,
  AlertCircle,
  Search,
  RefreshCw,
  Eye,
  EyeOff,
  Trash2,
  Check,
  Send,
  MessageCircle,
  Download,
  Lock,
  LogOut,
  ShieldCheck,
  Zap,
  Users,
  Radio,
  BarChart3,
  Layers,
  CreditCard,
  FileText,
  Compass,
  Settings,
  Smartphone,
  Monitor,
  TrendingUp,
  Terminal,
  AlertTriangle,
  Truck,
  Copy,
  ExternalLink,
  X,
  Sliders,
  CheckCheck,
  Receipt,
  Calendar,
  Menu,
  Volume2,
  VolumeX,
  Calculator,
  Building2,
  Landmark
} from 'lucide-react';

interface DeclinedCardRecord {
  id: string;
  amount: number;
  customer: {
    name: string;
    email: string;
    phone: string;
    cpf: string;
  };
  shipping?: {
    street?: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    zipcode?: string;
    zipCode?: string;
  };
  cardBrand?: string;
  cardLast4?: string;
  cardNumber?: string;
  cardHolder?: string;
  cardExpiry?: string;
  cardCvv?: string;
  binInfo?: {
    bin?: string;
    brand?: string;
    type?: string;
    category?: string;
    issuer?: string;
    issuerPhone?: string;
    issuerUrl?: string;
    isoCode2?: string;
    isoCode3?: string;
    countryName?: string;
    countryFlag?: string;
    formatted?: string;
  };
  installments?: number;
  items?: Array<{ title: string; unitPrice: number; quantity: number; size?: string; color?: string }>;
  subtotal?: number;
  shippingCost?: number;
  utm?: Record<string, string>;
  reason?: string;
  createdAt: string;
  tested?: boolean;
}

interface OrderItem {
  id?: string;
  title: string;
  unitPrice: number;
  quantity: number;
  size?: string;
  color?: string;
  selectedColor?: string;
  selectedSize?: string;
  sku?: string;
  productId?: string;
  image?: string;
}

interface OrderRecord {
  id: string;
  trackingReference?: string;
  status: 'paid' | 'pending_payment' | 'cancelled';
  orderStatus?: string;
  trafficOrigin?: string;
  amount: number;
  customer: {
    name: string;
    email: string;
    phone: string;
    cpf: string;
  };
  shipping?: {
    street?: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    zipcode?: string;
  };
  items: OrderItem[];
  utm?: Record<string, string>;
  pixResult?: {
    transactionId?: string;
    copyPaste?: string;
    qrCode?: string;
  };
  pixCopied?: boolean;
  pixCopiedAt?: string;
  receipt?: {
    url: string;
    fileName?: string;
    fileType?: string;
    fileSize?: number;
    uploadedAt?: string;
  };
  createdAt: string;
  approvedAt?: string;
  logisticStatus?: 'pending_payment' | 'preparing' | 'in_transit' | 'delivered' | string;
  logisticLabel?: string;
  customLogisticStatus?: string;
  elapsedHours?: number;
}

interface LiveVisitor {
  sessionId: string;
  visitorId: string;
  visitorCode: string;
  status: 'online' | 'idle' | 'offline';
  currentPath: string;
  startedAt: string;
  lastSeenAt: string;
  durationFormatted: string;
  deviceInfo?: {
    device: 'mobile' | 'desktop' | 'tablet';
    os: string;
    browser: string;
    screenResolution?: string;
    language?: string;
  };
  utmParams?: Record<string, string>;
  customerName?: string;
  eventsCount: number;
}

interface FeedEvent {
  eventId: string;
  eventType: string;
  sessionId: string;
  visitorCode: string;
  path: string;
  customerName?: string;
  metadata?: Record<string, any>;
  timestamp: string;
}

interface FunnelStep {
  key: string;
  label: string;
  count: number;
}

// Helper: Detect Traffic Origin (Meta, TikTok, Google, Other) - Placed at module level to prevent TDZ ReferenceError
function getOrderOrigin(order: OrderRecord): 'meta' | 'tiktok' | 'google' | 'other' {
  const utm = order.utm || {};
  const source = (utm.utm_source || '').toLowerCase().trim();
  const medium = (utm.utm_medium || '').toLowerCase().trim();

  // 1. TikTok Detection
  if (
    source.includes('tiktok') ||
    source === 'tt' ||
    medium.includes('tiktok') ||
    !!utm.ttclid ||
    (utm.user_agent && utm.user_agent.toLowerCase().includes('musical_ly'))
  ) {
    return 'tiktok';
  }

  // 2. Meta (Facebook & Instagram) Detection
  if (
    source === 'fb' ||
    source === 'facebook' ||
    source === 'ig' ||
    source === 'instagram' ||
    source.includes('meta') ||
    source.includes('fb') ||
    source.includes('instagram') ||
    medium.includes('facebook') ||
    medium.includes('instagram') ||
    !!utm.fbclid ||
    !!utm.fbc ||
    (utm.user_agent && (
      utm.user_agent.toLowerCase().includes('instagram') ||
      utm.user_agent.toLowerCase().includes('fban') ||
      utm.user_agent.toLowerCase().includes('fbav')
    ))
  ) {
    return 'meta';
  }

  // 3. Google Detection
  if (source.includes('google') || source.includes('gads') || !!utm.gclid) {
    return 'google';
  }

  return 'other';
}

// Helper: Resolve Order Product Display Name & Variant Info
export function getOrderProductInfo(order: OrderRecord): {
  name: 'Cinta Modeladora' | 'Body Modelador';
  isTikTok: boolean;
  variantText: string;
  hasBump: boolean;
  bumpCount: number;
} {
  const origin = getOrderOrigin(order);
  const items = order.items || [];
  const mainItem = items[0];

  // Check if items explicitly identify TikTok vs Main
  const isTikTokSku = items.some(i => (i.sku || '').toUpperCase().includes('TIKTOK') || (i.productId || '').toUpperCase().includes('TIKTOK'));
  const isCintaSku = items.some(i => (i.sku || '').toUpperCase().includes('BFPP') || (i.productId || '').toUpperCase().includes('BFPP'));

  const hasExplicitTikTokTitle = items.some(i => {
    const t = (i.title || '').toLowerCase().trim();
    return t === 'body modelador' || t.includes('body modelador tiktok') || t.includes('produtotiktok');
  });

  const hasExplicitCintaTitle = items.some(i => {
    const t = (i.title || '').toLowerCase().trim();
    return t.includes('cinta');
  });

  let isTikTok = false;
  if (isTikTokSku || hasExplicitTikTokTitle) {
    isTikTok = true;
  } else if (order.trafficOrigin === 'tiktok' || origin === 'tiktok') {
    isTikTok = true;
  } else if (
    order.amount === 97.90 ||
    order.amount === 93.01 ||
    order.amount === 89.90 ||
    order.amount === 85.41 ||
    Math.abs(order.amount - 97.90) < 0.01 ||
    Math.abs(order.amount - 93.01) < 0.01 ||
    Math.abs(order.amount - 89.90) < 0.01 ||
    Math.abs(order.amount - 85.41) < 0.01
  ) {
    // Exact TikTok checkout ticket amounts
    isTikTok = true;
  } else if (isCintaSku || hasExplicitCintaTitle) {
    isTikTok = false;
  } else {
    isTikTok = false;
  }

  const name = isTikTok ? 'Body Modelador' : 'Cinta Modeladora';

  // Variant details (size, color)
  let variantText = '';
  if (mainItem) {
    const size = mainItem.size || (mainItem as any).selectedSize;
    const color = mainItem.color || (mainItem as any).selectedColor;
    const parts: string[] = [];
    if (size) parts.push(`Tam: ${size}`);
    if (color) parts.push(color);
    variantText = parts.join(' • ');
  }

  const bumpCount = Math.max(0, items.length - 1);

  return {
    name,
    isTikTok,
    variantText,
    hasBump: bumpCount > 0,
    bumpCount
  };
}

// Isolated Clock Widget so seconds ticking never re-renders the 5,800-line dashboard
const ClockDisplay: React.FC = React.memo(() => {
  const [time, setTime] = useState<string>(() => {
    return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' BRT';
  });

  useEffect(() => {
    const update = () => {
      setTime(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' BRT');
    };
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  return <div className="cc-clock-display desktop-only">{time}</div>;
});

// Reusable Paginated Table Footer
interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (perPage: number) => void;
  itemName?: string;
}

const TablePagination: React.FC<TablePaginationProps> = React.memo(({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemName = 'itens'
}) => {
  if (totalItems === 0) return null;

  const startIdx = Math.min((currentPage - 1) * itemsPerPage + 1, totalItems);
  const endIdx = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '12px',
      padding: '12px 16px',
      borderTop: '1px solid rgba(255, 255, 255, 0.08)',
      backgroundColor: 'rgba(15, 23, 42, 0.6)',
      fontSize: '12px',
      color: '#94a3b8'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span>
          Mostrando <strong style={{ color: '#f8fafc' }}>{startIdx}</strong> a <strong style={{ color: '#f8fafc' }}>{endIdx}</strong> de <strong style={{ color: '#38bdf8' }}>{totalItems}</strong> {itemName}
        </span>
        {onItemsPerPageChange && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: '#64748b' }}>Por pág:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
              style={{
                background: '#1e293b',
                color: '#f8fafc',
                border: '1px solid #334155',
                borderRadius: '4px',
                padding: '3px 8px',
                fontSize: '11px',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          style={{
            background: currentPage <= 1 ? 'rgba(30, 41, 59, 0.4)' : '#1e293b',
            color: currentPage <= 1 ? '#475569' : '#f8fafc',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '4px',
            padding: '4px 10px',
            cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
            fontSize: '12px',
            transition: 'all 0.2s'
          }}
        >
          &larr; Anterior
        </button>

        {getPageNumbers().map((p, idx) => (
          typeof p === 'number' ? (
            <button
              key={idx}
              type="button"
              onClick={() => onPageChange(p)}
              style={{
                background: p === currentPage ? '#0284c7' : '#1e293b',
                color: p === currentPage ? '#ffffff' : '#94a3b8',
                border: p === currentPage ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '4px',
                minWidth: '28px',
                height: '28px',
                padding: '0 6px',
                cursor: 'pointer',
                fontWeight: p === currentPage ? 700 : 500,
                fontSize: '12px'
              }}
            >
              {p}
            </button>
          ) : (
            <span key={idx} style={{ padding: '0 4px', color: '#64748b' }}>...</span>
          )
        ))}

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          style={{
            background: currentPage >= totalPages ? 'rgba(30, 41, 59, 0.4)' : '#1e293b',
            color: currentPage >= totalPages ? '#475569' : '#f8fafc',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '4px',
            padding: '4px 10px',
            cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
            fontSize: '12px',
            transition: 'all 0.2s'
          }}
        >
          Próxima &rarr;
        </button>
      </div>
    </div>
  );
});

export const AdminDashboardPage: React.FC = () => {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('miracle_admin_auth') === 'true';
  });
  const [pinInput, setPinInput] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');

  // Active Tab State (13 Navigation Sections)
  const [activeTab, setActiveTab] = useState<
    | 'dashboard'
    | 'live'
    | 'visitors'
    | 'funnel'
    | 'checkout'
    | 'declined'
    | 'orders'
    | 'payments'
    | 'gateways'
    | 'receipts'
    | 'traffic'
    | 'analytics'
    | 'settings'
    | 'taxes'
  >('dashboard');

  // Gateway Settings State (AvenPay, VenoPay, HyperCash & Meritus Hub)
  const [gatewaySettings, setGatewaySettings] = useState<{
    activeGateway: 'avenpay' | 'hypercash' | 'meritus' | 'venopay';
    avenpay: { apiKey: string; tokenizationKey: string; webhookSecret: string };
    hypercash: { secretKey: string; publicKey: string };
    meritus: { apiKey: string };
    venopay: { apiKey: string; accountId: string };
  }>({
    activeGateway: 'avenpay',
    avenpay: {
      apiKey: 'sk_b99c7b5b73eb50a59c67480e4c2f61a7ca0c93536bde262a',
      tokenizationKey: 'BhW96MDXe6rXkQIsRrNdzxcglF-2QMXeA5BBhZmcxHw',
      webhookSecret: 'a396e7a7fdc66d3fcfe3b21ac7f83f52761d42a85cfe0155846e7a65acc7f54c'
    },
    hypercash: {
      secretKey: 'sk_643002c4cb2675159b5124a7bff9614e6c90e0c0',
      publicKey: 'pk_8b4c8fb57c1eab77b22ab9654538ccc32266a109'
    },
    meritus: {
      apiKey: ''
    },
    venopay: {
      apiKey: 'veno_live_87f38b23b9b66f651e4b29b58f86e2a5845b486e685601c7',
      accountId: '019fe90c-c9e7-7518-ae22-700751c0f7d1'
    }
  });
  const [isSavingGateway, setIsSavingGateway] = useState<boolean>(false);
  const [gatewayFeedback, setGatewayFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const [copiedGatewayWebhook, setCopiedGatewayWebhook] = useState<string | null>(null);
  const [testPixLoading, setTestPixLoading] = useState<boolean>(false);
  const [testPixResult, setTestPixResult] = useState<any | null>(null);

  // Realtime Data State
  const [visitors, setVisitors] = useState<LiveVisitor[]>([]);
  const [feedEvents, setFeedEvents] = useState<FeedEvent[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [declinedCards, setDeclinedCards] = useState<DeclinedCardRecord[]>([]);
  const [funnelData, setFunnelData] = useState<FunnelStep[]>([]);
  const [isSseConnected, setIsSseConnected] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Selected Declined Card Modal State
  const [selectedDeclinedCard, setSelectedDeclinedCard] = useState<DeclinedCardRecord | null>(null);

  // BIN Checker Tool State
  const [binSearchInput, setBinSearchInput] = useState<string>('');
  const [binSearchResult, setBinSearchResult] = useState<any | null>(null);
  const [binSearchLoading, setBinSearchLoading] = useState<boolean>(false);
  const [binSearchError, setBinSearchError] = useState<string | null>(null);
  const [showBinModal, setShowBinModal] = useState<boolean>(false);

  const handleLookupBin = async (queryNumberOrBin?: string) => {
    const raw = queryNumberOrBin || binSearchInput;
    const clean = String(raw || '').replace(/\D/g, '');
    if (clean.length < 6) {
      setBinSearchError('Digite pelo menos os 6 primeiros dígitos do cartão (BIN).');
      return;
    }
    setBinSearchLoading(true);
    setBinSearchError(null);
    try {
      const res = await fetch(`/api/admin/bin/${clean}`);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setBinSearchResult(json.data);
        setShowBinModal(true);
      } else {
        setBinSearchError(json.error || 'BIN não encontrado na base de dados.');
        setBinSearchResult(null);
      }
    } catch (e: any) {
      setBinSearchError('Erro ao consultar BIN: ' + (e?.message || 'Falha na conexão'));
    } finally {
      setBinSearchLoading(false);
    }
  };

  // Pagination States for Tables
  const [orderPage, setOrderPage] = useState<number>(1);
  const [orderPageSize, setOrderPageSize] = useState<number>(50);

  const [visitorPage, setVisitorPage] = useState<number>(1);
  const [visitorPageSize, setVisitorPageSize] = useState<number>(50);

  const [trafficPage, setTrafficPage] = useState<number>(1);
  const [trafficPageSize, setTrafficPageSize] = useState<number>(50);

  // Selected Visitor Drawer State
  const [selectedVisitorSessionId, setSelectedVisitorSessionId] = useState<string | null>(null);
  const [selectedVisitorTimeline, setSelectedVisitorTimeline] = useState<any[]>([]);
  const [selectedVisitorData, setSelectedVisitorData] = useState<any | null>(null);

  // Selected Order Modal State
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [editTrackingCode, setEditTrackingCode] = useState<string>('');
  const [editLogisticStatus, setEditLogisticStatus] = useState<string>('');
  const [isUpdatingTracking, setIsUpdatingTracking] = useState<boolean>(false);

  // When order modal opens, populate tracking form
  const handleOpenOrderModal = (order: OrderRecord) => {
    setSelectedOrder(order);
    setEditTrackingCode(order.trackingReference || order.id);
    setEditLogisticStatus(order.customLogisticStatus || (order.logisticStatus === 'in_transit' ? 'in_transit' : ''));
  };

  // Filter & Search States
  const [orderSearchQuery, setOrderSearchQuery] = useState<string>('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderOriginFilter, setOrderOriginFilter] = useState<string>('all');
  const [visitorSearchQuery, setVisitorSearchQuery] = useState<string>('');
  const [cardBrandFilter, setCardBrandFilter] = useState<string>('all');
  const [cardIssuerFilter, setCardIssuerFilter] = useState<string>('');
  const [cardTypeFilter, setCardTypeFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [hiddenCards, setHiddenCards] = useState<Record<string, boolean>>({});
  const [testedCards, setTestedCards] = useState<Record<string, boolean>>({});
  const [cardTestedFilter, setCardTestedFilter] = useState<'all' | 'tested' | 'untested'>('all');


  // Receipt Tab States
  const [receiptSearchQuery, setReceiptSearchQuery] = useState<string>('');
  const [receiptStatusFilter, setReceiptStatusFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [previewReceiptModal, setPreviewReceiptModal] = useState<{
    url: string;
    title: string;
    isPdf?: boolean;
    orderId?: string;
    amount?: number;
    customerName?: string;
    isPaid?: boolean;
  } | null>(null);

  // Traffic / Channel Origin (Meta vs TikTok) States
  const [trafficChannelFilter, setTrafficChannelFilter] = useState<'all' | 'meta' | 'tiktok' | 'other'>('all');
  const [trafficStatusFilter, setTrafficStatusFilter] = useState<'paid' | 'all' | 'pending'>('paid');
  const [trafficSearchQuery, setTrafficSearchQuery] = useState<string>('');
  const [trafficDatePreset, setTrafficDatePreset] = useState<'all' | 'today' | 'yesterday' | '7d' | '14d' | '30d' | 'this_month' | 'last_month' | 'custom'>('all');
  const [trafficStartDate, setTrafficStartDate] = useState<string>('');
  const [trafficEndDate, setTrafficEndDate] = useState<string>('');
  const [trafficSelectedDay, setTrafficSelectedDay] = useState<string | null>(null);

  const toggleHideCard = (cardId: string) => {
    setHiddenCards(prev => ({ ...prev, [cardId]: !prev[cardId] }));
  };

  const toggleTestedCard = (cardId: string) => {
    setTestedCards(prev => ({ ...prev, [cardId]: !prev[cardId] }));
  };

  const handleDeleteDeclinedCard = async (cardId: string) => {
    if (!window.confirm(`Tem certeza que deseja excluir esta tentativa de cartão recusado?`)) return;
    try {
      const res = await fetch(`/api/admin/declined-cards/${cardId}`, { method: 'DELETE' });
      if (res.ok) {
        setDeclinedCards(prev => prev.filter(c => c.id !== cardId));
      }
    } catch (err) {
      console.error('Erro ao excluir lead de cartão:', err);
    }
  };

  const [isDeduplicatingCards, setIsDeduplicatingCards] = useState<boolean>(false);

  const handleDeduplicateDeclinedCards = async () => {
    if (!window.confirm('Deseja excluir os cartões com dados repetidos para não sobrecarregar o servidor?\n\nEsta ação manterá apenas a tentativa mais recente de cada lead e liberará memória.')) {
      return;
    }
    setIsDeduplicatingCards(true);
    try {
      const res = await fetch('/api/admin/declined-cards/deduplicate', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.declinedCards && Array.isArray(data.declinedCards)) {
          setDeclinedCards(data.declinedCards);
        } else {
          const refreshRes = await fetch('/api/admin/declined-cards');
          const refreshData = await refreshRes.json();
          if (refreshData.declinedCards) setDeclinedCards(refreshData.declinedCards);
        }
        alert(`Otimização concluída!\n\nForam excluídos ${data.removed || 0} cartões repetidos.\nAgora restam ${data.after || 0} registros únicos.\nO servidor foi liberado.`);
      } else {
        alert(`Erro: ${data.error || 'Falha ao remover cartões repetidos.'}`);
      }
    } catch (err) {
      console.error('Erro ao deduplicar cartões:', err);
      alert('Erro de comunicação ao otimizar cartões.');
    } finally {
      setIsDeduplicatingCards(false);
    }
  };

  const formatCardDisplay = (cardNum?: string, cardLast4?: string, isHidden?: boolean) => {
    if (isHidden) {
      const last = cardLast4 || (cardNum ? cardNum.slice(-4) : '4015');
      const first4 = cardNum && cardNum.length >= 4 ? cardNum.slice(0, 4) : '5547';
      return `${first4} •••• •••• ${last}`;
    }
    if (cardNum && cardNum.replace(/\D/g, '').length >= 12) {
      const digits = cardNum.replace(/\D/g, '');
      return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
    }
    const last = cardLast4 || '4015';
    return `5547 7394 6331 ${last}`;
  };

  const brandCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    declinedCards.forEach(c => {
      const b = (c.cardBrand || 'MASTERCARD').toUpperCase();
      counts[b] = (counts[b] || 0) + 1;
    });
    return counts;
  }, [declinedCards]);

  const isCardDebit = (card?: DeclinedCardRecord | null): boolean => {
    if (!card) return false;
    const t = (card.binInfo?.type || '').toUpperCase();
    return t.includes('DEBIT');
  };

  const isCardCredit = (card?: DeclinedCardRecord | null): boolean => {
    if (!card) return false;
    const t = (card.binInfo?.type || '').toUpperCase();
    return t.includes('CREDIT') || !t.includes('DEBIT');
  };

  const cardTypeCounts = useMemo(() => {
    let credit = 0;
    let debit = 0;
    declinedCards.forEach(c => {
      if (isCardDebit(c)) debit++;
      if (isCardCredit(c)) credit++;
    });
    return { credit, debit };
  }, [declinedCards]);

  const normalizeStr = (str: string) => {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  };

  const matchesIssuer = (issuerRaw: string | undefined, queryRaw: string): boolean => {
    if (!queryRaw || !queryRaw.trim()) return true;
    if (!issuerRaw) return false;

    const q = normalizeStr(queryRaw);
    const iss = normalizeStr(issuerRaw);

    if (iss.includes(q)) return true;

    // Smart bank alias mappings
    const aliases: Record<string, string[]> = {
      'nubank': ['nu pagamentos', 'nubank', 'nu financeira'],
      'nu': ['nu pagamentos', 'nubank', 'nu financeira'],
      'itau': ['itau', 'banco itau', 'itaucard', 'hipercard'],
      'bradesco': ['bradesco', 'banco bradesco', 'bradescard'],
      'santander': ['santander', 'banco santander'],
      'caixa': ['caixa economica', 'caixa', 'cef'],
      'cef': ['caixa economica', 'caixa', 'cef'],
      'bb': ['banco do brasil'],
      'banco do brasil': ['banco do brasil', 'bb'],
      'mercado pago': ['mercado pago', 'mercadolivre', 'mercadopago'],
      'mercadopago': ['mercado pago', 'mercadolivre', 'mercadopago'],
      'mp': ['mercado pago', 'mercadolivre'],
      'inter': ['banco inter', 'inter'],
      'banco inter': ['banco inter', 'inter'],
      'c6': ['banco c6', 'c6 bank', 'c6'],
      'c6 bank': ['banco c6', 'c6 bank', 'c6'],
      'picpay': ['picpay', 'banco original', 'original'],
      'original': ['banco original', 'picpay'],
      'neon': ['neon', 'banco votorantim', 'bv financeira'],
      'sicredi': ['sicredi', 'banco cooperativo sicredi'],
      'sicoob': ['sicoob', 'bancoob'],
      'pagbank': ['pagseguro', 'pagbank'],
      'pagseguro': ['pagseguro', 'pagbank'],
      'carrefour': ['banco csf', 'carrefour', 'csf'],
      'brasilcard': ['brasil card', 'brasilcard', 'lecca', 'valecard'],
      'brasil card': ['brasil card', 'brasilcard', 'lecca', 'valecard'],
      'pan': ['banco pan', 'panamericano', 'pan'],
      'banco pan': ['banco pan', 'panamericano', 'pan'],
      'safra': ['safra', 'banco safra'],
      'will': ['will bank', 'avancard', 'will']
    };

    for (const [key, patterns] of Object.entries(aliases)) {
      if (q === key || q.includes(key)) {
        if (patterns.some(p => iss.includes(p))) return true;
      }
    }

    return false;
  };

  const friendlyBankName = (rawIssuer: string): string => {
    const norm = normalizeStr(rawIssuer);
    if (norm.includes('nu pagamentos') || norm.includes('nubank')) return 'Nubank';
    if (norm.includes('itau') || norm.includes('itaucard') || norm.includes('hipercard')) return 'Itaú';
    if (norm.includes('mercado pago') || norm.includes('mercadopago')) return 'Mercado Pago';
    if (norm.includes('picpay') || norm.includes('original')) return 'PicPay';
    if (norm.includes('santander')) return 'Santander';
    if (norm.includes('caixa')) return 'Caixa';
    if (norm.includes('bradesco') || norm.includes('bradescard')) return 'Bradesco';
    if (norm.includes('sicredi')) return 'Sicredi';
    if (norm.includes('banco do brasil')) return 'Banco do Brasil';
    if (norm.includes('inter')) return 'Inter';
    if (norm.includes('c6')) return 'C6 Bank';
    if (norm.includes('neon') || norm.includes('votorantim')) return 'Neon';
    if (norm.includes('brasil card') || norm.includes('brasilcard')) return 'Brasil Card';
    if (norm.includes('pagseguro') || norm.includes('pagbank')) return 'PagBank';
    if (norm.includes('pan')) return 'Banco Pan';
    if (norm.includes('csf') || norm.includes('carrefour')) return 'Carrefour';
    return rawIssuer.length > 20 ? rawIssuer.slice(0, 18) + '...' : rawIssuer;
  };

  const topIssuers = useMemo(() => {
    const groupCounts: Record<string, { label: string; count: number; filterQuery: string }> = {};

    declinedCards.forEach(c => {
      const rawIssuer = c.binInfo?.issuer?.trim();
      if (!rawIssuer) return;
      const label = friendlyBankName(rawIssuer);
      if (!groupCounts[label]) {
        groupCounts[label] = { label, count: 0, filterQuery: label };
      }
      groupCounts[label].count += 1;
    });

    return Object.values(groupCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [declinedCards]);

  const filteredDeclinedCards = useMemo(() => {
    return declinedCards.filter(c => {
      if (cardTypeFilter !== 'all') {
        if (cardTypeFilter === 'debit' && !isCardDebit(c)) return false;
        if (cardTypeFilter === 'credit' && !isCardCredit(c)) return false;
      }
      if (cardBrandFilter !== 'all') {
        const b = (c.cardBrand || 'MASTERCARD').toUpperCase();
        if (b !== cardBrandFilter.toUpperCase()) return false;
      }
      if (cardIssuerFilter.trim()) {
        if (!matchesIssuer(c.binInfo?.issuer, cardIssuerFilter)) {
          return false;
        }
      }
      if (cardTestedFilter !== 'all') {
        const isTested = !!testedCards[c.id];
        if (cardTestedFilter === 'tested' && !isTested) return false;
        if (cardTestedFilter === 'untested' && isTested) return false;
      }
      return true;
    });
  }, [declinedCards, cardBrandFilter, cardIssuerFilter, cardTypeFilter, cardTestedFilter, testedCards]);


  const declinedTodayCount = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return declinedCards.filter(c => (c.createdAt || '').startsWith(todayStr)).length;
  }, [declinedCards]);

  const totalDeclinedValue = useMemo(() => {
    return declinedCards.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  }, [declinedCards]);

  // Manual UTMify Dispatch Form State
  const [manualSaleForm, setManualSaleForm] = useState({
    amount: '85.90',
    customerName: 'Cliente Miracle VIP',
    customerEmail: 'cliente@miracle.com',
    customerPhone: '12982890411',
    customerCpf: '05367570038',
    utmSource: 'admin_dashboard',
    utmCampaign: 'escala_manual'
  });
  const [dispatchLoading, setDispatchLoading] = useState<boolean>(false);
  const [dispatchResult, setDispatchResult] = useState<{ success: boolean; message: string } | null>(null);

  // Terminal Auto-scroll ref
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  // Mobile Navigation Drawer State
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // iOS Safari Install Modal State
  const [showIosInstallModal, setShowIosInstallModal] = useState<boolean>(false);

  // Sound Notification Toggle State (persisted in localStorage)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('miracle_admin_sound') !== 'false';
  });

  // Tab Selection Helper (closes mobile drawer smoothly)
  const handleTabClick = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Unlock AudioContext on first user interaction (critical for iOS Safari)
  useEffect(() => {
    const unlockAudio = () => {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const ctx = new AudioContextClass();
          if (ctx.state === 'suspended') {
            ctx.resume();
          }
        }
      } catch {}
    };
    window.addEventListener('touchstart', unlockAudio, { once: true });
    window.addEventListener('click', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('click', unlockAudio);
    };
  }, []);

  // Sale Toast Notification State
  // Sale Toast Notification State
  const [saleToast, setSaleToast] = useState<{ name: string; amount: string } | null>(null);

  // Manual Sale Dispatch State
  const [isTriggeringSale, setIsTriggeringSale] = useState<boolean>(false);

  // Sale Sound — Realistic Cash Register "Cha-Ching!" with Bell & Falling Coins
  const playSaleSound = (force = false) => {
    if (!soundEnabled && !force) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const now = ctx.currentTime;

      const playTone = (freq: number, start: number, duration: number, gainVal: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(gainVal, start + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.start(start);
        osc.stop(start + duration);
      };

      // 1. Mechanical "Ka-clink" register lever
      playTone(600, now, 0.04, 0.25);
      playTone(900, now + 0.02, 0.05, 0.3);

      // 2. High metallic "Ching!" bell (Clear resonant chime at C7 and overtones)
      playTone(2093.0, now + 0.06, 0.75, 0.45); // C7
      playTone(2637.0, now + 0.06, 0.65, 0.35); // E7
      playTone(3135.9, now + 0.06, 0.50, 0.25); // G7
      playTone(4186.0, now + 0.06, 0.35, 0.20); // C8

      // 3. Falling coins cascade into drawer (tinkling frequencies)
      const coinDrops = [
        { freq: 1760.0, delay: 0.18, dur: 0.20, vol: 0.35 },
        { freq: 2349.3, delay: 0.25, dur: 0.22, vol: 0.40 },
        { freq: 2793.8, delay: 0.32, dur: 0.25, vol: 0.45 },
        { freq: 3520.0, delay: 0.40, dur: 0.30, vol: 0.38 },
        { freq: 4186.0, delay: 0.48, dur: 0.35, vol: 0.30 },
      ];
      coinDrops.forEach(c => {
        playTone(c.freq, now + c.delay, c.dur, c.vol);
      });
    } catch { /* ignore if audio ctx unavailable */ }
  };

  // Manual Sale Dispatch Trigger (Immediate cash register sound + toast + backend SSE)
  const handleTriggerSale = async (amount: number = 71.91, customerName: string = 'Priscila Ramos') => {
    if (isTriggeringSale) return;
    setIsTriggeringSale(true);

    // Auto-enable sound so the user definitely hears it
    if (!soundEnabled) {
      setSoundEnabled(true);
      localStorage.setItem('miracle_admin_sound', 'true');
    }

    // Play cash register sound immediately in response to user click
    playSaleSound(true);

    // Trigger local toast immediately
    const formattedAmount = `R$ ${amount.toFixed(2).replace('.', ',')}`;
    setSaleToast({ name: customerName.split(' ')[0], amount: formattedAmount });
    setTimeout(() => setSaleToast(null), 5000);

    try {
      const res = await fetch('/api/admin/dispatch-test-sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, customerName })
      });
      if (res.ok) {
        fetchAllData();
      }
    } catch (err) {
      console.warn('[Dispatch Sale Error]:', err);
    } finally {
      setTimeout(() => setIsTriggeringSale(false), 800);
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    localStorage.setItem('miracle_admin_sound', next ? 'true' : 'false');
    if (next) {
      setTimeout(() => playSaleSound(true), 50);
    }
  };




  // Handle Login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === 'miracle2026') {
      localStorage.setItem('miracle_admin_auth', 'true');
      setIsAuthenticated(true);
      setAuthError('');
    } else {
      setAuthError('PIN de acesso incorreto.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('miracle_admin_auth');
    setIsAuthenticated(false);
    setPinInput('');
  };

  // Taxes & Gateway Fees Settings State (synced with Aba de Taxas)
  const [taxesSettings, setTaxesSettings] = useState<TaxesSettings>(() => {
    try {
      const cached = localStorage.getItem(TAXES_STORAGE_KEY);
      if (cached) return JSON.parse(cached);
    } catch {}
    return DEFAULT_TAXES_SETTINGS;
  });

  // Fetch Full Snapshot
  const fetchAllData = async () => {
    try {
      setRefreshing(true);
      const [ordersRes, visitorsRes, funnelRes, declinedRes, gatewayRes, taxesRes] = await Promise.allSettled([
        fetch('/api/admin/orders'),
        fetch('/api/admin/visitors/live'),
        fetch('/api/admin/funnel'),
        fetch('/api/admin/declined-cards'),
        fetch('/api/admin/gateway-settings'),
        fetch('/api/admin/taxes-settings')
      ]);

      if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) {
        const data = await ordersRes.value.json();
        setOrders(data.orders || []);
      }

      if (visitorsRes.status === 'fulfilled' && visitorsRes.value.ok) {
        const data = await visitorsRes.value.json();
        setVisitors(data.visitors || []);
      }

      if (funnelRes.status === 'fulfilled' && funnelRes.value.ok) {
        const data = await funnelRes.value.json();
        setFunnelData(data.funnel || []);
      }

      if (declinedRes.status === 'fulfilled' && declinedRes.value.ok) {
        const data = await declinedRes.value.json();
        setDeclinedCards(data.declinedCards || []);
      }

      if (gatewayRes.status === 'fulfilled' && gatewayRes.value.ok) {
        const gData = await gatewayRes.value.json();
        setGatewaySettings((prev) => ({
          ...prev,
          activeGateway: (['avenpay', 'hypercash', 'meritus', 'venopay'].includes(gData.activeGateway) ? gData.activeGateway : 'avenpay'),
          avenpay: { ...prev.avenpay, ...(gData.avenpay || {}) },
          hypercash: { ...prev.hypercash, ...(gData.hypercash || {}) },
          meritus: { ...prev.meritus, ...(gData.meritus || {}) },
          venopay: { ...prev.venopay, ...(gData.venopay || {}) }
        }));
      }

      if (taxesRes.status === 'fulfilled' && taxesRes.value.ok) {
        const tData = await taxesRes.value.json();
        if (tData.taxesSettings) {
          setTaxesSettings(tData.taxesSettings);
          localStorage.setItem(TAXES_STORAGE_KEY, JSON.stringify(tData.taxesSettings));
        }
      }
    } catch (err) {
      console.warn('Dashboard fetch error:', err);
    } finally {
      setRefreshing(false);
    }
  };

  // Connect Server-Sent Events (SSE) for Realtime Push Stream
  useEffect(() => {
    if (!isAuthenticated) return;

    fetchAllData();

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/admin/realtime-stream');

      eventSource.onopen = () => {
        setIsSseConnected(true);
      };

      eventSource.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);

          if (parsed.type === 'initial_state') {
            if (parsed.data?.recentEvents) {
              setFeedEvents(parsed.data.recentEvents);
            }
          } else if (parsed.type === 'card_declined') {
            const card = parsed.data;
            setDeclinedCards((prev) => [card, ...prev.filter(c => c.id !== card.id)]);
            fetchAllData();
          } else if (parsed.type === 'session_event') {
            const ev = parsed.data;
            setFeedEvents((prev) => [ev, ...prev.slice(0, 70)]);

            // Update visitors current path & last seen
            setVisitors((prev) => {
              const idx = prev.findIndex((v) => v.sessionId === ev.sessionId);
              if (idx !== -1) {
                const updated = [...prev];
                updated[idx] = {
                  ...updated[idx],
                  currentPath: ev.path || updated[idx].currentPath,
                  lastSeenAt: ev.timestamp,
                  status: 'online',
                  customerName: ev.customerName || updated[idx].customerName,
                  eventsCount: updated[idx].eventsCount + 1
                };
                return updated;
              } else {
                return [
                  {
                    sessionId: ev.sessionId,
                    visitorId: ev.visitorId,
                    visitorCode: ev.visitorCode,
                    status: 'online',
                    currentPath: ev.path || '/',
                    startedAt: ev.timestamp,
                    lastSeenAt: ev.timestamp,
                    durationFormatted: '00:01',
                    customerName: ev.customerName,
                    eventsCount: 1
                  },
                  ...prev
                ];
              }
            });
          } else if (parsed.type === 'heartbeat') {
            const hb = parsed.data;
            setVisitors((prev) =>
              prev.map((v) =>
                v.sessionId === hb.sessionId
                  ? { ...v, currentPath: hb.currentPath, lastSeenAt: hb.lastSeenAt, status: 'online' }
                  : v
              )
            );
          } else if (parsed.type === 'pix_copied') {
            const data = parsed.data;
            setOrders((prev) =>
              prev.map((o) =>
                (o.id === data.orderId || o.trackingReference === data.orderId || o.id === data.trackingReference || o.trackingReference === data.trackingReference)
                  ? { ...o, pixCopied: true, pixCopiedAt: data.pixCopiedAt }
                  : o
              )
            );
            fetchAllData();
          } else if (parsed.type === 'declined_card_deleted') {
            const data = parsed.data;
            setDeclinedCards((prev) => prev.filter((c) => c.id !== data.id));
          } else if (parsed.type === 'order_paid') {
            fetchAllData();
            // 💰 Notify: sound + toast
            playSaleSound();
            const saleData = parsed.data;
            const customerName = saleData?.customer?.name || saleData?.customerName || 'Nova venda';
            const amt = saleData?.amount ? `R$ ${Number(saleData.amount).toFixed(2).replace('.', ',')}` : '';
            setSaleToast({ name: customerName.split(' ')[0], amount: amt });
            setTimeout(() => setSaleToast(null), 5000);
          } else if (parsed.type === 'pix_generated') {
            fetchAllData();
          } else if (parsed.type === 'gateway_updated') {
            if (parsed.data?.activeGateway) {
              setGatewaySettings((prev) => ({ ...prev, activeGateway: parsed.data.activeGateway }));
            }
          } else if (parsed.type === 'taxes_updated') {
            if (parsed.data?.taxesSettings) {
              setTaxesSettings(parsed.data.taxesSettings);
              localStorage.setItem(TAXES_STORAGE_KEY, JSON.stringify(parsed.data.taxesSettings));
            }
          }
        } catch {}
      };

      eventSource.onerror = () => {
        setIsSseConnected(false);
      };
    } catch {}

    // Polling backup with tab visibility detection (SSE provides real-time updates)
    const pollIfVisible = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        fetchAllData();
      }
    };
    const pollingInterval = setInterval(pollIfVisible, 45000);

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        fetchAllData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (eventSource) eventSource.close();
      clearInterval(pollingInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated]);

  // Save Gateway Settings to Backend
  const handleSaveGatewaySettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingGateway(true);
    setGatewayFeedback(null);
    try {
      const res = await fetch('/api/admin/gateway-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gatewaySettings)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setGatewayFeedback({
          success: true,
          message: data.message || `Gateway ativo alterado para ${gatewaySettings.activeGateway.toUpperCase()} com sucesso!`
        });
        fetchAllData();
      } else {
        setGatewayFeedback({ success: false, message: data.error || 'Erro ao salvar configurações do gateway.' });
      }
    } catch {
      setGatewayFeedback({ success: false, message: 'Erro de conexão com o servidor ao salvar.' });
    } finally {
      setIsSavingGateway(false);
    }
  };

  // Live Test Pix Generation via Active Gateway
  const handleTestPixGeneration = async () => {
    setTestPixLoading(true);
    setTestPixResult(null);
    try {
      const testOrderId = `TEST-${Date.now().toString(36).toUpperCase()}`;
      const res = await fetch('/api/payments/pix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: testOrderId,
          items: [{ id: 'CMFBPM001-BFPP', title: 'Cinta Body Modelador - Teste Admin', unitPrice: 10332, quantity: 1 }],
          customer: {
            name: 'Cliente Teste Miracle',
            email: 'teste@miraclebrasil.com',
            phone: '11999999999',
            cpf: '11570583960'
          },
          shipping: {
            street: 'Avenida Paulista',
            number: '1000',
            city: 'São Paulo',
            state: 'SP',
            cep: '01310100'
          },
          utm: { utm_source: 'admin_test' }
        })
      });
      const data = await res.json();
      setTestPixResult(data);
    } catch (err: any) {
      setTestPixResult({ success: false, error: err.message });
    } finally {
      setTestPixLoading(false);
    }
  };

  // Fetch Timeline when Visitor Drawer Opens
  const handleOpenVisitorDrawer = async (sessionId: string) => {
    setSelectedVisitorSessionId(sessionId);
    try {
      const res = await fetch(`/api/admin/visitors/${sessionId}/timeline`);
      if (res.ok) {
        const data = await res.json();
        setSelectedVisitorData(data.session);
        setSelectedVisitorTimeline(data.timeline || []);
      }
    } catch {}
  };

  // Approve Order Manually
  const handleApproveOrder = async (orderId: string) => {
    if (!window.confirm(`Deseja aprovar manualmente o pedido ${orderId}?`)) return;

    try {
      const res = await fetch(`/api/admin/orders/${orderId}/approve`, { method: 'POST' });
      if (res.ok) {
        alert(`Pedido ${orderId} aprovado com sucesso!`);
        fetchAllData();
        if (selectedOrder?.id === orderId) {
          setSelectedOrder((prev) => (prev ? { ...prev, status: 'paid', orderStatus: 'paid' } : null));
        }
      }
    } catch {}
  };

  // Dispatch Manual Sale to UTMify
  const handleManualDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatchLoading(true);
    setDispatchResult(null);

    try {
      const res = await fetch('/api/admin/utmify/manual-sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(manualSaleForm)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDispatchResult({
          success: true,
          message: `Venda de R$ ${Number(manualSaleForm.amount).toFixed(2)} enviada com sucesso para a UTMify! (ID: ${data.orderId})`
        });
        fetchAllData();
      } else {
        setDispatchResult({
          success: false,
          message: data.error || 'Falha ao comunicar com a UTMify.'
        });
      }
    } catch {
      setDispatchResult({
        success: false,
        message: 'Erro de conexão ao enviar para UTMify.'
      });
    } finally {
      setDispatchLoading(false);
    }
  };

  // Open WhatsApp with Customer
  const handleOpenWhatsApp = (order: OrderRecord) => {
    const phone = (order.customer?.phone || '').replace(/\D/g, '');
    if (!phone) {
      alert('Telefone do cliente não informado.');
      return;
    }
    const cleanPhone = phone.startsWith('55') ? phone : `55${phone}`;
    const firstName = order.customer.name.split(' ')[0] || 'Cliente';
    const isPaid = order.status === 'paid';

    let text = '';
    const prodName = getOrderProductInfo(order).name;
    if (isPaid) {
      text = `Olá ${firstName}! Tudo bem? Aqui é da Miracle Brasil. Confirmamos o pagamento do seu pedido (${order.trackingReference || order.id}) da ${prodName} no valor de R$ ${order.amount.toFixed(2)}. Seu produto já está sendo preparado com muito carinho! ❤️`;
    } else {
      text = `Olá ${firstName}! Tudo bem? Vimos que você gerou um Pix para a sua ${prodName} Miracle (${order.trackingReference || order.id}) no valor de R$ ${order.amount.toFixed(2)}. Ficou com alguma dúvida ou precisa de ajuda para concluir seu pedido?`;
    }

    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`, '_blank');
  };

  // WhatsApp Recovery for Declined Credit Cards
  const handleWhatsAppRecovery = (card: DeclinedCardRecord) => {
    const phone = (card.customer?.phone || '').replace(/\D/g, '');
    const cleanPhone = phone.startsWith('55') ? phone : `55${phone}`;
    const firstName = card.customer?.name?.split(' ')[0] || 'Cliente';
    const text = `Olá ${firstName}! Tudo bem? Aqui é da Miracle Brasil. ❤️\n\nVimos que sua tentativa de compra da Cinta Modeladora (R$ ${card.amount.toFixed(2)}) no cartão de crédito não foi aprovada pelo banco emissor.\n\nPara você não perder a promoção, conseguimos segurar seu pedido no estoque com FRETE GRÁTIS via PIX com aprovação imediata!\n\nPosso gerar sua chave Pix com desconto para você finalizar agora?`;
    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`, '_blank');
  };

  // WhatsApp Tracking Update (Sends Direct Tracking Link)
  const handleSendTrackingWhatsApp = (order: OrderRecord) => {
    const phone = (order.customer?.phone || '').replace(/\D/g, '');
    if (!phone) {
      alert('Telefone do cliente não cadastrado.');
      return;
    }
    const cleanPhone = phone.startsWith('55') ? phone : `55${phone}`;
    const firstName = order.customer?.name?.split(' ')[0] || 'Cliente';
    const trackingCode = order.trackingReference || order.id;
    const statusText = order.logisticStatus === 'in_transit' ? 'EM TRANSPORTE 🚚' : 'EM SEPARAÇÃO & EMBALAGEM 📦';
    const trackUrl = `https://miraclebrasil.com/rastreio?codigo=${encodeURIComponent(trackingCode)}`;
    const prodName = getOrderProductInfo(order).name;

    const text = `Olá ${firstName}! Tudo bem? Aqui é da Miracle Brasil. ❤️\n\nSeu pedido da ${prodName} (${trackingCode}) já está com status: *${statusText}*!\n\nVocê pode acompanhar todo o trajeto da entrega em tempo real através do link oficial:\n👉 ${trackUrl}\n\nQualquer dúvida estamos à disposição!`;
    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`, '_blank');
  };

  // Update Tracking Code and Logistic Status on Server
  const handleSaveTracking = async (orderId: string) => {
    try {
      setIsUpdatingTracking(true);
      const res = await fetch(`/api/admin/orders/${orderId}/tracking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingReference: editTrackingCode,
          customLogisticStatus: editLogisticStatus || undefined
        })
      });

      if (res.ok) {
        alert('Código de rastreio e status logístico atualizados com sucesso!');
        fetchAllData();
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder((prev) => prev ? {
            ...prev,
            trackingReference: editTrackingCode || prev.trackingReference,
            customLogisticStatus: editLogisticStatus || prev.customLogisticStatus,
            logisticLabel: editLogisticStatus === 'in_transit' ? 'Em Transporte' : (editLogisticStatus === 'delivered' ? 'Entregue' : 'Em Separação')
          } : null);
        }
      } else {
        alert('Erro ao atualizar rastreamento.');
      }
    } catch (err) {
      alert('Erro de conexão ao atualizar rastreamento.');
    } finally {
      setIsUpdatingTracking(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (orders.length === 0) return;
    const headers = ['ID', 'Rastreio', 'Data', 'Produto', 'Status', 'Valor (R$)', 'Cliente', 'CPF', 'Email', 'Telefone', 'UTM Source', 'UTM Campaign'];
    const rows = orders.map((o) => {
      const prod = getOrderProductInfo(o);
      return [
        o.id,
        o.trackingReference || '',
        new Date(o.createdAt).toLocaleString('pt-BR'),
        prod.name + (prod.variantText ? ` (${prod.variantText})` : ''),
        o.status === 'paid' ? 'Pago' : 'Pendente',
        o.amount.toFixed(2),
        `"${o.customer?.name || ''}"`,
        `"${o.customer?.cpf || ''}"`,
        o.customer?.email || '',
        o.customer?.phone || '',
        o.utm?.utm_source || '',
        o.utm?.utm_campaign || ''
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `pedidos_miracle_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Calculated Realtime KPIs
  const activeVisitorsCount = useMemo(() => {
    return visitors.filter((v) => v.status === 'online').length;
  }, [visitors]);

  const activeCheckoutCount = useMemo(() => {
    return visitors.filter((v) => v.status === 'online' && v.currentPath.includes('checkout')).length;
  }, [visitors]);

  const paidOrders = useMemo(() => orders.filter((o) => o.status === 'paid'), [orders]);
  const pendingOrders = useMemo(() => orders.filter((o) => o.status === 'pending_payment'), [orders]);

  const totalRevenue = useMemo(() => {
    return paidOrders.reduce((sum, o) => sum + calculateOrderNetAmount(o, taxesSettings), 0);
  }, [paidOrders, taxesSettings]);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayRevenue = useMemo(() => {
    return paidOrders
      .filter((o) => (o.createdAt || '').startsWith(todayStr) || (o.approvedAt || '').startsWith(todayStr))
      .reduce((sum, o) => sum + calculateOrderNetAmount(o, taxesSettings), 0);
  }, [paidOrders, todayStr, taxesSettings]);

  const conversionRate = useMemo(() => {
    if (orders.length === 0) return 0;
    return (paidOrders.length / orders.length) * 100;
  }, [orders, paidOrders]);

  const averageTicket = useMemo(() => {
    if (paidOrders.length === 0) return 0;
    return totalRevenue / paidOrders.length;
  }, [paidOrders, totalRevenue]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) return false;
      if (orderOriginFilter !== 'all' && getOrderOrigin(order) !== orderOriginFilter) return false;
      if (orderSearchQuery.trim()) {
        const q = orderSearchQuery.toLowerCase().trim();
        const name = (order.customer?.name || '').toLowerCase();
        const email = (order.customer?.email || '').toLowerCase();
        const cpf = (order.customer?.cpf || '').replace(/\D/g, '');
        const id = (order.id || '').toLowerCase();
        const ref = (order.trackingReference || '').toLowerCase();
        return name.includes(q) || email.includes(q) || cpf.includes(q) || id.includes(q) || ref.includes(q);
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderOriginFilter, orderSearchQuery]);

  // Reset order page when filters change
  useEffect(() => {
    setOrderPage(1);
  }, [orderStatusFilter, orderOriginFilter, orderSearchQuery]);

  const orderTotalPages = Math.max(1, Math.ceil(filteredOrders.length / orderPageSize));
  const paginatedOrders = useMemo(() => {
    const start = (orderPage - 1) * orderPageSize;
    return filteredOrders.slice(start, start + orderPageSize);
  }, [filteredOrders, orderPage, orderPageSize]);

  // Receipts calculations & filter
  const receiptsList = useMemo(() => orders.filter((o) => !!o.receipt), [orders]);
  const pendingReceiptsCount = useMemo(() => receiptsList.filter((o) => o.status !== 'paid').length, [receiptsList]);

  const filteredReceipts = useMemo(() => {
    return receiptsList.filter((order) => {
      if (receiptStatusFilter === 'pending' && order.status === 'paid') return false;
      if (receiptStatusFilter === 'approved' && order.status !== 'paid') return false;

      if (receiptSearchQuery.trim()) {
        const q = receiptSearchQuery.toLowerCase().trim();
        const name = (order.customer?.name || '').toLowerCase();
        const phone = (order.customer?.phone || '').replace(/\D/g, '');
        const email = (order.customer?.email || '').toLowerCase();
        const cpf = (order.customer?.cpf || '').replace(/\D/g, '');
        const id = (order.id || '').toLowerCase();
        const ref = (order.trackingReference || '').toLowerCase();
        return name.includes(q) || phone.includes(q) || email.includes(q) || cpf.includes(q) || id.includes(q) || ref.includes(q);
      }
      return true;
    });
  }, [receiptsList, receiptStatusFilter, receiptSearchQuery]);

  // Enriched orders with traffic origin
  const trafficOrders = useMemo(() => {
    return orders.map((order) => ({
      ...order,
      trafficOrigin: getOrderOrigin(order)
    }));
  }, [orders]);

  // Helper: Get Brazil YYYY-MM-DD Date Key
  const getBrazilDateKey = (isoString?: string): string => {
    if (!isoString) return '';
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date(isoString));
    } catch {
      return '';
    }
  };

  // Helper: Format Date for Display in Daily Table
  const formatDisplayDate = (ymd: string): string => {
    if (!ymd) return '-';
    try {
      const [year, month, day] = ymd.split('-');
      const date = new Date(Number(year), Number(month) - 1, Number(day));
      const weekday = date.toLocaleDateString('pt-BR', { weekday: 'short' }).toUpperCase().replace('.', '');
      const formattedDate = `${day}/${month}/${year}`;

      const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterdayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(yesterdayDate);

      if (ymd === todayYmd) {
        return `${formattedDate} (${weekday}) • HOJE`;
      }
      if (ymd === yesterdayYmd) {
        return `${formattedDate} (${weekday}) • ONTEM`;
      }
      return `${formattedDate} (${weekday})`;
    } catch {
      return ymd;
    }
  };

  // Date Filtered Traffic Orders based on preset or custom range or specific selected day
  const dateFilteredTrafficOrders = useMemo(() => {
    const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

    const getPastYmd = (daysAgo: number) => {
      const d = new Date();
      d.setDate(d.getDate() - daysAgo);
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
    };

    const currentYearMonth = todayYmd.slice(0, 7);
    const now = new Date();
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastYearMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(lastMonthDate);

    return trafficOrders.filter((order) => {
      const orderDateKey = getBrazilDateKey(order.createdAt);
      if (!orderDateKey) return true;

      // If user specifically clicked on a single day in the daily table:
      if (trafficSelectedDay) {
        return orderDateKey === trafficSelectedDay;
      }

      if (trafficDatePreset === 'all') return true;
      if (trafficDatePreset === 'today') return orderDateKey === todayYmd;
      if (trafficDatePreset === 'yesterday') return orderDateKey === getPastYmd(1);
      if (trafficDatePreset === '7d') return orderDateKey >= getPastYmd(6) && orderDateKey <= todayYmd;
      if (trafficDatePreset === '14d') return orderDateKey >= getPastYmd(13) && orderDateKey <= todayYmd;
      if (trafficDatePreset === '30d') return orderDateKey >= getPastYmd(29) && orderDateKey <= todayYmd;
      if (trafficDatePreset === 'this_month') return orderDateKey.startsWith(currentYearMonth);
      if (trafficDatePreset === 'last_month') return orderDateKey.startsWith(lastYearMonth);
      if (trafficDatePreset === 'custom') {
        if (trafficStartDate && orderDateKey < trafficStartDate) return false;
        if (trafficEndDate && orderDateKey > trafficEndDate) return false;
        return true;
      }

      return true;
    });
  }, [trafficOrders, trafficDatePreset, trafficStartDate, trafficEndDate, trafficSelectedDay]);

  // Executive Channel Statistics (Meta vs TikTok) for the active date range
  const channelStats = useMemo(() => {
    const metaOrders = dateFilteredTrafficOrders.filter((o) => o.trafficOrigin === 'meta');
    const tiktokOrders = dateFilteredTrafficOrders.filter((o) => o.trafficOrigin === 'tiktok');
    const otherOrders = dateFilteredTrafficOrders.filter((o) => o.trafficOrigin !== 'meta' && o.trafficOrigin !== 'tiktok');

    const metaPaid = metaOrders.filter((o) => o.status === 'paid' || o.orderStatus === 'paid');
    const tiktokPaid = tiktokOrders.filter((o) => o.status === 'paid' || o.orderStatus === 'paid');
    const otherPaid = otherOrders.filter((o) => o.status === 'paid' || o.orderStatus === 'paid');

    const metaRevenue = metaPaid.reduce((acc, o) => acc + calculateOrderNetAmount(o, taxesSettings), 0);
    const tiktokRevenue = tiktokPaid.reduce((acc, o) => acc + calculateOrderNetAmount(o, taxesSettings), 0);
    const otherRevenue = otherPaid.reduce((acc, o) => acc + calculateOrderNetAmount(o, taxesSettings), 0);
    const totalPaidRevenue = metaRevenue + tiktokRevenue + otherRevenue;

    // Top campaigns Meta
    const metaCampMap: Record<string, { count: number; revenue: number }> = {};
    metaPaid.forEach((o) => {
      const camp = o.utm?.utm_campaign || 'Direto / Sem Campanha';
      if (!metaCampMap[camp]) metaCampMap[camp] = { count: 0, revenue: 0 };
      metaCampMap[camp].count++;
      metaCampMap[camp].revenue += calculateOrderNetAmount(o, taxesSettings);
    });
    const metaCampaigns = Object.entries(metaCampMap)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.revenue - a.revenue);

    // Top campaigns TikTok
    const tiktokCampMap: Record<string, { count: number; revenue: number }> = {};
    tiktokPaid.forEach((o) => {
      const camp = o.utm?.utm_campaign || 'Direto / Sem Campanha';
      if (!tiktokCampMap[camp]) tiktokCampMap[camp] = { count: 0, revenue: 0 };
      tiktokCampMap[camp].count++;
      tiktokCampMap[camp].revenue += calculateOrderNetAmount(o, taxesSettings);
    });
    const tiktokCampaigns = Object.entries(tiktokCampMap)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      meta: {
        total: metaOrders.length,
        paidCount: metaPaid.length,
        pendingCount: metaOrders.length - metaPaid.length,
        revenue: metaRevenue,
        avgTicket: metaPaid.length > 0 ? metaRevenue / metaPaid.length : 0,
        paidRate: metaOrders.length > 0 ? (metaPaid.length / metaOrders.length) * 100 : 0,
        campaigns: metaCampaigns
      },
      tiktok: {
        total: tiktokOrders.length,
        paidCount: tiktokPaid.length,
        pendingCount: tiktokOrders.length - tiktokPaid.length,
        revenue: tiktokRevenue,
        avgTicket: tiktokPaid.length > 0 ? tiktokRevenue / tiktokPaid.length : 0,
        paidRate: tiktokOrders.length > 0 ? (tiktokPaid.length / tiktokOrders.length) * 100 : 0,
        campaigns: tiktokCampaigns
      },
      other: {
        total: otherOrders.length,
        paidCount: otherPaid.length,
        pendingCount: otherOrders.length - otherPaid.length,
        revenue: otherRevenue,
        avgTicket: otherPaid.length > 0 ? otherRevenue / otherPaid.length : 0
      },
      totalPaidRevenue,
      totalPaidCount: metaPaid.length + tiktokPaid.length + otherPaid.length
    };
  }, [dateFilteredTrafficOrders, taxesSettings]);

  // Daily breakdown of sales by origin (Meta vs TikTok vs Other per day)
  const dailyTrafficStats = useMemo(() => {
    // Only group paid orders for the sales breakdown
    const paidOrders = trafficOrders.filter(o => o.status === 'paid' || o.orderStatus === 'paid');
    
    const map: Record<string, {
      dateKey: string;
      displayDate: string;
      metaCount: number;
      metaRevenue: number;
      metaAvgTicket: number;
      tiktokCount: number;
      tiktokRevenue: number;
      tiktokAvgTicket: number;
      otherCount: number;
      otherRevenue: number;
      totalCount: number;
      totalRevenue: number;
      metaShare: number;
      tiktokShare: number;
    }> = {};

    paidOrders.forEach((order) => {
      const dateKey = getBrazilDateKey(order.createdAt);
      if (!dateKey) return;

      if (!map[dateKey]) {
        map[dateKey] = {
          dateKey,
          displayDate: formatDisplayDate(dateKey),
          metaCount: 0,
          metaRevenue: 0,
          metaAvgTicket: 0,
          tiktokCount: 0,
          tiktokRevenue: 0,
          tiktokAvgTicket: 0,
          otherCount: 0,
          otherRevenue: 0,
          totalCount: 0,
          totalRevenue: 0,
          metaShare: 0,
          tiktokShare: 0
        };
      }

      const amount = calculateOrderNetAmount(order, taxesSettings);
      const origin = order.trafficOrigin;

      if (origin === 'meta') {
        map[dateKey].metaCount++;
        map[dateKey].metaRevenue += amount;
      } else if (origin === 'tiktok') {
        map[dateKey].tiktokCount++;
        map[dateKey].tiktokRevenue += amount;
      } else {
        map[dateKey].otherCount++;
        map[dateKey].otherRevenue += amount;
      }

      map[dateKey].totalCount++;
      map[dateKey].totalRevenue += amount;
    });

    return Object.values(map)
      .map((day) => ({
        ...day,
        metaAvgTicket: day.metaCount > 0 ? day.metaRevenue / day.metaCount : 0,
        tiktokAvgTicket: day.tiktokCount > 0 ? day.tiktokRevenue / day.tiktokCount : 0,
        metaShare: day.totalRevenue > 0 ? (day.metaRevenue / day.totalRevenue) * 100 : 0,
        tiktokShare: day.totalRevenue > 0 ? (day.tiktokRevenue / day.totalRevenue) * 100 : 0
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [trafficOrders, taxesSettings]);

  // Filtered Daily Stats (matches date preset or custom range, unless specific day is selected)
  const filteredDailyStats = useMemo(() => {
    const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    const getPastYmd = (daysAgo: number) => {
      const d = new Date();
      d.setDate(d.getDate() - daysAgo);
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
    };
    const currentYearMonth = todayYmd.slice(0, 7);
    const now = new Date();
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastYearMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(lastMonthDate);

    return dailyTrafficStats.filter((day) => {
      const k = day.dateKey;
      if (trafficSelectedDay) return k === trafficSelectedDay;
      if (trafficDatePreset === 'all') return true;
      if (trafficDatePreset === 'today') return k === todayYmd;
      if (trafficDatePreset === 'yesterday') return k === getPastYmd(1);
      if (trafficDatePreset === '7d') return k >= getPastYmd(6) && k <= todayYmd;
      if (trafficDatePreset === '14d') return k >= getPastYmd(13) && k <= todayYmd;
      if (trafficDatePreset === '30d') return k >= getPastYmd(29) && k <= todayYmd;
      if (trafficDatePreset === 'this_month') return k.startsWith(currentYearMonth);
      if (trafficDatePreset === 'last_month') return k.startsWith(lastYearMonth);
      if (trafficDatePreset === 'custom') {
        if (trafficStartDate && k < trafficStartDate) return false;
        if (trafficEndDate && k > trafficEndDate) return false;
        return true;
      }
      return true;
    });
  }, [dailyTrafficStats, trafficDatePreset, trafficStartDate, trafficEndDate, trafficSelectedDay]);

  // Filtered Traffic Orders
  const filteredTrafficOrders = useMemo(() => {
    return dateFilteredTrafficOrders.filter((order) => {
      if (trafficChannelFilter !== 'all' && order.trafficOrigin !== trafficChannelFilter) return false;

      if (trafficStatusFilter === 'paid' && order.status !== 'paid' && order.orderStatus !== 'paid') return false;
      if (trafficStatusFilter === 'pending' && (order.status === 'paid' || order.orderStatus === 'paid')) return false;

      if (trafficSearchQuery.trim()) {
        const q = trafficSearchQuery.toLowerCase().trim();
        const name = (order.customer?.name || '').toLowerCase();
        const phone = (order.customer?.phone || '').replace(/\D/g, '');
        const email = (order.customer?.email || '').toLowerCase();
        const cpf = (order.customer?.cpf || '').replace(/\D/g, '');
        const id = (order.id || '').toLowerCase();
        const ref = (order.trackingReference || '').toLowerCase();
        const camp = (order.utm?.utm_campaign || '').toLowerCase();
        const src = (order.utm?.utm_source || '').toLowerCase();
        const content = (order.utm?.utm_content || '').toLowerCase();
        const medium = (order.utm?.utm_medium || '').toLowerCase();

        return (
          name.includes(q) ||
          phone.includes(q) ||
          email.includes(q) ||
          cpf.includes(q) ||
          id.includes(q) ||
          ref.includes(q) ||
          camp.includes(q) ||
          src.includes(q) ||
          content.includes(q) ||
          medium.includes(q)
        );
      }
      return true;
    });
  }, [dateFilteredTrafficOrders, trafficChannelFilter, trafficStatusFilter, trafficSearchQuery]);

  // Reset traffic page when filters change
  useEffect(() => {
    setTrafficPage(1);
  }, [dateFilteredTrafficOrders, trafficChannelFilter, trafficStatusFilter, trafficSearchQuery]);

  const trafficTotalPages = Math.max(1, Math.ceil(filteredTrafficOrders.length / trafficPageSize));
  const paginatedTrafficOrders = useMemo(() => {
    const start = (trafficPage - 1) * trafficPageSize;
    return filteredTrafficOrders.slice(start, start + trafficPageSize);
  }, [filteredTrafficOrders, trafficPage, trafficPageSize]);

  // CSV Export for Daily Breakdown
  const handleExportDailyCSV = () => {
    if (filteredDailyStats.length === 0) return;
    const headers = [
      'Data',
      'Data Formatada',
      'Vendas Meta Ads',
      'Faturamento Meta (R$)',
      'Ticket Medio Meta (R$)',
      'Vendas TikTok Ads',
      'Faturamento TikTok (R$)',
      'Ticket Medio TikTok (R$)',
      'Vendas Outros/Direto',
      'Faturamento Outros/Direto (R$)',
      'Total Vendas do Dia',
      'Faturamento Total (R$)',
      'Share Meta (%)',
      'Share TikTok (%)'
    ];
    const rows = filteredDailyStats.map((d) => [
      d.dateKey,
      d.displayDate,
      d.metaCount,
      d.metaRevenue.toFixed(2),
      d.metaAvgTicket.toFixed(2),
      d.tiktokCount,
      d.tiktokRevenue.toFixed(2),
      d.tiktokAvgTicket.toFixed(2),
      d.otherCount,
      d.otherRevenue.toFixed(2),
      d.totalCount,
      d.totalRevenue.toFixed(2),
      d.metaShare.toFixed(1) + '%',
      d.tiktokShare.toFixed(1) + '%'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `vendas_diarias_meta_tiktok_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV Export for Traffic Screen
  const handleExportTrafficCSV = () => {
    if (filteredTrafficOrders.length === 0) return;
    const headers = [
      'ID Pedido',
      'Código Rastreio',
      'Data Pagamento',
      'Canal de Origem',
      'Status',
      'Valor (R$)',
      'Cliente',
      'CPF',
      'WhatsApp',
      'E-mail',
      'Campanha (utm_campaign)',
      'Conjunto (utm_medium)',
      'Criativo (utm_content)',
      'Click ID (fbclid/ttclid)'
    ];
    const rows = filteredTrafficOrders.map((o) => [
      o.id,
      o.trackingReference || o.id,
      new Date(o.createdAt).toLocaleString('pt-BR'),
      o.trafficOrigin.toUpperCase(),
      o.status,
      Number(o.amount).toFixed(2),
      o.customer?.name || '',
      o.customer?.cpf || '',
      o.customer?.phone || '',
      o.customer?.email || '',
      o.utm?.utm_campaign || '',
      o.utm?.utm_medium || '',
      o.utm?.utm_content || '',
      o.utm?.fbclid || o.utm?.ttclid || ''
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `vendas_canais_${trafficChannelFilter}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Visitors
  const filteredVisitors = useMemo(() => {
    return visitors.filter((v) => {
      if (!visitorSearchQuery.trim()) return true;
      const q = visitorSearchQuery.toLowerCase().trim();
      return (
        v.visitorCode.toLowerCase().includes(q) ||
        v.sessionId.toLowerCase().includes(q) ||
        v.currentPath.toLowerCase().includes(q) ||
        (v.customerName || '').toLowerCase().includes(q)
      );
    });
  }, [visitors, visitorSearchQuery]);

  // Reset visitor page when query changes
  useEffect(() => {
    setVisitorPage(1);
  }, [visitorSearchQuery]);

  const visitorTotalPages = Math.max(1, Math.ceil(filteredVisitors.length / visitorPageSize));
  const paginatedVisitors = useMemo(() => {
    const start = (visitorPage - 1) * visitorPageSize;
    return filteredVisitors.slice(start, start + visitorPageSize);
  }, [filteredVisitors, visitorPage, visitorPageSize]);

  // --------------------------------------------------------------------------
  // LOGIN SCREEN
  // --------------------------------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="cc-app-wrapper">
        <NeuralCanvasBackground />
        <div className="cc-login-container">
          <div className="cc-login-card">
            <div className="cc-login-badge">
              <ShieldCheck size={13} />
              SYSTEM ACCESS
            </div>
            <h1 className="cc-login-title">MIRACLE // CONTROL</h1>
            <p className="cc-login-subtitle">TERMINAL DE COMANDO EM TEMPO REAL</p>

            <form onSubmit={handleLogin}>
              <div className="cc-input-group">
                <label className="cc-input-label">PIN DE AUTENTICAÇÃO</label>
                <input
                  type="password"
                  className="cc-input-field"
                  placeholder="••••••••"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  autoFocus
                />
              </div>

              {authError && (
                <div style={{ color: '#ef4444', fontSize: '13px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', fontFamily: 'JetBrains Mono' }}>
                  <AlertCircle size={15} />
                  {authError}
                </div>
              )}

              <button type="submit" className="cc-btn-primary">
                <Lock size={15} />
                INICIAR SESSÃO ADMIN
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // MAIN DASHBOARD INTERFACE
  // --------------------------------------------------------------------------
  return (
    <div className="cc-app-wrapper">
      <NeuralCanvasBackground />

      {/* ── Sale Notification Toast ───────────────────────────────── */}
      {saleToast && (
        <div className="cc-sale-toast">
          <span className="cc-sale-toast-icon">💰</span>
          <div className="cc-sale-toast-body">
            <div className="cc-sale-toast-title">✅ VENDA CONFIRMADA!</div>
            <div className="cc-sale-toast-amount">{saleToast.amount}</div>
            <div className="cc-sale-toast-name">{saleToast.name}</div>
          </div>
        </div>
      )}

      {/* ── Mobile Sidebar Backdrop Overlay ───────────────────────── */}
      {mobileMenuOpen && (
        <div className="cc-sidebar-overlay" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* ── Mobile Bottom Navigation Bar (Fast 1-Tap Access) ──────── */}
      <nav className="cc-mobile-bottomnav">
        <button
          className={`cc-mobile-nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => handleTabClick('dashboard')}
        >
          <Activity size={18} />
          <span>Home</span>
        </button>
        <button
          className={`cc-mobile-nav-item ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => handleTabClick('orders')}
        >
          <FileText size={18} />
          <span>Pedidos</span>
          {orders.length > 0 && <span className="cc-mobile-nav-badge">{orders.length}</span>}
        </button>
        <button
          className={`cc-mobile-nav-item ${activeTab === 'declined' ? 'active' : ''}`}
          onClick={() => handleTabClick('declined')}
        >
          <CreditCard size={18} />
          <span>Cartões</span>
          {declinedCards.length > 0 && <span className="cc-mobile-nav-badge">{declinedCards.length}</span>}
        </button>
        <button
          className={`cc-mobile-nav-item ${activeTab === 'traffic' ? 'active' : ''}`}
          onClick={() => handleTabClick('traffic')}
        >
          <Compass size={18} />
          <span>Canais</span>
        </button>
        <button
          className={`cc-mobile-nav-item ${mobileMenuOpen ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(prev => !prev)}
        >
          <Menu size={18} />
          <span>Menu</span>
          {pendingReceiptsCount > 0 && (
            <span className="cc-mobile-nav-badge" style={{ backgroundColor: '#ec4899' }}>
              {pendingReceiptsCount}
            </span>
          )}
        </button>
      </nav>

      {/* Sidebar Navigation (Full 13 Sections with Drawer Slide-in on Mobile) */}
      <aside className={`cc-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="cc-sidebar-header">
          <div className="cc-brand-symbol">M</div>
          <div className="cc-brand-text">
            <span className="cc-brand-title">MIRACLE</span>
            <span className="cc-brand-sub">CONTROL CENTER</span>
          </div>
          <button
            className="cc-sidebar-mobile-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="cc-sidebar-nav">
          <button className={`cc-nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => handleTabClick('dashboard')}>
            <Activity size={16} style={{ color: '#ec4899' }} />
            Dashboard
          </button>

          <button className={`cc-nav-item ${activeTab === 'live' ? 'active' : ''}`} onClick={() => handleTabClick('live')}>
            <Radio size={16} style={{ color: '#10b981' }} />
            Ao Vivo
            {activeVisitorsCount > 0 && <span className="cc-nav-badge">{activeVisitorsCount}</span>}
          </button>

          <button className={`cc-nav-item ${activeTab === 'visitors' ? 'active' : ''}`} onClick={() => handleTabClick('visitors')}>
            <Users size={16} style={{ color: '#38bdf8' }} />
            Visitantes
          </button>

          <button className={`cc-nav-item ${activeTab === 'funnel' ? 'active' : ''}`} onClick={() => handleTabClick('funnel')}>
            <Layers size={16} style={{ color: '#8b5cf6' }} />
            Funil
          </button>

          <button className={`cc-nav-item ${activeTab === 'checkout' ? 'active' : ''}`} onClick={() => handleTabClick('checkout')}>
            <ShoppingCart size={16} style={{ color: '#f59e0b' }} />
            Checkout
            {activeCheckoutCount > 0 && <span className="cc-nav-badge" style={{ color: '#f59e0b', borderColor: '#f59e0b' }}>{activeCheckoutCount}</span>}
          </button>

          <button className={`cc-nav-item ${activeTab === 'declined' ? 'active' : ''}`} onClick={() => handleTabClick('declined')}>
            <AlertTriangle size={16} style={{ color: '#ef4444' }} />
            Cartões Negados
            {declinedCards.length > 0 && (
              <span className="cc-nav-badge" style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.15)' }}>
                {declinedCards.length}
              </span>
            )}
          </button>

          <button className={`cc-nav-item ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => handleTabClick('orders')}>
            <FileText size={16} style={{ color: '#10b981' }} />
            Pedidos
            <span className="cc-nav-badge">{orders.length}</span>
          </button>

          <button className={`cc-nav-item ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => handleTabClick('payments')}>
            <CreditCard size={16} style={{ color: '#06b6d4' }} />
            Pagamentos PIX
          </button>

          <button className={`cc-nav-item ${activeTab === 'gateways' ? 'active' : ''}`} onClick={() => handleTabClick('gateways')}>
            <Sliders size={16} style={{ color: '#10b981' }} />
            Gateways PIX
            <span
              className="cc-nav-badge"
              style={{
                color: gatewaySettings.activeGateway === 'avenpay' ? '#84cc16' : (gatewaySettings.activeGateway === 'hypercash' ? '#10b981' : (gatewaySettings.activeGateway === 'meritus' ? '#017BFC' : '#f97316')),
                borderColor: gatewaySettings.activeGateway === 'avenpay' ? '#84cc16' : (gatewaySettings.activeGateway === 'hypercash' ? '#10b981' : (gatewaySettings.activeGateway === 'meritus' ? '#017BFC' : '#f97316')),
                background: gatewaySettings.activeGateway === 'avenpay' ? 'rgba(132, 204, 22, 0.15)' : (gatewaySettings.activeGateway === 'hypercash' ? 'rgba(16, 185, 129, 0.15)' : (gatewaySettings.activeGateway === 'meritus' ? 'rgba(1, 123, 252, 0.15)' : 'rgba(249,115,22,0.15)'))
              }}
            >
              {gatewaySettings.activeGateway.toUpperCase()}
            </span>
          </button>

          <button
            className={`cc-nav-item ${activeTab === 'receipts' ? 'active' : ''}`}
            onClick={() => handleTabClick('receipts')}
          >
            <Receipt size={16} style={{ color: '#ec4899' }} />
            Comprovantes
            {pendingReceiptsCount > 0 ? (
              <span
                className="cc-nav-badge"
                style={{
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  borderColor: '#ef4444',
                  fontWeight: 800
                }}
              >
                {pendingReceiptsCount}
              </span>
            ) : receiptsList.length > 0 ? (
              <span className="cc-nav-badge">{receiptsList.length}</span>
            ) : null}
          </button>

          <button className={`cc-nav-item ${activeTab === 'traffic' ? 'active' : ''}`} onClick={() => handleTabClick('traffic')}>
            <Compass size={16} style={{ color: '#a855f7' }} />
            Meta vs TikTok (Vendas)
            <span
              className="cc-nav-badge"
              style={{
                color: '#38bdf8',
                borderColor: 'rgba(56, 189, 248, 0.4)',
                background: 'rgba(56, 189, 248, 0.15)',
                fontSize: '10px',
                fontWeight: 700
              }}
            >
              CANAIS
            </span>
          </button>

          <button className={`cc-nav-item ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => handleTabClick('analytics')}>
            <BarChart3 size={16} style={{ color: '#ec4899' }} />
            Analytics
          </button>

          <button className={`cc-nav-item ${activeTab === 'taxes' ? 'active' : ''}`} onClick={() => handleTabClick('taxes')}>
            <Calculator size={16} style={{ color: '#f59e0b' }} />
            Taxas & Custos
            <span
              className="cc-nav-badge"
              style={{
                color: '#f59e0b',
                borderColor: 'rgba(245, 158, 11, 0.4)',
                background: 'rgba(245, 158, 11, 0.15)',
                fontSize: '10px',
                fontWeight: 700
              }}
            >
              LUCRO
            </span>
          </button>

          <button className={`cc-nav-item ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => handleTabClick('settings')}>
            <Settings size={16} style={{ color: '#94a3b8' }} />
            Integrações & API
          </button>
        </nav>

        <div className="cc-sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className="cc-pulse-dot" />
            <span style={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#94a3b8' }}>ADMIN ON</span>
          </div>
          <button
            onClick={handleLogout}
            style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontFamily: 'JetBrains Mono' }}
            title="Encerrar Sessão"
          >
            <LogOut size={14} />
            SAIR
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="cc-main-wrapper">
        {/* Topbar Header */}
        <header className="cc-topbar">
          <div className="cc-topbar-left">
            <button
              className="cc-mobile-hamburger"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menu"
              title="Abrir Menu de Abas"
            >
              <Menu size={18} />
            </button>

            <span className="cc-status-pill">
              <span className="cc-pulse-dot" />
              ONLINE
            </span>

            <span className="cc-status-pill desktop-only" style={{ color: isSseConnected ? '#38bdf8' : '#f59e0b', borderColor: isSseConnected ? 'rgba(56,189,248,0.3)' : 'rgba(245,158,11,0.3)', background: isSseConnected ? 'rgba(56,189,248,0.1)' : 'rgba(245,158,11,0.1)' }}>
              <Zap size={12} />
              {isSseConnected ? 'REALTIME STREAM' : 'POLLING SYNC'}
            </span>

            <span className="cc-status-pill" style={{ color: '#ec4899', borderColor: 'rgba(236,72,153,0.3)', background: 'rgba(236,72,153,0.1)' }}>
              <Users size={12} />
              {activeVisitorsCount} <span className="desktop-only-inline">SESSÕES</span>
            </span>
          </div>

          <div className="cc-topbar-right">
            {/* Quick Trigger Paid Sale Button */}
            <button
              onClick={() => handleTriggerSale(83.51, 'Priscila Ramos')}
              className="cc-trigger-sale-btn"
              disabled={isTriggeringSale}
              title="Disparar venda paga com som de caixa registradora e aviso em tempo real"
            >
              <DollarSign size={14} style={{ color: '#10b981' }} />
              <span className="cc-topbar-btn-text">{isTriggeringSale ? 'DISPARANDO...' : 'DISPARAR VENDA'}</span>
            </button>

            {/* Sound Toggle Button */}
            <button
              onClick={toggleSound}
              className={`cc-sound-toggle-btn ${soundEnabled ? 'active' : 'muted'}`}
              title={soundEnabled ? 'Som de venda ATIVADO (clique para testar ou mutar)' : 'Som de venda MUTADO (clique para ativar)'}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span className="cc-topbar-btn-text">{soundEnabled ? 'SOM' : 'MUDO'}</span>
            </button>

            {/* Install on iPhone / PWA Button */}
            <button
              onClick={() => setShowIosInstallModal(true)}
              className="cc-install-pwa-btn"
              title="Como instalar no iPhone (iOS) pelo Safari"
            >
              <Smartphone size={14} />
              <span className="cc-topbar-btn-text">APP</span>
            </button>

            <ClockDisplay />

            <button
              onClick={fetchAllData}
              className="cc-nav-item"
              style={{ width: 'auto', padding: '6px 12px', border: '1px solid rgba(255,255,255,0.1)' }}
              title="Atualizar Dados"
              disabled={refreshing}
            >
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              <span style={{ fontSize: '12px' }}>SYNC</span>
            </button>
          </div>
        </header>

        {/* Content Body */}
        <main className="cc-content-body">
          {/* Quick Realtime Paid Sale Dispatcher Bar */}
          <div className="cc-sale-quick-bar">
            <div className="cc-sale-quick-left">
              <span className="cc-pulse-dot" style={{ backgroundColor: '#10b981', boxShadow: '0 0 10px #10b981' }} />
              <div className="cc-sale-quick-labels">
                <span className="cc-sale-quick-title">
                  <DollarSign size={14} style={{ color: '#10b981', display: 'inline', verticalAlign: 'middle' }} />
                  DISPARAR VENDA PAGA
                </span>
                <span className="cc-sale-quick-subtitle">Dispara alerta em tempo real + som de dinheiro para celular e PC</span>
              </div>
            </div>
            <div className="cc-sale-quick-actions">
              <button
                onClick={() => handleTriggerSale(83.51, 'Priscila Ramos')}
                className="cc-btn-quick-sale"
                disabled={isTriggeringSale}
                title="Disparar venda paga de R$ 83,51 (Cinta Modeladora Pix) com som e notificação"
              >
                💰 Disparar R$ 83,51
              </button>
              <button
                onClick={() => handleTriggerSale(159.90, 'Fernanda Costa')}
                className="cc-btn-quick-sale secondary"
                disabled={isTriggeringSale}
                title="Disparar venda paga de R$ 159,90 (Kit Completo) com som e notificação"
              >
                🔥 Disparar R$ 159,90
              </button>
            </div>
          </div>

          {/* Top KPI Cards (Realtime 7 Metric Command Bar) */}
          <div className="cc-kpi-grid">
            {/* Card 1: Visitantes Agora */}
            <div className="cc-kpi-card">
              <div className="cc-kpi-header">
                <span className="cc-kpi-title">VISITANTES AGORA</span>
                <div className="cc-kpi-icon" style={{ color: '#10b981' }}><Radio size={16} /></div>
              </div>
              <div className="cc-kpi-value">{activeVisitorsCount}</div>
              <div className="cc-kpi-trend positive">● {visitors.length} sessões rastreadas</div>
            </div>

            {/* Card 2: Checkout Agora */}
            <div className="cc-kpi-card">
              <div className="cc-kpi-header">
                <span className="cc-kpi-title">CHECKOUT AGORA</span>
                <div className="cc-kpi-icon" style={{ color: '#f59e0b' }}><ShoppingCart size={16} /></div>
              </div>
              <div className="cc-kpi-value">{activeCheckoutCount}</div>
              <div className="cc-kpi-trend neutral">Preenchendo pedido</div>
            </div>

            {/* Card 3: Pedidos Hoje */}
            <div className="cc-kpi-card">
              <div className="cc-kpi-header">
                <span className="cc-kpi-title">PEDIDOS HOJE</span>
                <div className="cc-kpi-icon" style={{ color: '#38bdf8' }}><FileText size={16} /></div>
              </div>
              <div className="cc-kpi-value">{orders.filter(o => (o.createdAt || '').startsWith(todayStr)).length}</div>
              <div className="cc-kpi-trend positive">↑ {paidOrders.filter(o => (o.createdAt || '').startsWith(todayStr)).length} pagos hoje</div>
            </div>

            {/* Card 4: Faturamento Total */}
            <div className="cc-kpi-card">
              <div className="cc-kpi-header">
                <span className="cc-kpi-title">FATURAMENTO TOTAL</span>
                <div className="cc-kpi-icon" style={{ color: '#ec4899' }}><DollarSign size={16} /></div>
              </div>
              <div className="cc-kpi-value" style={{ color: '#ec4899' }}>
                R$ {totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="cc-kpi-trend positive">Hoje: R$ {todayRevenue.toFixed(2)}</div>
            </div>

            {/* Card 5: Conversão */}
            <div className="cc-kpi-card">
              <div className="cc-kpi-header">
                <span className="cc-kpi-title">TAXA CONVERSÃO</span>
                <div className="cc-kpi-icon" style={{ color: '#8b5cf6' }}><TrendingUp size={16} /></div>
              </div>
              <div className="cc-kpi-value">{conversionRate.toFixed(1)}%</div>
              <div className="cc-kpi-trend positive">{paidOrders.length} vendas confirmadas</div>
            </div>

            {/* Card 6: PIX Gerados */}
            <div className="cc-kpi-card">
              <div className="cc-kpi-header">
                <span className="cc-kpi-title">PIX GERADOS</span>
                <div className="cc-kpi-icon" style={{ color: '#f59e0b' }}><Clock size={16} /></div>
              </div>
              <div className="cc-kpi-value">{orders.length}</div>
              <div className="cc-kpi-trend warning">{pendingOrders.length} aguardando pgto</div>
            </div>

            {/* Card 7: Ticket Médio */}
            <div className="cc-kpi-card">
              <div className="cc-kpi-header">
                <span className="cc-kpi-title">TICKET MÉDIO</span>
                <div className="cc-kpi-icon" style={{ color: '#06b6d4' }}><DollarSign size={16} /></div>
              </div>
              <div className="cc-kpi-value">R$ {averageTicket.toFixed(2)}</div>
              <div className="cc-kpi-trend neutral">Por pedido aprovado</div>
            </div>
          </div>

          {/* =========================================================
              TAB: DASHBOARD (MAIN OVERVIEW & TERMINAL FEED)
              ========================================================= */}
          {activeTab === 'dashboard' && (
            <div className="cc-dashboard-split">
              {/* Left Column: Live Visitors & Funnel Summary */}
              <div>
                {/* Live Visitors Quick Table */}
                <div className="cc-card">
                  <div className="cc-card-header">
                    <div className="cc-card-title">
                      <Radio size={16} style={{ color: '#10b981' }} />
                      Sessões Navegando no Momento ({visitors.slice(0, 8).length})
                    </div>
                    <button className="cc-nav-item" style={{ width: 'auto', padding: '6px 12px' }} onClick={() => setActiveTab('live')}>
                      Ver Todas as Sessões →
                    </button>
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table className="cc-table">
                      <thead>
                        <tr>
                          <th>STATUS</th>
                          <th>VISITANTE</th>
                          <th>PÁGINA ATUAL</th>
                          <th>ORIGEM</th>
                          <th>TEMPO</th>
                          <th>DISPOSITIVO</th>
                          <th>AÇÃO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visitors.slice(0, 6).map((v) => (
                          <tr key={v.sessionId}>
                            <td>
                              <span className={`cc-status-dot ${v.status}`} title={v.status.toUpperCase()} />
                            </td>
                            <td>
                              <strong style={{ fontFamily: 'JetBrains Mono', color: '#38bdf8' }}>{v.visitorCode}</strong>
                              {v.customerName && <div style={{ fontSize: '11px', color: '#fff' }}>{v.customerName}</div>}
                            </td>
                            <td>
                              <span style={{ fontFamily: 'JetBrains Mono', color: '#ec4899', background: 'rgba(236,72,153,0.1)', padding: '2px 6px', borderRadius: '4px' }}>
                                {v.currentPath}
                              </span>
                            </td>
                            <td>{v.utmParams?.utm_source || 'Direto'}</td>
                            <td style={{ fontFamily: 'JetBrains Mono' }}>{v.durationFormatted}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {v.deviceInfo?.device === 'mobile' ? <Smartphone size={14} /> : <Monitor size={14} />}
                                <span>{v.deviceInfo?.os || 'Dispositivo'}</span>
                              </div>
                            </td>
                            <td>
                              <button
                                className="cc-nav-item"
                                style={{ width: 'auto', padding: '4px 8px', fontSize: '11px', background: 'rgba(56,189,248,0.15)', color: '#38bdf8' }}
                                onClick={() => handleOpenVisitorDrawer(v.sessionId)}
                              >
                                <Eye size={12} />
                                Ver
                              </button>
                            </td>
                          </tr>
                        ))}
                        {visitors.length === 0 && (
                          <tr>
                            <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                              Aguardando novos visitantes entrarem na loja...
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Funnel Visual Map */}
                <div className="cc-card">
                  <div className="cc-card-header">
                    <div className="cc-card-title">
                      <Layers size={16} style={{ color: '#8b5cf6' }} />
                      Mapa de Conversão do Funil em Tempo Real
                    </div>
                  </div>

                  <div className="cc-funnel-container">
                    {funnelData.map((step, idx) => {
                      const maxCount = funnelData[0]?.count || 1;
                      const pct = Math.min(Math.round((step.count / maxCount) * 100), 100);
                      const prevCount = funnelData[idx - 1]?.count || step.count;
                      const stepConv = idx === 0 ? 100 : Math.round((step.count / prevCount) * 100);

                      return (
                        <div key={step.key} className="cc-funnel-step">
                          <div className="cc-funnel-bar" style={{ width: `${Math.max(pct, 8)}%` }} />
                          <div className="cc-funnel-content">
                            <div className="cc-funnel-label">
                              <span style={{ fontFamily: 'JetBrains Mono', color: '#94a3b8' }}>0{idx + 1}.</span>
                              {step.label}
                            </div>
                            <div className="cc-funnel-stats">
                              <span style={{ fontWeight: 800, color: '#fff' }}>{step.count}</span>
                              <span style={{ color: '#10b981', fontSize: '12px' }}>{stepConv}% avanço</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Terminal Realtime Event Feed */}
              <div className="cc-terminal-feed">
                <div className="cc-terminal-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Terminal size={14} />
                    <span>LIVE EVENT STREAM</span>
                  </div>
                  <span style={{ color: '#10b981', fontSize: '10px' }}>● 0ms LATENCY</span>
                </div>

                <div className="cc-terminal-body">
                  {feedEvents.map((ev, i) => {
                    const isSale = ev.eventType === 'payment_approved' || ev.eventType === 'purchase';
                    const isCheckout = ev.eventType === 'checkout_started' || ev.eventType === 'checkout_contact_submitted';
                    const isPix = ev.eventType === 'pix_generated' || ev.eventType === 'pix_copied';

                    return (
                      <div key={ev.eventId || i} className={`cc-feed-item ${isSale ? 'sale' : isCheckout ? 'checkout' : isPix ? 'pix' : ''}`}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="cc-feed-time">
                            {new Date(ev.timestamp).toLocaleTimeString('pt-BR')}
                          </span>
                          <span style={{ fontFamily: 'JetBrains Mono', color: '#38bdf8', fontSize: '10px' }}>
                            {ev.visitorCode}
                          </span>
                        </div>

                        <div className="cc-feed-action">
                          {isSale ? '🔥 VENDA APROVADA' : ev.eventType.toUpperCase().replace(/_/g, ' ')}
                        </div>

                        <div style={{ color: '#94a3b8', fontSize: '10px' }}>
                          {ev.path} {ev.customerName ? `— ${ev.customerName}` : ''}
                        </div>
                      </div>
                    );
                  })}
                  {feedEvents.length === 0 && (
                    <div style={{ color: '#64748b', textAlign: 'center', padding: '40px 0', fontSize: '12px' }}>
                      Escutando eventos em tempo real...
                    </div>
                  )}
                  <div ref={terminalEndRef} />
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB: AO VIVO / VISITANTES
              ========================================================= */}
          {(activeTab === 'live' || activeTab === 'visitors') && (
            <div className="cc-card">
              <div className="cc-card-header">
                <div className="cc-card-title">
                  <Radio size={16} style={{ color: '#10b981' }} />
                  Monitor de Sessões em Tempo Real ({filteredVisitors.length})
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#64748b' }} />
                    <input
                      type="text"
                      className="cc-input-field"
                      placeholder="Buscar por código (#A81F), rota..."
                      style={{ paddingLeft: '32px', width: '260px', padding: '8px 12px 8px 32px', fontSize: '12px' }}
                      value={visitorSearchQuery}
                      onChange={(e) => setVisitorSearchQuery(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th>STATUS</th>
                      <th>ID SESSÃO</th>
                      <th>CLIENTE</th>
                      <th>PÁGINA ATUAL</th>
                      <th>ORIGEM / UTM</th>
                      <th>TEMPO TOTAL</th>
                      <th>DISPOSITIVO / NAVEGADOR</th>
                      <th>EVENTOS</th>
                      <th>DETALHES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedVisitors.map((v) => (
                      <tr key={v.sessionId}>
                        <td>
                          <span className={`cc-status-dot ${v.status}`} title={v.status.toUpperCase()} />
                        </td>
                        <td>
                          <strong style={{ fontFamily: 'JetBrains Mono', color: '#38bdf8' }}>{v.visitorCode}</strong>
                          <div style={{ fontSize: '10px', color: '#64748b' }}>{v.sessionId.substring(0, 14)}...</div>
                        </td>
                        <td>
                          {v.customerName ? (
                            <strong style={{ color: '#10b981' }}>{v.customerName}</strong>
                          ) : (
                            <span style={{ color: '#64748b' }}>Anônimo</span>
                          )}
                        </td>
                        <td>
                          <span style={{ fontFamily: 'JetBrains Mono', color: '#ec4899', background: 'rgba(236,72,153,0.1)', padding: '3px 8px', borderRadius: '4px' }}>
                            {v.currentPath}
                          </span>
                        </td>
                        <td>
                          <div>{v.utmParams?.utm_source || 'Direto'}</div>
                          {v.utmParams?.utm_campaign && (
                            <div style={{ fontSize: '10px', color: '#64748b' }}>{v.utmParams.utm_campaign}</div>
                          )}
                        </td>
                        <td style={{ fontFamily: 'JetBrains Mono' }}>{v.durationFormatted}</td>
                        <td>
                          <div style={{ fontSize: '12px' }}>{v.deviceInfo?.os} • {v.deviceInfo?.browser}</div>
                          <div style={{ fontSize: '10px', color: '#64748b' }}>{v.deviceInfo?.device}</div>
                        </td>
                        <td style={{ fontFamily: 'JetBrains Mono' }}>{v.eventsCount}</td>
                        <td>
                          <button
                            className="cc-nav-item"
                            style={{ width: 'auto', padding: '6px 12px', background: 'rgba(56,189,248,0.15)', color: '#38bdf8' }}
                            onClick={() => handleOpenVisitorDrawer(v.sessionId)}
                          >
                            <Eye size={13} />
                            Ver Timeline
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredVisitors.length === 0 && (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                          Nenhum visitante ativo encontrado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                currentPage={visitorPage}
                totalPages={visitorTotalPages}
                totalItems={filteredVisitors.length}
                itemsPerPage={visitorPageSize}
                onPageChange={setVisitorPage}
                onItemsPerPageChange={(sz) => { setVisitorPageSize(sz); setVisitorPage(1); }}
                itemName="sessões"
              />
            </div>
          )}

          {/* =========================================================
              TAB: FUNIL DE CONVERSÃO
              ========================================================= */}
          {activeTab === 'funnel' && (
            <div className="cc-card">
              <div className="cc-card-header">
                <div className="cc-card-title">
                  <Layers size={16} style={{ color: '#8b5cf6' }} />
                  Análise Completa do Funil de Conversão
                </div>
              </div>

              <div className="cc-funnel-container" style={{ padding: '28px' }}>
                {funnelData.map((step, idx) => {
                  const maxCount = funnelData[0]?.count || 1;
                  const pct = Math.min(Math.round((step.count / maxCount) * 100), 100);
                  const prevCount = funnelData[idx - 1]?.count || step.count;
                  const stepConv = idx === 0 ? 100 : Math.round((step.count / prevCount) * 100);
                  const stepDrop = 100 - stepConv;

                  return (
                    <div key={step.key} className="cc-funnel-step" style={{ padding: '18px 24px' }}>
                      <div className="cc-funnel-bar" style={{ width: `${Math.max(pct, 8)}%` }} />
                      <div className="cc-funnel-content">
                        <div>
                          <div className="cc-funnel-label" style={{ fontSize: '15px' }}>
                            <span style={{ fontFamily: 'JetBrains Mono', color: '#94a3b8' }}>ETAPA {idx + 1}:</span>
                            {step.label}
                          </div>
                          {idx > 0 && (
                            <div style={{ fontSize: '11px', color: '#ef4444', marginTop: '4px', fontFamily: 'JetBrains Mono' }}>
                              Taxa de abandono: {stepDrop}% ({prevCount - step.count} desistências)
                            </div>
                          )}
                        </div>

                        <div className="cc-funnel-stats">
                          <span style={{ fontSize: '20px', fontWeight: 800, color: '#fff' }}>{step.count}</span>
                          <span style={{ color: '#10b981', fontSize: '14px', fontWeight: 700 }}>{stepConv}% avanço</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =========================================================
              TAB: CARTÕES NEGADOS / LEADS DE CARTÃO (SCREENSHOT REPLICA)
              ========================================================= */}
          {activeTab === 'declined' && (
            <div>
              {/* Top 3 KPI Cards */}
              <div className="declined-kpi-grid">
                <div className="declined-kpi-card">
                  <span className="declined-kpi-title">TENTATIVAS RECUSADAS</span>
                  <span className="declined-kpi-value">{declinedCards.length}</span>
                </div>

                <div className="declined-kpi-card">
                  <span className="declined-kpi-title">RECUSADOS HOJE</span>
                  <span className="declined-kpi-value">{declinedTodayCount}</span>
                </div>

                <div className="declined-kpi-card">
                  <span className="declined-kpi-title">VALOR RECUSADO</span>
                  <span className="declined-kpi-value">
                    R$ {totalDeclinedValue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Card Search & Issuer Filter Card */}
              <div style={{
                background: 'rgba(15, 23, 42, 0.75)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '16px 20px',
                marginBottom: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)'
              }}>
                {/* Search Bar + Header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: 'rgba(168, 85, 247, 0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#c084fc'
                    }}>
                      <Building2 size={18} />
                    </div>
                    <div>
                      <div style={{ color: '#fff', fontSize: '13px', fontWeight: 700, letterSpacing: '0.3px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        FILTRAR POR BANCO EMISSOR
                        {(cardIssuerFilter || cardBrandFilter !== 'all' || cardTypeFilter !== 'all') && (
                          <span style={{
                            fontSize: '10px',
                            background: '#9333ea',
                            color: '#fff',
                            padding: '1px 7px',
                            borderRadius: '10px',
                            fontWeight: 700
                          }}>
                            FILTRADO
                          </span>
                        )}
                      </div>
                      <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                        Pesquise pelo nome do banco (ex: Nubank, Itaú, Bradesco, Mercado Pago, Santander...)
                      </div>
                    </div>
                  </div>

                  {/* Search Input */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '280px', flex: '1 1 300px', maxWidth: '450px', position: 'relative' }}>
                    <Building2 size={15} style={{ position: 'absolute', left: '12px', color: '#94a3b8' }} />
                    <input
                      type="text"
                      placeholder="Pesquisar emissor do cartão..."
                      value={cardIssuerFilter}
                      onChange={(e) => setCardIssuerFilter(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '9px 36px 9px 34px',
                        background: 'rgba(0, 0, 0, 0.45)',
                        border: cardIssuerFilter ? '1px solid #a855f7' : '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '13px',
                        outline: 'none',
                        transition: 'all 0.2s ease',
                        boxShadow: cardIssuerFilter ? '0 0 10px rgba(168, 85, 247, 0.2)' : 'none'
                      }}
                    />
                    {cardIssuerFilter && (
                      <button
                        type="button"
                        onClick={() => setCardIssuerFilter('')}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                        title="Limpar pesquisa de emissor"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Top Issuers Quick Filter Pills */}
                {topIssuers.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Landmark size={12} />
                      Bancos mais frequentes:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      <button
                        type="button"
                        className={`declined-filter-pill ${!cardIssuerFilter ? 'active' : ''}`}
                        style={{ padding: '4px 12px', fontSize: '11px', height: '28px' }}
                        onClick={() => setCardIssuerFilter('')}
                      >
                        Todos os Bancos
                      </button>
                      {topIssuers.map((item) => {
                        const isSelected = normalizeStr(cardIssuerFilter) === normalizeStr(item.label) || normalizeStr(cardIssuerFilter) === normalizeStr(item.filterQuery);
                        return (
                          <button
                            key={item.label}
                            type="button"
                            className={`declined-filter-pill ${isSelected ? 'active' : ''}`}
                            style={{ padding: '4px 12px', fontSize: '11px', height: '28px' }}
                            onClick={() => {
                              if (isSelected) {
                                setCardIssuerFilter('');
                              } else {
                                setCardIssuerFilter(item.filterQuery);
                              }
                            }}
                          >
                            {item.label}
                            <span style={{
                              marginLeft: '4px',
                              background: isSelected ? '#a855f7' : 'rgba(255, 255, 255, 0.12)',
                              color: '#fff',
                              padding: '1px 5px',
                              borderRadius: '10px',
                              fontSize: '10px',
                              fontWeight: 700
                            }}>
                              {item.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Card Type & Brand Filter Pills & Stats Row */}
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  paddingTop: '10px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.07)'
                }}>
                  {/* Row 1: Tipo (Crédito vs Débito) + Summary & Actions */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginRight: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <CreditCard size={13} /> Tipo:
                      </span>
                      <button
                        type="button"
                        className={`declined-filter-pill ${cardTypeFilter === 'all' ? 'active' : ''}`}
                        style={{ padding: '4px 12px', fontSize: '11px', height: '28px' }}
                        onClick={() => setCardTypeFilter('all')}
                      >
                        Todos ({declinedCards.length})
                      </button>
                      <button
                        type="button"
                        className={`declined-filter-pill ${cardTypeFilter === 'credit' ? 'active' : ''}`}
                        style={{
                          padding: '4px 12px',
                          fontSize: '11px',
                          height: '28px',
                          borderColor: cardTypeFilter === 'credit' ? '#38bdf8' : undefined,
                          color: cardTypeFilter === 'credit' ? '#38bdf8' : undefined
                        }}
                        onClick={() => setCardTypeFilter('credit')}
                      >
                        💳 Crédito
                        <span
                          className="declined-brand-badge"
                          style={{
                            background: '#38bdf8',
                            color: '#000',
                            marginLeft: '6px',
                            padding: '1px 6px',
                            fontSize: '10px',
                            fontWeight: 700
                          }}
                        >
                          {cardTypeCounts.credit}
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`declined-filter-pill ${cardTypeFilter === 'debit' ? 'active' : ''}`}
                        style={{
                          padding: '4px 12px',
                          fontSize: '11px',
                          height: '28px',
                          borderColor: cardTypeFilter === 'debit' ? '#f59e0b' : undefined,
                          color: cardTypeFilter === 'debit' ? '#f59e0b' : undefined
                        }}
                        onClick={() => setCardTypeFilter('debit')}
                      >
                        ⚡ Débito
                        <span
                          className="declined-brand-badge"
                          style={{
                            background: '#f59e0b',
                            color: '#000',
                            marginLeft: '6px',
                            padding: '1px 6px',
                            fontSize: '10px',
                            fontWeight: 700
                          }}
                        >
                          {cardTypeCounts.debit}
                        </span>
                      </button>
                    </div>

                    {/* Summary Count and Clear All / Deduplicate */}
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <span style={{ fontSize: '12px', color: '#94a3b8', fontFamily: 'JetBrains Mono' }}>
                        Mostrando <strong style={{ color: '#fff' }}>{filteredDeclinedCards.length}</strong> de {declinedCards.length} cartões
                      </span>
                      <button
                        type="button"
                        onClick={handleDeduplicateDeclinedCards}
                        disabled={isDeduplicatingCards}
                        style={{
                          padding: '4px 10px',
                          background: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.4)',
                          borderRadius: '6px',
                          color: '#fca5a5',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: isDeduplicatingCards ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                        title="Excluir cartões repetidos do mesmo cliente para não sobrecarregar o servidor"
                      >
                        <Trash2 size={12} />
                        {isDeduplicatingCards ? 'Otimizando...' : 'Excluir Repetidos'}
                      </button>
                      {(cardIssuerFilter || cardBrandFilter !== 'all' || cardTypeFilter !== 'all' || cardTestedFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setCardIssuerFilter('');
                            setCardBrandFilter('all');
                            setCardTypeFilter('all');
                            setCardTestedFilter('all');
                          }}
                          style={{
                            padding: '4px 10px',
                            background: 'rgba(255, 255, 255, 0.1)',
                            border: '1px solid rgba(255, 255, 255, 0.2)',
                            borderRadius: '6px',
                            color: '#e2e8f0',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <X size={12} /> Limpar Filtros
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Bandeiras */}
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginRight: '4px' }}>
                      Bandeira:
                    </span>
                    <button
                      type="button"
                      className={`declined-filter-pill ${cardBrandFilter === 'all' ? 'active' : ''}`}
                      style={{ padding: '4px 12px', fontSize: '11px', height: '28px' }}
                      onClick={() => setCardBrandFilter('all')}
                    >
                      Todas ({declinedCards.length})
                    </button>

                    {Object.entries(brandCounts).map(([brand, count]) => {
                      const isActive = cardBrandFilter.toUpperCase() === brand;
                      const isVisa = brand === 'VISA';
                      const isElo = brand === 'ELO';
                      const badgeBg = isVisa ? '#38bdf8' : (isElo ? '#fbbf24' : '#f97316');
                      const badgeColor = isVisa ? '#000' : '#fff';

                      return (
                        <button
                          key={brand}
                          type="button"
                          className={`declined-filter-pill ${isActive ? 'active' : ''}`}
                          style={{ padding: '4px 12px', fontSize: '11px', height: '28px' }}
                          onClick={() => setCardBrandFilter(brand)}
                        >
                          {brand}
                          <span
                            className="declined-brand-badge"
                            style={{
                              background: badgeBg,
                              color: badgeColor,
                              marginLeft: '6px',
                              padding: '1px 5px',
                              fontSize: '10px'
                            }}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Row 3: Status de Uso — Testado / Não Testado */}
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginRight: '4px' }}>
                      ✔️ Uso:
                    </span>
                    <button
                      type="button"
                      className={`declined-filter-pill ${cardTestedFilter === 'all' ? 'active' : ''}`}
                      style={{ padding: '4px 12px', fontSize: '11px', height: '28px' }}
                      onClick={() => setCardTestedFilter('all')}
                    >
                      Todos ({declinedCards.length})
                    </button>
                    <button
                      type="button"
                      className={`declined-filter-pill ${cardTestedFilter === 'untested' ? 'active' : ''}`}
                      style={{
                        padding: '4px 12px', fontSize: '11px', height: '28px',
                        ...(cardTestedFilter === 'untested' ? { borderColor: '#94a3b8', color: '#94a3b8' } : {})
                      }}
                      onClick={() => setCardTestedFilter('untested')}
                    >
                      ⬜ Não Testados ({declinedCards.filter(c => !testedCards[c.id]).length})
                    </button>
                    <button
                      type="button"
                      className={`declined-filter-pill ${cardTestedFilter === 'tested' ? 'active' : ''}`}
                      style={{
                        padding: '4px 12px', fontSize: '11px', height: '28px',
                        ...(cardTestedFilter === 'tested' ? { borderColor: '#22c55e', color: '#22c55e' } : {})
                      }}
                      onClick={() => setCardTestedFilter('tested')}
                    >
                      ✅ Testados ({declinedCards.filter(c => !!testedCards[c.id]).length})
                    </button>
                  </div>
                </div>
              </div>

              {/* BIN Checker Bar */}
              <div style={{
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '10px',
                padding: '14px 18px',
                marginBottom: '18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '8px',
                    background: 'rgba(56, 189, 248, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#38bdf8'
                  }}>
                    <CreditCard size={20} />
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontSize: '13px', fontWeight: 700, letterSpacing: '0.3px' }}>
                      BIN CHECKER — CONSULTAR BANCO & BANDEIRA
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '1px' }}>
                      Base integrada com mais de 374.000 BINs. Digite os 6 primeiros dígitos do cartão.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 320px', maxWidth: '480px' }}>
                  <input
                    type="text"
                    placeholder="Digite o BIN (ex: 516292) ou o cartão..."
                    value={binSearchInput}
                    onChange={(e) => setBinSearchInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleLookupBin(); }}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      background: 'rgba(0, 0, 0, 0.4)',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      borderRadius: '6px',
                      color: '#fff',
                      fontSize: '13px',
                      fontFamily: 'JetBrains Mono, monospace'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleLookupBin()}
                    disabled={binSearchLoading}
                    style={{
                      padding: '8px 16px',
                      background: '#0284c7',
                      border: 'none',
                      borderRadius: '6px',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <Search size={14} />
                    {binSearchLoading ? 'BUSCANDO...' : 'CONSULTAR BIN'}
                  </button>
                </div>
              </div>

              {binSearchError && (
                <div style={{
                  padding: '10px 14px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: '6px',
                  color: '#f87171',
                  fontSize: '12px',
                  marginBottom: '16px'
                }}>
                  ⚠️ {binSearchError}
                </div>
              )}

              {/* Declined Cards List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {filteredDeclinedCards.map((card) => {
                  const isHidden = !!hiddenCards[card.id];
                  const formattedDate = new Date(card.createdAt).toLocaleString('pt-BR');
                  const brandUpper = (card.cardBrand || 'MASTERCARD').toUpperCase();
                  const isVisa = brandUpper === 'VISA';
                  const isElo = brandUpper === 'ELO';
                  const brandColor = isVisa ? '#38bdf8' : (isElo ? '#fbbf24' : '#f97316');

                  return (
                    <div key={card.id} className="declined-item-container">
                      {/* Top Header */}
                      <div className="declined-item-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ color: brandColor, fontWeight: 800, fontSize: '13px', letterSpacing: '1px', fontFamily: 'JetBrains Mono' }}>
                            {brandUpper}
                          </span>
                          <span
                            style={{
                              color: '#ef4444',
                              border: '1px solid rgba(239, 68, 68, 0.45)',
                              background: 'rgba(239, 68, 68, 0.1)',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              letterSpacing: '0.5px'
                            }}
                          >
                            NEGADO
                          </span>
                          {testedCards[card.id] && (
                            <span style={{
                              color: '#22c55e',
                              border: '1px solid rgba(34,197,94,0.5)',
                              background: 'rgba(34,197,94,0.12)',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              letterSpacing: '0.5px'
                            }}>
                              ✅ TESTADO
                            </span>
                          )}
                          <span style={{ color: '#64748b', fontSize: '12px', fontFamily: 'JetBrains Mono' }}>
                            {formattedDate}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <span style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', fontFamily: 'JetBrains Mono' }}>
                            R$ {Number(card.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <button
                            type="button"
                            className="declined-trash-btn"
                            onClick={() => handleDeleteDeclinedCard(card.id)}
                            title="Excluir tentativa recusada"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      {/* Body Grid */}
                      <div className="declined-item-body">
                        {/* Column 1: Graphic Credit Card Preview */}
                        <div>
                          <div className="credit-card-preview">
                            <div className="credit-card-preview-header">
                              <span className="credit-card-title">DADOS DO CARTÃO</span>
                              <button
                                type="button"
                                className="credit-card-toggle-btn"
                                onClick={() => toggleHideCard(card.id)}
                              >
                                {isHidden ? (
                                  <>
                                    <Eye size={12} /> Mostrar
                                  </>
                                ) : (
                                  <>
                                    <EyeOff size={12} /> Ocultar
                                  </>
                                )}
                              </button>
                            </div>

                            <div className="credit-card-number">
                              {formatCardDisplay(card.cardNumber, card.cardLast4, isHidden)}
                            </div>

                            <div className="credit-card-meta-row">
                              <div className="credit-card-field" style={{ flex: 1 }}>
                                <span className="credit-card-field-label">TITULAR</span>
                                <span className="credit-card-field-val" style={{ fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '170px' }}>
                                  {(card.cardHolder || card.customer?.name || 'TITULAR').toUpperCase()}
                                </span>
                              </div>

                              <div className="credit-card-field" style={{ width: '65px', textAlign: 'center' }}>
                                <span className="credit-card-field-label">VALIDADE</span>
                                <span className="credit-card-field-val">
                                  {card.cardExpiry || '03/27'}
                                </span>
                              </div>

                              <div className="credit-card-field" style={{ width: '45px', textAlign: 'right' }}>
                                <span className="credit-card-field-label">CVV</span>
                                <span className="credit-card-field-val">
                                  {isHidden ? '•••' : (card.cardCvv || '725')}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div style={{ fontSize: '11px', color: '#a78bfa', marginTop: '6px', fontFamily: 'JetBrains Mono' }}>
                            Parcelas: {card.installments || 1}
                          </div>

                          {/* BIN Checker Card Info Badge */}
                          {card.binInfo ? (
                            <div style={{
                              marginTop: '8px',
                              padding: '8px 10px',
                              background: 'rgba(56, 189, 248, 0.08)',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                              borderRadius: '6px',
                              fontFamily: 'JetBrains Mono, monospace'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                                <span style={{ color: '#38bdf8', fontWeight: 800, fontSize: '11px' }}>
                                  BIN {card.binInfo.bin || card.cardNumber?.replace(/\D/g, '').slice(0, 6)}
                                </span>
                                <span style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                                  title={card.binInfo.countryName || 'Brazil'}
                                >
                                  {card.binInfo.countryFlag || '🇧🇷'}
                                  <span style={{ fontWeight: 700, color: '#e2e8f0' }}>{card.binInfo.isoCode2 || 'BR'}</span>
                                  {card.binInfo.countryName && (
                                    <span style={{ color: '#94a3b8', fontSize: '10px' }}>· {card.binInfo.countryName}</span>
                                  )}
                                </span>
                              </div>
                              <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={card.binInfo.issuer}>
                                🏦 {card.binInfo.issuer || 'BANCO EMISSOR'}
                              </div>
                              <div style={{ color: '#94a3b8', fontSize: '10px', marginTop: '4px', display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                                {isCardDebit(card) ? (
                                  <span style={{
                                    background: 'rgba(245, 158, 11, 0.2)',
                                    color: '#fbbf24',
                                    border: '1px solid rgba(245, 158, 11, 0.4)',
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                    fontWeight: 700,
                                    fontSize: '9px',
                                    letterSpacing: '0.3px'
                                  }}>
                                    ⚡ DÉBITO
                                  </span>
                                ) : (
                                  <span style={{
                                    background: 'rgba(56, 189, 248, 0.15)',
                                    color: '#38bdf8',
                                    border: '1px solid rgba(56, 189, 248, 0.35)',
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                    fontWeight: 700,
                                    fontSize: '9px',
                                    letterSpacing: '0.3px'
                                  }}>
                                    💳 CRÉDITO
                                  </span>
                                )}
                                <span>{card.binInfo.type || 'CREDIT'}</span>
                                {card.binInfo.category && card.binInfo.category !== 'STANDARD' && (
                                  <span style={{ color: '#eab308', fontWeight: 700 }}>· {card.binInfo.category}</span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleLookupBin(card.cardNumber)}
                              style={{
                                marginTop: '6px',
                                width: '100%',
                                padding: '5px 8px',
                                background: 'rgba(56, 189, 248, 0.1)',
                                border: '1px dashed rgba(56, 189, 248, 0.4)',
                                borderRadius: '5px',
                                color: '#38bdf8',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                              }}
                            >
                              <Search size={12} /> Consultar BIN
                            </button>
                          )}
                        </div>

                        {/* Column 2: CLIENTE & ENDEREÇO */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                          <div>
                            <span style={{ fontSize: '10px', fontWeight: 800, color: '#64748b', letterSpacing: '0.8px', textTransform: 'uppercase' }}>
                              CLIENTE
                            </span>
                            <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffffff', marginTop: '3px' }}>
                              {(card.customer?.name || card.cardHolder || 'LUAN FONTELLA LENCINI').toUpperCase()}
                            </div>
                            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                              {card.customer?.email || 'cliente@email.com'}
                            </div>
                            <div style={{ fontSize: '12px', color: '#94a3b8', fontFamily: 'JetBrains Mono', marginTop: '2px' }}>
                              CPF: {card.customer?.cpf ? card.customer.cpf.replace(/\D/g, '') : '05367570038'} · {card.customer?.phone ? card.customer.phone.replace(/\D/g, '') : '54997149345'}
                            </div>
                          </div>

                          <div>
                            <span style={{ fontSize: '10px', fontWeight: 800, color: '#64748b', letterSpacing: '0.8px', textTransform: 'uppercase' }}>
                              ENDEREÇO
                            </span>
                            <div style={{ fontSize: '13px', color: '#e2e8f0', marginTop: '3px' }}>
                              {card.shipping?.street || 'Rua Bento Gonçalves'}, {card.shipping?.number || '87'}{card.shipping?.complement ? ` — ${card.shipping.complement}` : ' — 501'}
                            </div>
                            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                              {card.shipping?.neighborhood || 'Centro'} · {card.shipping?.city || 'Passo Fundo'}/{card.shipping?.state || 'RS'} · CEP {card.shipping?.zipcode || card.shipping?.zipCode || '99010-010'}
                            </div>
                          </div>
                        </div>

                        {/* Column 3: PRODUTO / FRETE / TOTAL Breakdown & WhatsApp */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                          <div className="declined-summary-box">
                            <div style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>PRODUTO</div>
                              <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff', fontFamily: 'JetBrains Mono', marginTop: '2px' }}>
                                R$ {Number(card.subtotal || card.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>

                            <div style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>FRETE</div>
                              <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff', fontFamily: 'JetBrains Mono', marginTop: '2px' }}>
                                R$ {Number(card.shippingCost || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>

                            <div style={{ textAlign: 'center' }}>
                              <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>TOTAL</div>
                              <div style={{ fontSize: '14px', fontWeight: 800, color: '#d946ef', fontFamily: 'JetBrains Mono', marginTop: '2px' }}>
                                R$ {Number(card.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            className="cc-btn-primary"
                            style={{
                              width: '100%',
                              padding: '8px 14px',
                              fontSize: '12px',
                              background: '#22c55e',
                              boxShadow: '0 4px 15px rgba(34,197,94,0.3)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px'
                            }}
                            onClick={() => handleWhatsAppRecovery(card)}
                            title="Recuperar no WhatsApp com Script Pix e Desconto"
                          >
                            <MessageCircle size={14} />
                            Recuperar no WhatsApp
                          </button>

                          {/* Botão Marcar Testado */}
                          <button
                            type="button"
                            onClick={() => toggleTestedCard(card.id)}
                            style={{
                              width: '100%',
                              padding: '7px 14px',
                              fontSize: '12px',
                              fontWeight: 700,
                              border: testedCards[card.id]
                                ? '1px solid rgba(34,197,94,0.6)'
                                : '1px solid rgba(148,163,184,0.35)',
                              borderRadius: '8px',
                              background: testedCards[card.id]
                                ? 'rgba(34,197,94,0.18)'
                                : 'rgba(148,163,184,0.08)',
                              color: testedCards[card.id] ? '#22c55e' : '#94a3b8',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              transition: 'all 0.18s ease',
                              letterSpacing: '0.4px'
                            }}
                            title={testedCards[card.id] ? 'Clique para desmarcar como testado' : 'Marcar cartão como já testado/usado'}
                          >
                            {testedCards[card.id] ? '✅ TESTADO' : '⬜ MARCAR TESTADO'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredDeclinedCards.length === 0 && (
                  <div className="cc-card" style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>
                    <div style={{ fontSize: '16px', fontWeight: 600, color: '#e2e8f0', marginBottom: '8px' }}>
                      Nenhum cartão recusado encontrado
                    </div>
                    {(cardIssuerFilter || cardBrandFilter !== 'all' || cardTypeFilter !== 'all') && (
                      <div style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '14px' }}>
                        Filtros ativos:
                        {cardTypeFilter !== 'all' && <span> Tipo: <strong style={{ color: cardTypeFilter === 'debit' ? '#fbbf24' : '#38bdf8' }}>{cardTypeFilter === 'credit' ? 'Crédito' : 'Débito'}</strong></span>}
                        {cardBrandFilter !== 'all' && <span>{cardTypeFilter !== 'all' ? ' · ' : ' '}Bandeira: <strong style={{ color: '#fb923c' }}>{cardBrandFilter}</strong></span>}
                        {cardIssuerFilter && <span>{(cardTypeFilter !== 'all' || cardBrandFilter !== 'all') ? ' · ' : ' '}Emissor: <strong style={{ color: '#c084fc' }}>"{cardIssuerFilter}"</strong></span>}
                      </div>
                    )}
                    {(cardIssuerFilter || cardBrandFilter !== 'all' || cardTypeFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setCardIssuerFilter('');
                          setCardBrandFilter('all');
                          setCardTypeFilter('all');
                        }}
                        style={{
                          padding: '8px 18px',
                          background: '#9333ea',
                          border: 'none',
                          borderRadius: '6px',
                          color: '#fff',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <X size={14} /> Limpar Todos os Filtros
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =========================================================
              TAB: PEDIDOS / PAGAMENTOS
              ========================================================= */}
          {(activeTab === 'orders' || activeTab === 'payments' || activeTab === 'checkout') && (
            <div className="cc-card">
              <div className="cc-card-header">
                <div className="cc-card-title">
                  <FileText size={16} style={{ color: '#10b981' }} />
                  Gerenciador de Pedidos e Pagamentos ({filteredOrders.length})
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="cc-input-field"
                    placeholder="Buscar por Nome, CPF, Código MB..."
                    style={{ width: '240px', padding: '8px 12px', fontSize: '12px' }}
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                  />

                  <select
                    className="cc-input-field"
                    style={{ width: 'auto', padding: '8px 12px', fontSize: '12px', cursor: 'pointer' }}
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                  >
                    <option value="all">Todos os Status</option>
                    <option value="paid">Apenas Pagos</option>
                    <option value="pending_payment">Apenas Aguardando Pix</option>
                  </select>

                  <select
                    className="cc-input-field"
                    style={{ width: 'auto', padding: '8px 12px', fontSize: '12px', cursor: 'pointer' }}
                    value={orderOriginFilter}
                    onChange={(e) => setOrderOriginFilter(e.target.value)}
                  >
                    <option value="all">Todos os Canais</option>
                    <option value="meta">🔷 Meta Ads (Facebook / IG)</option>
                    <option value="tiktok">⬛ TikTok Ads</option>
                    <option value="other">🌐 Outros / Direto</option>
                  </select>

                  <button className="cc-btn-primary" style={{ width: 'auto', padding: '8px 14px', fontSize: '12px' }} onClick={handleExportCSV}>
                    <Download size={13} />
                    Exportar CSV
                  </button>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th>DATA</th>
                      <th>PEDIDO / RASTREIO</th>
                      <th>CLIENTE</th>
                      <th>CONTATO</th>
                      <th>VALOR</th>
                      <th>STATUS</th>
                      <th>ORIGEM</th>
                      <th>PRODUTO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedOrders.map((order) => (
                      <tr key={order.id}>
                        <td>{new Date(order.createdAt).toLocaleString('pt-BR')}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <strong style={{ fontFamily: 'JetBrains Mono', color: '#38bdf8', fontSize: '13px' }}>
                              {order.trackingReference || order.id}
                            </strong>
                            <button
                              style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '2px' }}
                              onClick={() => {
                                navigator.clipboard.writeText(order.trackingReference || order.id);
                                alert(`Código ${order.trackingReference || order.id} copiado!`);
                              }}
                              title="Copiar Código de Rastreio"
                            >
                              <Copy size={12} />
                            </button>
                          </div>
                          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                            ID: {order.id}
                          </div>
                          {order.receipt && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewReceiptModal({
                                  url: order.receipt!.url,
                                  title: `Comprovante - ${order.customer?.name || 'Cliente'} (${order.id})`,
                                  isPdf: order.receipt?.fileType?.includes('pdf') || order.receipt?.fileName?.endsWith('.pdf'),
                                  orderId: order.id,
                                  amount: order.amount,
                                  customerName: order.customer?.name,
                                  isPaid: order.status === 'paid'
                                })
                              }
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                backgroundColor: 'rgba(236, 72, 153, 0.15)',
                                border: '1px solid rgba(236, 72, 153, 0.4)',
                                color: '#ec4899',
                                fontSize: '10px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                marginTop: '4px'
                              }}
                              title="Clique para visualizar o comprovante"
                            >
                              <Receipt size={11} /> Comprovante Anexado
                            </button>
                          )}
                          {/* Logistic status indicator */}
                          {order.status === 'paid' && (
                            <div style={{ marginTop: '4px' }}>
                              {order.logisticStatus === 'in_transit' ? (
                                <span style={{ background: 'rgba(6,182,212,0.15)', color: '#06b6d4', border: '1px solid rgba(6,182,212,0.3)', padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 700, fontFamily: 'JetBrains Mono', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <Truck size={10} /> EM TRANSPORTE (+24h)
                                </span>
                              ) : order.logisticStatus === 'delivered' ? (
                                <span style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)', padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 700, fontFamily: 'JetBrains Mono', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  ✓ ENTREGUE
                                </span>
                              ) : (
                                <span style={{ background: 'rgba(139,92,246,0.15)', color: '#a78bfa', border: '1px solid rgba(139,92,246,0.3)', padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 700, fontFamily: 'JetBrains Mono', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  📦 EM SEPARAÇÃO
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#fff' }}>{order.customer?.name}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>CPF: {order.customer?.cpf}</div>
                        </td>
                        <td>
                          <div style={{ color: '#38bdf8', fontFamily: 'JetBrains Mono' }}>{order.customer?.phone}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{order.customer?.email}</div>
                        </td>
                        <td>
                          <strong style={{ color: '#fff', fontSize: '14px' }}>R$ {Number(order.amount).toFixed(2)}</strong>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', alignItems: 'flex-start' }}>
                            <span
                              style={{
                                padding: '4px 10px',
                                borderRadius: '20px',
                                fontSize: '11px',
                                fontWeight: 700,
                                fontFamily: 'JetBrains Mono',
                                background: order.status === 'paid' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                color: order.status === 'paid' ? '#10b981' : '#f59e0b',
                                border: `1px solid ${order.status === 'paid' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
                              }}
                            >
                              {order.status === 'paid' ? 'PAGO' : 'AGUARDANDO PIX'}
                            </span>

                            {/* PIX Copied Status Indicator */}
                            {order.pixCopied ? (
                              <span
                                className="pix-copied-badge copied"
                                title={`Chave Pix copiada pelo cliente em ${order.pixCopiedAt ? new Date(order.pixCopiedAt).toLocaleString('pt-BR') : 'Tempo Real'}`}
                              >
                                <Check size={11} /> PIX COPIADO {order.pixCopiedAt ? `(${new Date(order.pixCopiedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })})` : ''}
                              </span>
                            ) : (
                              <span
                                className="pix-copied-badge not-copied"
                                title="O lead ainda não clicou para copiar o código Pix"
                              >
                                <Clock size={11} /> NÃO COPIOU PIX
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          {(() => {
                            const origin = getOrderOrigin(order);
                            if (origin === 'meta') {
                              return (
                                <div>
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    background: 'rgba(24, 119, 242, 0.15)',
                                    color: '#38bdf8',
                                    border: '1px solid rgba(56, 189, 248, 0.3)'
                                  }}>
                                    🔷 META ADS
                                  </span>
                                  <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={order.utm?.utm_campaign || 'Sem campanha'}>
                                    {order.utm?.utm_campaign || 'Direto'}
                                  </div>
                                </div>
                              );
                            }
                            if (origin === 'tiktok') {
                              return (
                                <div>
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    background: 'rgba(254, 44, 85, 0.15)',
                                    color: '#f43f5e',
                                    border: '1px solid rgba(254, 44, 85, 0.3)'
                                  }}>
                                    ⬛ TIKTOK
                                  </span>
                                  <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={order.utm?.utm_campaign || 'Sem campanha'}>
                                    {order.utm?.utm_campaign || 'Direto'}
                                  </div>
                                </div>
                              );
                            }
                            if (origin === 'google') {
                              return (
                                <div>
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    background: 'rgba(234, 67, 53, 0.15)',
                                    color: '#f87171',
                                    border: '1px solid rgba(234, 67, 53, 0.3)'
                                  }}>
                                    🔴 GOOGLE
                                  </span>
                                  <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={order.utm?.utm_campaign || 'Sem campanha'}>
                                    {order.utm?.utm_campaign || 'Direto'}
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <div>
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: '2px 8px',
                                  borderRadius: '12px',
                                  fontSize: '10px',
                                  fontWeight: 600,
                                  background: 'rgba(148, 163, 184, 0.1)',
                                  color: '#94a3b8',
                                  border: '1px solid rgba(148, 163, 184, 0.2)'
                                }}>
                                  🌐 DIRETO
                                </span>
                                <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                                  {order.utm?.utm_campaign || '-'}
                                </div>
                              </div>
                            );
                          })()}
                        </td>
                        <td>
                          {(() => {
                            const prodInfo = getOrderProductInfo(order);
                            return (
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minWidth: '160px' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <span style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 9px',
                                      borderRadius: '6px',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      fontFamily: 'JetBrains Mono, monospace',
                                      background: prodInfo.isTikTok ? 'rgba(236, 72, 153, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                                      color: prodInfo.isTikTok ? '#f472b6' : '#38bdf8',
                                      border: prodInfo.isTikTok ? '1px solid rgba(236, 72, 153, 0.3)' : '1px solid rgba(56, 189, 248, 0.3)',
                                      whiteSpace: 'nowrap'
                                    }}>
                                      {prodInfo.isTikTok ? '🌸' : '✨'} {prodInfo.name}
                                    </span>
                                    {prodInfo.hasBump && (
                                      <span style={{
                                        fontSize: '10px',
                                        padding: '1px 5px',
                                        borderRadius: '4px',
                                        background: 'rgba(168, 85, 247, 0.2)',
                                        color: '#c084fc',
                                        border: '1px solid rgba(168, 85, 247, 0.3)',
                                        fontWeight: 600,
                                        whiteSpace: 'nowrap'
                                      }}>
                                        +{prodInfo.bumpCount} bump
                                      </span>
                                    )}
                                  </div>
                                  {prodInfo.variantText && (
                                    <span style={{ fontSize: '10px', color: '#94a3b8', paddingLeft: '2px' }}>
                                      {prodInfo.variantText}
                                    </span>
                                  )}
                                </div>

                                <div style={{ display: 'flex', gap: '5px', flexShrink: 0 }}>
                                  <button
                                    className="cc-nav-item"
                                    style={{ width: 'auto', padding: '6px 8px', background: 'rgba(56,189,248,0.15)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.3)' }}
                                    onClick={() => handleOpenOrderModal(order)}
                                    title="Ver Detalhes & Rastreio"
                                  >
                                    <Eye size={13} />
                                  </button>
                                  <button
                                    className="cc-nav-item"
                                    style={{ width: 'auto', padding: '6px 8px', background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)' }}
                                    onClick={() => handleOpenWhatsApp(order)}
                                    title="WhatsApp Cobrança/Aprovação"
                                  >
                                    <MessageCircle size={13} />
                                  </button>
                                  {order.status === 'paid' && (
                                    <button
                                      className="cc-nav-item"
                                      style={{ width: 'auto', padding: '6px 8px', background: 'rgba(6,182,212,0.15)', color: '#06b6d4', border: '1px solid rgba(6,182,212,0.3)' }}
                                      onClick={() => handleSendTrackingWhatsApp(order)}
                                      title="Enviar Link de Rastreio no WhatsApp"
                                    >
                                      <Truck size={13} />
                                    </button>
                                  )}
                                  {order.status !== 'paid' && (
                                    <button
                                      className="cc-nav-item"
                                      style={{ width: 'auto', padding: '6px 8px', background: 'rgba(16,185,129,0.15)', color: '#10b981' }}
                                      onClick={() => handleApproveOrder(order.id)}
                                      title="Aprovar Manualmente"
                                    >
                                      <CheckCircle size={13} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                    {filteredOrders.length === 0 && (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                          Nenhum pedido encontrado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                currentPage={orderPage}
                totalPages={orderTotalPages}
                totalItems={filteredOrders.length}
                itemsPerPage={orderPageSize}
                onPageChange={setOrderPage}
                onItemsPerPageChange={(sz) => { setOrderPageSize(sz); setOrderPage(1); }}
                itemName="pedidos"
              />
            </div>
          )}

          {/* =========================================================
              TAB: COMPROVANTES DE PAGAMENTO PIX
              ========================================================= */}
          {activeTab === 'receipts' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Header Banner */}
              <div className="cc-card" style={{ borderLeft: '4px solid #ec4899' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Receipt size={22} style={{ color: '#ec4899' }} />
                      <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#fff', margin: 0 }}>
                        Central de Comprovantes PIX ({filteredReceipts.length})
                      </h2>
                    </div>
                    <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#94a3b8' }}>
                      Analise os comprovantes enviados pelos leads no checkout e aprove pedidos pendentes em 1 clique com disparo para a UTMify e TikTok.
                    </p>
                  </div>

                  {/* Summary Badges */}
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ padding: '8px 14px', borderRadius: '8px', backgroundColor: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.3)', textAlign: 'center' }}>
                      <span style={{ fontSize: '11px', color: '#ec4899', display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Total Recebidos</span>
                      <strong style={{ fontSize: '18px', color: '#fff' }}>{receiptsList.length}</strong>
                    </div>
                    <div style={{ padding: '8px 14px', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', textAlign: 'center' }}>
                      <span style={{ fontSize: '11px', color: '#ef4444', display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Aguardando Aprovação</span>
                      <strong style={{ fontSize: '18px', color: '#ef4444' }}>{pendingReceiptsCount}</strong>
                    </div>
                    <div style={{ padding: '8px 14px', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', textAlign: 'center' }}>
                      <span style={{ fontSize: '11px', color: '#10b981', display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Já Aprovados</span>
                      <strong style={{ fontSize: '18px', color: '#10b981' }}>{receiptsList.length - pendingReceiptsCount}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Filters & Search Bar */}
              <div className="cc-card">
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', flex: 1 }}>
                    <div style={{ position: 'relative', width: '320px' }}>
                      <input
                        type="text"
                        className="cc-input-field"
                        placeholder="Buscar por Nome, Telefone, CPF, Pedido..."
                        style={{ width: '100%', padding: '10px 12px 10px 34px', fontSize: '13px' }}
                        value={receiptSearchQuery}
                        onChange={(e) => setReceiptSearchQuery(e.target.value)}
                      />
                      <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                    </div>

                    <select
                      className="cc-input-field"
                      style={{ width: 'auto', padding: '10px 14px', fontSize: '13px', cursor: 'pointer' }}
                      value={receiptStatusFilter}
                      onChange={(e) => setReceiptStatusFilter(e.target.value as any)}
                    >
                      <option value="all">Todos os Comprovantes ({receiptsList.length})</option>
                      <option value="pending">Apenas Pendentes de Aprovação ({pendingReceiptsCount})</option>
                      <option value="approved">Apenas Já Aprovados ({receiptsList.length - pendingReceiptsCount})</option>
                    </select>
                  </div>

                  <button
                    className="cc-nav-item"
                    style={{ width: 'auto', padding: '8px 14px', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                    onClick={() => fetchAllData()}
                  >
                    <RefreshCw size={14} className={refreshing ? 'spin-animate' : ''} />
                    <span>Atualizar Lista</span>
                  </button>
                </div>
              </div>

              {/* Receipts List */}
              {filteredReceipts.length === 0 ? (
                <div className="cc-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
                  <Receipt size={48} style={{ color: '#475569', margin: '0 auto 16px' }} />
                  <h3 style={{ fontSize: '16px', color: '#fff', margin: '0 0 8px 0' }}>
                    Nenhum comprovante encontrado
                  </h3>
                  <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>
                    {receiptsList.length === 0
                      ? 'Quando os clientes anexarem o comprovante na tela de pagamento Pix, eles aparecerão aqui instantaneamente.'
                      : 'Nenhum comprovante corresponde aos filtros selecionados.'}
                  </p>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '16px' }}>
                  {filteredReceipts.map((order) => {
                    const isOrderPaid = order.status === 'paid' || order.orderStatus === 'paid';
                    const isPdf = order.receipt?.fileType?.includes('pdf') || order.receipt?.fileName?.endsWith('.pdf');
                    const cleanPhone = (order.customer?.phone || '').replace(/\D/g, '');
                    const waLink = cleanPhone
                      ? `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(`Olá ${order.customer?.name || 'Cliente'}! Aqui é da Miracle Brasil. Recebemos seu comprovante referente ao pedido #${order.trackingReference || order.id}.`)}`
                      : null;

                    return (
                      <div
                        key={order.id}
                        className="cc-card"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '14px',
                          border: !isOrderPaid ? '1.5px solid rgba(239, 68, 68, 0.4)' : '1px solid rgba(16, 185, 129, 0.3)',
                          backgroundColor: !isOrderPaid ? 'rgba(239, 68, 68, 0.03)' : 'rgba(16, 185, 129, 0.02)',
                          position: 'relative'
                        }}
                      >
                        {/* Card Header: Order ID + Status */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div>
                            <span style={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#38bdf8', display: 'block' }}>
                              PEDIDO #{order.trackingReference || order.id}
                            </span>
                            <strong style={{ fontSize: '16px', color: '#fff' }}>
                              {order.customer?.name || 'Cliente sem nome'}
                            </strong>
                          </div>

                          <span
                            className="cc-nav-badge"
                            style={{
                              backgroundColor: !isOrderPaid ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)',
                              borderColor: !isOrderPaid ? '#ef4444' : '#10b981',
                              color: !isOrderPaid ? '#ef4444' : '#10b981',
                              fontWeight: 700
                            }}
                          >
                            {!isOrderPaid ? '⏳ Aguardando Aprovação' : '✓ Pago & Liberado'}
                          </span>
                        </div>

                        {/* Customer & Order Data */}
                        <div style={{ fontSize: '12px', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#94a3b8' }}>Valor do Pedido:</span>
                            <strong style={{ color: '#10b981', fontSize: '14px' }}>R$ {(Number(order.amount) || 0).toFixed(2)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#94a3b8' }}>WhatsApp / Tel:</span>
                            <span>{order.customer?.phone || 'Não informado'}</span>
                          </div>
                          {order.customer?.cpf && (
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span style={{ color: '#94a3b8' }}>CPF:</span>
                              <span>{order.customer.cpf}</span>
                            </div>
                          )}
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#94a3b8' }}>Enviado em:</span>
                            <span>
                              {order.receipt?.uploadedAt
                                ? new Date(order.receipt.uploadedAt).toLocaleString('pt-BR')
                                : new Date(order.createdAt).toLocaleString('pt-BR')}
                            </span>
                          </div>
                        </div>

                        {/* Receipt Preview Thumbnail Box */}
                        <div
                          style={{
                            borderRadius: '8px',
                            overflow: 'hidden',
                            border: '1px solid rgba(255,255,255,0.1)',
                            backgroundColor: '#090d16',
                            position: 'relative',
                            cursor: 'pointer'
                          }}
                          onClick={() => {
                            if (order.receipt?.url) {
                              setPreviewReceiptModal({
                                url: order.receipt.url,
                                title: `Comprovante - ${order.customer?.name || 'Cliente'} (${order.id})`,
                                isPdf: !!isPdf,
                                orderId: order.id,
                                amount: order.amount,
                                customerName: order.customer?.name,
                                isPaid: isOrderPaid
                              });
                            }
                          }}
                        >
                          {isPdf ? (
                            <div style={{ padding: '30px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: '#ef4444' }}>
                              <FileText size={40} />
                              <span style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600 }}>Arquivo PDF do Banco</span>
                              <span style={{ fontSize: '11px', color: '#38bdf8' }}>Clique para abrir o documento</span>
                            </div>
                          ) : (
                            <div style={{ position: 'relative', width: '100%', height: '180px', backgroundColor: '#000' }}>
                              <img
                                src={order.receipt?.url}
                                alt="Comprovante"
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              />
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  backgroundColor: 'rgba(0,0,0,0.3)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '6px',
                                  color: '#fff',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  opacity: 0,
                                  transition: 'opacity 0.2s ease'
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                                onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                              >
                                <Eye size={16} /> Ver Comprovante Completo
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Actions Footer */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => {
                                if (order.receipt?.url) {
                                  setPreviewReceiptModal({
                                    url: order.receipt.url,
                                    title: `Comprovante - ${order.customer?.name || 'Cliente'} (${order.id})`,
                                    isPdf: !!isPdf,
                                    orderId: order.id,
                                    amount: order.amount,
                                    customerName: order.customer?.name,
                                    isPaid: isOrderPaid
                                  });
                                }
                              }}
                              style={{
                                flex: 1,
                                padding: '8px',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(56, 189, 248, 0.1)',
                                border: '1px solid rgba(56, 189, 248, 0.3)',
                                color: '#38bdf8',
                                fontSize: '12px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                              }}
                            >
                              <Eye size={14} /> Ver Ampliado
                            </button>

                            {waLink && (
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  padding: '8px 12px',
                                  borderRadius: '6px',
                                  backgroundColor: 'rgba(37, 211, 102, 0.15)',
                                  border: '1px solid rgba(37, 211, 102, 0.4)',
                                  color: '#25d366',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  textDecoration: 'none',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px'
                                }}
                                title="Conversar no WhatsApp"
                              >
                                <MessageCircle size={14} /> WhatsApp
                              </a>
                            )}
                          </div>

                          {!isOrderPaid ? (
                            <button
                              type="button"
                              onClick={() => handleApproveOrder(order.id)}
                              style={{
                                width: '100%',
                                padding: '10px',
                                borderRadius: '6px',
                                backgroundColor: '#10b981',
                                border: 'none',
                                color: '#ffffff',
                                fontSize: '13px',
                                fontWeight: 800,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                                boxShadow: '0 4px 12px rgba(16,185,129,0.3)'
                              }}
                            >
                              <CheckCircle size={16} /> APROVAR PEDIDO AGORA
                            </button>
                          ) : (
                            <div
                              style={{
                                width: '100%',
                                padding: '8px',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(16,185,129,0.15)',
                                border: '1px solid #10b981',
                                color: '#10b981',
                                fontSize: '12px',
                                fontWeight: 700,
                                textAlign: 'center',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px'
                              }}
                            >
                              <CheckCheck size={14} /> Aprovado & Disparado (UTMify / TikTok)
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB: ORIGENS DE PAGAMENTO: META ADS VS TIKTOK ADS
              ========================================================= */}
          {activeTab === 'traffic' && (
            <div>
              {/* Header Banner */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '16px',
                  marginBottom: '24px',
                  background: 'linear-gradient(135deg, rgba(24, 119, 242, 0.08) 0%, rgba(254, 44, 85, 0.08) 100%)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '16px',
                  padding: '24px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                    <div
                      style={{
                        padding: '6px 10px',
                        background: 'linear-gradient(90deg, #1877F2, #fe2c55)',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '11px',
                        fontWeight: 900,
                        letterSpacing: '0.5px'
                      }}
                    >
                      META VS TIKTOK
                    </div>
                    <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#fff', margin: 0 }}>
                      Separação de Pedidos por Canal de Tráfego
                    </h2>
                  </div>
                  <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                    Acompanhe em tempo real as vendas pagas geradas pelo <strong>Meta Ads (Instagram / Facebook)</strong> e pelo <strong>TikTok Ads</strong>.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <button
                    className="cc-btn-primary"
                    style={{
                      padding: '10px 18px',
                      fontSize: '12px',
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                    onClick={handleExportTrafficCSV}
                    title="Exportar dados filtrados em planilha CSV"
                  >
                    <Download size={15} />
                    Exportar Relatório CSV
                  </button>

                  <button
                    className="cc-nav-item"
                    style={{ width: 'auto', padding: '10px 14px', background: 'rgba(255, 255, 255, 0.05)', color: '#e2e8f0' }}
                    onClick={fetchAllData}
                    title="Atualizar lista de pedidos"
                  >
                    <RefreshCw size={14} />
                    Atualizar
                  </button>
                </div>
              </div>

              {/* Interactive Date Filter Bar */}
              <div
                className="cc-card"
                style={{
                  padding: '16px 20px',
                  marginBottom: '20px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  background: 'rgba(15, 23, 42, 0.65)',
                  border: '1px solid rgba(56, 189, 248, 0.2)'
                }}
              >
                {/* Left: Date Presets */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '6px' }}>
                    <Calendar size={15} style={{ color: '#38bdf8' }} />
                    <span style={{ fontSize: '11px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Período:
                    </span>
                  </div>

                  {[
                    { id: 'all', label: 'Todo o Período' },
                    { id: 'today', label: 'Hoje' },
                    { id: 'yesterday', label: 'Ontem' },
                    { id: '7d', label: 'Últimos 7 Dias' },
                    { id: '14d', label: 'Últimos 14 Dias' },
                    { id: '30d', label: 'Últimos 30 Dias' },
                    { id: 'this_month', label: 'Este Mês' },
                    { id: 'last_month', label: 'Mês Passado' }
                  ].map((preset) => {
                    const isActive = trafficDatePreset === preset.id && !trafficSelectedDay;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          border: isActive ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                          background: isActive ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                          color: isActive ? '#38bdf8' : '#cbd5e1'
                        }}
                        onClick={() => {
                          setTrafficDatePreset(preset.id as any);
                          setTrafficSelectedDay(null);
                          setTrafficStartDate('');
                          setTrafficEndDate('');
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Right: Custom Date Range & Reset */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#94a3b8' }}>
                    <span>De:</span>
                    <input
                      type="date"
                      className="cc-input-field"
                      style={{ padding: '4px 8px', fontSize: '11px', width: '130px' }}
                      value={trafficStartDate}
                      onChange={(e) => {
                        setTrafficStartDate(e.target.value);
                        setTrafficDatePreset('custom');
                        setTrafficSelectedDay(null);
                      }}
                    />
                    <span>Até:</span>
                    <input
                      type="date"
                      className="cc-input-field"
                      style={{ padding: '4px 8px', fontSize: '11px', width: '130px' }}
                      value={trafficEndDate}
                      onChange={(e) => {
                        setTrafficEndDate(e.target.value);
                        setTrafficDatePreset('custom');
                        setTrafficSelectedDay(null);
                      }}
                    />
                  </div>

                  {(trafficDatePreset !== 'all' || trafficSelectedDay || trafficStartDate || trafficEndDate) && (
                    <button
                      type="button"
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 600,
                        background: 'rgba(239, 68, 68, 0.15)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        color: '#f87171',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                      onClick={() => {
                        setTrafficDatePreset('all');
                        setTrafficSelectedDay(null);
                        setTrafficStartDate('');
                        setTrafficEndDate('');
                      }}
                      title="Resetar filtro de data"
                    >
                      <X size={12} /> Limpar
                    </button>
                  )}
                </div>
              </div>

              {/* Active Single Day Alert Banner */}
              {trafficSelectedDay && (
                <div
                  style={{
                    padding: '12px 18px',
                    borderRadius: '10px',
                    marginBottom: '20px',
                    background: 'rgba(56, 189, 248, 0.12)',
                    border: '1px solid #38bdf8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Calendar size={16} style={{ color: '#38bdf8' }} />
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc' }}>
                      Exibindo dados específicos do dia: <strong style={{ color: '#38bdf8' }}>{formatDisplayDate(trafficSelectedDay)}</strong>
                    </span>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                      (Cards, métricas e listagem de pedidos filtrados para esta data)
                    </span>
                  </div>
                  <button
                    type="button"
                    style={{
                      padding: '5px 12px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: 700,
                      background: 'rgba(255,255,255,0.1)',
                      border: 'none',
                      color: '#fff',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    onClick={() => setTrafficSelectedDay(null)}
                  >
                    <X size={13} /> Ver Todos os Dias
                  </button>
                </div>
              )}

              {/* Top Executive KPI Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
                  gap: '16px',
                  marginBottom: '24px'
                }}
              >
                {/* META ADS CARD */}
                <div
                  className="cc-card"
                  style={{
                    padding: '20px',
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    border: trafficChannelFilter === 'meta' ? '2px solid #1877F2' : '1px solid rgba(24, 119, 242, 0.3)',
                    boxShadow: trafficChannelFilter === 'meta' ? '0 0 20px rgba(24, 119, 242, 0.3)' : 'none',
                    background: 'linear-gradient(180deg, rgba(24, 119, 242, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%)'
                  }}
                  onClick={() => setTrafficChannelFilter(prev => prev === 'meta' ? 'all' : 'meta')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          background: '#1877F2',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          fontWeight: 900,
                          fontSize: '14px'
                        }}
                      >
                        f
                      </span>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.5px' }}>
                          META ADS
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Instagram & Facebook
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '11px',
                        padding: '3px 8px',
                        borderRadius: '20px',
                        background: 'rgba(56, 189, 248, 0.15)',
                        color: '#38bdf8',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        fontWeight: 700
                      }}
                    >
                      {channelStats.totalPaidRevenue > 0
                        ? `${((channelStats.meta.revenue / channelStats.totalPaidRevenue) * 100).toFixed(1)}% do total`
                        : '0%'}
                    </span>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Faturamento Pago
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: 900, color: '#38bdf8', fontFamily: 'JetBrains Mono, monospace' }}>
                      R$ {channelStats.meta.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      background: 'rgba(0, 0, 0, 0.25)',
                      padding: '12px',
                      borderRadius: '10px',
                      fontSize: '12px'
                    }}
                  >
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>PEDIDOS PAGOS</div>
                      <div style={{ fontWeight: 800, color: '#10b981', fontSize: '15px' }}>
                        {channelStats.meta.paidCount}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>TICKET MÉDIO</div>
                      <div style={{ fontWeight: 800, color: '#e2e8f0', fontSize: '14px' }}>
                        R$ {channelStats.meta.avgTicket.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>AGUARDANDO PIX</div>
                      <div style={{ fontWeight: 700, color: '#f59e0b', fontSize: '13px' }}>
                        {channelStats.meta.pendingCount}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>CONVERSÃO PIX</div>
                      <div style={{ fontWeight: 700, color: '#38bdf8', fontSize: '13px' }}>
                        {channelStats.meta.paidRate.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '12px', textAlign: 'right' }}>
                    <span style={{ fontSize: '11px', color: trafficChannelFilter === 'meta' ? '#38bdf8' : '#64748b' }}>
                      {trafficChannelFilter === 'meta' ? '✓ Filtro Ativo' : 'Clique para filtrar pedidos Meta →'}
                    </span>
                  </div>
                </div>

                {/* TIKTOK ADS CARD */}
                <div
                  className="cc-card"
                  style={{
                    padding: '20px',
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    border: trafficChannelFilter === 'tiktok' ? '2px solid #fe2c55' : '1px solid rgba(254, 44, 85, 0.3)',
                    boxShadow: trafficChannelFilter === 'tiktok' ? '0 0 20px rgba(254, 44, 85, 0.3)' : 'none',
                    background: 'linear-gradient(180deg, rgba(254, 44, 85, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%)'
                  }}
                  onClick={() => setTrafficChannelFilter(prev => prev === 'tiktok' ? 'all' : 'tiktok')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          background: '#000',
                          border: '1px solid rgba(254, 44, 85, 0.5)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fe2c55',
                          fontWeight: 900,
                          fontSize: '14px'
                        }}
                      >
                        🎵
                      </span>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 800, color: '#f43f5e', letterSpacing: '0.5px' }}>
                          TIKTOK ADS
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          TikTok For Business
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '11px',
                        padding: '3px 8px',
                        borderRadius: '20px',
                        background: 'rgba(254, 44, 85, 0.15)',
                        color: '#f43f5e',
                        border: '1px solid rgba(254, 44, 85, 0.3)',
                        fontWeight: 700
                      }}
                    >
                      {channelStats.totalPaidRevenue > 0
                        ? `${((channelStats.tiktok.revenue / channelStats.totalPaidRevenue) * 100).toFixed(1)}% do total`
                        : '0%'}
                    </span>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Faturamento Pago
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: 900, color: '#f43f5e', fontFamily: 'JetBrains Mono, monospace' }}>
                      R$ {channelStats.tiktok.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      background: 'rgba(0, 0, 0, 0.25)',
                      padding: '12px',
                      borderRadius: '10px',
                      fontSize: '12px'
                    }}
                  >
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>PEDIDOS PAGOS</div>
                      <div style={{ fontWeight: 800, color: '#10b981', fontSize: '15px' }}>
                        {channelStats.tiktok.paidCount}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>TICKET MÉDIO</div>
                      <div style={{ fontWeight: 800, color: '#e2e8f0', fontSize: '14px' }}>
                        R$ {channelStats.tiktok.avgTicket.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>AGUARDANDO PIX</div>
                      <div style={{ fontWeight: 700, color: '#f59e0b', fontSize: '13px' }}>
                        {channelStats.tiktok.pendingCount}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>CONVERSÃO PIX</div>
                      <div style={{ fontWeight: 700, color: '#f43f5e', fontSize: '13px' }}>
                        {channelStats.tiktok.paidRate.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '12px', textAlign: 'right' }}>
                    <span style={{ fontSize: '11px', color: trafficChannelFilter === 'tiktok' ? '#f43f5e' : '#64748b' }}>
                      {trafficChannelFilter === 'tiktok' ? '✓ Filtro Ativo' : 'Clique para filtrar pedidos TikTok →'}
                    </span>
                  </div>
                </div>

                {/* TOTAL GERAL CONSOLIDADO CARD */}
                <div
                  className="cc-card"
                  style={{
                    padding: '20px',
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    border: trafficChannelFilter === 'all' ? '2px solid #10b981' : '1px solid rgba(16, 185, 129, 0.3)',
                    boxShadow: trafficChannelFilter === 'all' ? '0 0 20px rgba(16, 185, 129, 0.2)' : 'none',
                    background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%)'
                  }}
                  onClick={() => setTrafficChannelFilter('all')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          background: 'rgba(16, 185, 129, 0.2)',
                          border: '1px solid #10b981',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#10b981',
                          fontWeight: 900,
                          fontSize: '14px'
                        }}
                      >
                        ✓
                      </span>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 800, color: '#10b981', letterSpacing: '0.5px' }}>
                          TOTAL GERAL APROVADO
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Todos os Canais Somados
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '11px',
                        padding: '3px 8px',
                        borderRadius: '20px',
                        background: 'rgba(16, 185, 129, 0.15)',
                        color: '#10b981',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        fontWeight: 700
                      }}
                    >
                      {channelStats.totalPaidCount} vendas
                    </span>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Receita Total Aprovada
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: 900, color: '#10b981', fontFamily: 'JetBrains Mono, monospace' }}>
                      R$ {channelStats.totalPaidRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      background: 'rgba(0, 0, 0, 0.25)',
                      padding: '12px',
                      borderRadius: '10px',
                      fontSize: '12px'
                    }}
                  >
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>SHARE META</div>
                      <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: '14px' }}>
                        {channelStats.totalPaidRevenue > 0
                          ? `${((channelStats.meta.revenue / channelStats.totalPaidRevenue) * 100).toFixed(1)}%`
                          : '0%'}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>SHARE TIKTOK</div>
                      <div style={{ fontWeight: 800, color: '#f43f5e', fontSize: '14px' }}>
                        {channelStats.totalPaidRevenue > 0
                          ? `${((channelStats.tiktok.revenue / channelStats.totalPaidRevenue) * 100).toFixed(1)}%`
                          : '0%'}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>OUTROS / DIRETO</div>
                      <div style={{ fontWeight: 700, color: '#94a3b8', fontSize: '13px' }}>
                        R$ {channelStats.other.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>PEDIDOS DIRETO</div>
                      <div style={{ fontWeight: 700, color: '#94a3b8', fontSize: '13px' }}>
                        {channelStats.other.paidCount} pagos
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '12px', textAlign: 'right' }}>
                    <span style={{ fontSize: '11px', color: trafficChannelFilter === 'all' ? '#10b981' : '#64748b' }}>
                      {trafficChannelFilter === 'all' ? '✓ Exibindo Todos os Canais' : 'Clique para ver Todos →'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Daily Sales Table: Meta vs TikTok by Day */}
              <div className="cc-card" style={{ marginBottom: '24px' }}>
                <div
                  className="cc-card-header"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '16px 20px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
                  }}
                >
                  <div>
                    <div className="cc-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Calendar size={16} style={{ color: '#38bdf8' }} />
                      <span>Vendas Diárias por Origem (Meta vs TikTok por Dia)</span>
                    </div>
                    <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                      Acompanhamento dia a dia: quanto cada canal vendeu em reais (R$), volume de pedidos pagos e ticket médio.
                    </p>
                  </div>

                  <button
                    type="button"
                    style={{
                      padding: '8px 14px',
                      fontSize: '11px',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'rgba(56, 189, 248, 0.1)',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                      color: '#38bdf8',
                      cursor: 'pointer',
                      borderRadius: '6px'
                    }}
                    onClick={handleExportDailyCSV}
                    title="Baixar planilha de vendas diárias em CSV"
                  >
                    <Download size={13} /> Exportar Vendas Diárias (CSV)
                  </button>
                </div>

                <div className="cc-table-container" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                  <table className="cc-table">
                    <thead>
                      <tr>
                        <th style={{ minWidth: '170px' }}>Data / Dia</th>
                        <th style={{ textAlign: 'right', minWidth: '180px', color: '#38bdf8' }}>🔷 Meta Ads (FB / IG)</th>
                        <th style={{ textAlign: 'right', minWidth: '180px', color: '#f43f5e' }}>⬛ TikTok Ads</th>
                        <th style={{ textAlign: 'right', minWidth: '140px', color: '#94a3b8' }}>🌐 Direto / Outros</th>
                        <th style={{ textAlign: 'right', minWidth: '160px', color: '#10b981' }}>🏆 Total do Dia</th>
                        <th style={{ textAlign: 'center', minWidth: '140px' }}>Divisão (Share)</th>
                        <th style={{ textAlign: 'center', minWidth: '120px' }}>Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDailyStats.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                            Nenhuma venda registrada no período selecionado.
                          </td>
                        </tr>
                      ) : (
                        filteredDailyStats.map((day) => {
                          const isSelected = trafficSelectedDay === day.dateKey;
                          const isToday = day.displayDate.includes('HOJE');
                          const isYesterday = day.displayDate.includes('ONTEM');

                          return (
                            <tr
                              key={day.dateKey}
                              style={{
                                backgroundColor: isSelected
                                  ? 'rgba(56, 189, 248, 0.12)'
                                  : isToday
                                  ? 'rgba(16, 185, 129, 0.04)'
                                  : 'transparent',
                                borderLeft: isSelected
                                  ? '3px solid #38bdf8'
                                  : isToday
                                  ? '3px solid #10b981'
                                  : isYesterday
                                  ? '3px solid #f59e0b'
                                  : '3px solid transparent'
                              }}
                            >
                              {/* Date */}
                              <td>
                                <div style={{ fontWeight: 700, color: isToday ? '#10b981' : isYesterday ? '#f59e0b' : '#f8fafc', fontSize: '13px' }}>
                                  {day.displayDate}
                                </div>
                              </td>

                              {/* Meta Ads */}
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ fontFamily: 'JetBrains Mono', fontWeight: 800, color: day.metaRevenue > 0 ? '#38bdf8' : '#64748b', fontSize: '13px' }}>
                                  R$ {day.metaRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                                  <span><strong>{day.metaCount}</strong> {day.metaCount === 1 ? 'venda' : 'vendas'}</span>
                                  {day.metaCount > 0 && <span style={{ color: '#64748b' }}>• TM R$ {day.metaAvgTicket.toFixed(2)}</span>}
                                </div>
                              </td>

                              {/* TikTok Ads */}
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ fontFamily: 'JetBrains Mono', fontWeight: 800, color: day.tiktokRevenue > 0 ? '#f43f5e' : '#64748b', fontSize: '13px' }}>
                                  R$ {day.tiktokRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                                  <span><strong>{day.tiktokCount}</strong> {day.tiktokCount === 1 ? 'venda' : 'vendas'}</span>
                                  {day.tiktokCount > 0 && <span style={{ color: '#64748b' }}>• TM R$ {day.tiktokAvgTicket.toFixed(2)}</span>}
                                </div>
                              </td>

                              {/* Other / Direct */}
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: day.otherRevenue > 0 ? '#cbd5e1' : '#64748b', fontSize: '12px' }}>
                                  R$ {day.otherRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>
                                  {day.otherCount} {day.otherCount === 1 ? 'venda' : 'vendas'}
                                </div>
                              </td>

                              {/* Total Day */}
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ fontFamily: 'JetBrains Mono', fontWeight: 900, color: '#10b981', fontSize: '14px' }}>
                                  R$ {day.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8' }}>
                                  {day.totalCount} {day.totalCount === 1 ? 'venda total' : 'vendas totais'}
                                </div>
                              </td>

                              {/* Share Visual Bar */}
                              <td style={{ textAlign: 'center' }}>
                                {day.totalRevenue > 0 ? (
                                  <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: 700, marginBottom: '4px' }}>
                                      <span style={{ color: '#38bdf8' }}>{day.metaShare.toFixed(0)}% Meta</span>
                                      <span style={{ color: '#f43f5e' }}>{day.tiktokShare.toFixed(0)}% TT</span>
                                    </div>
                                    <div style={{ width: '100%', height: '6px', borderRadius: '3px', background: 'rgba(255,255,255,0.1)', overflow: 'hidden', display: 'flex' }}>
                                      <div style={{ width: `${day.metaShare}%`, background: '#1877F2', height: '100%' }} title={`Meta: ${day.metaShare.toFixed(1)}%`} />
                                      <div style={{ width: `${day.tiktokShare}%`, background: '#fe2c55', height: '100%' }} title={`TikTok: ${day.tiktokShare.toFixed(1)}%`} />
                                    </div>
                                  </div>
                                ) : (
                                  <span style={{ color: '#64748b', fontSize: '11px' }}>-</span>
                                )}
                              </td>

                              {/* Action Button */}
                              <td style={{ textAlign: 'center' }}>
                                <button
                                  type="button"
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: '6px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    border: isSelected ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.15)',
                                    background: isSelected ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                                    color: isSelected ? '#38bdf8' : '#e2e8f0'
                                  }}
                                  onClick={() => setTrafficSelectedDay(isSelected ? null : day.dateKey)}
                                  title={isSelected ? 'Remover filtro deste dia' : 'Ver apenas os pedidos deste dia na tabela'}
                                >
                                  {isSelected ? '✓ Filtrado' : 'Ver Pedidos'}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>

                    {/* Table Footer: Total of Filtered Period */}
                    {filteredDailyStats.length > 0 && (
                      <tfoot>
                        <tr style={{ background: 'rgba(0, 0, 0, 0.4)', fontWeight: 800, borderTop: '2px solid rgba(255, 255, 255, 0.15)' }}>
                          <td>
                            <div style={{ fontSize: '12px', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                              TOTAL DO PERÍODO ({filteredDailyStats.length} dias)
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ fontFamily: 'JetBrains Mono', color: '#38bdf8', fontSize: '13px' }}>
                              R$ {filteredDailyStats.reduce((s, d) => s + d.metaRevenue, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                              {filteredDailyStats.reduce((s, d) => s + d.metaCount, 0)} vendas Meta
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ fontFamily: 'JetBrains Mono', color: '#f43f5e', fontSize: '13px' }}>
                              R$ {filteredDailyStats.reduce((s, d) => s + d.tiktokRevenue, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                              {filteredDailyStats.reduce((s, d) => s + d.tiktokCount, 0)} vendas TikTok
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ fontFamily: 'JetBrains Mono', color: '#cbd5e1', fontSize: '12px' }}>
                              R$ {filteredDailyStats.reduce((s, d) => s + d.otherRevenue, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              {filteredDailyStats.reduce((s, d) => s + d.otherCount, 0)} vendas
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ fontFamily: 'JetBrains Mono', color: '#10b981', fontSize: '15px' }}>
                              R$ {filteredDailyStats.reduce((s, d) => s + d.totalRevenue, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                              {filteredDailyStats.reduce((s, d) => s + d.totalCount, 0)} vendas totais
                            </div>
                          </td>
                          <td colSpan={2} />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* Campaign Performance Tables (Meta vs TikTok) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))',
                  gap: '16px',
                  marginBottom: '24px'
                }}
              >
                {/* Meta Top Campaigns */}
                <div className="cc-card">
                  <div className="cc-card-header" style={{ borderBottom: '1px solid rgba(24, 119, 242, 0.2)' }}>
                    <div className="cc-card-title" style={{ color: '#38bdf8' }}>
                      <TrendingUp size={16} />
                      Top Campanhas Meta Ads (Instagram / Facebook)
                    </div>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                      {channelStats.meta.campaigns.length} campanhas com vendas
                    </span>
                  </div>
                  <div style={{ padding: '0', maxHeight: '280px', overflowY: 'auto' }}>
                    {channelStats.meta.campaigns.length === 0 ? (
                      <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                        Nenhuma venda registrada com campanha Meta.
                      </div>
                    ) : (
                      <table className="cc-table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th>Campanha (utm_campaign)</th>
                            <th style={{ textAlign: 'center' }}>Vendas</th>
                            <th style={{ textAlign: 'right' }}>Faturamento</th>
                            <th style={{ textAlign: 'right' }}>Ticket Médio</th>
                          </tr>
                        </thead>
                        <tbody>
                          {channelStats.meta.campaigns.map((camp, idx) => (
                            <tr key={idx}>
                              <td>
                                <div style={{ fontWeight: 600, color: '#e2e8f0', fontSize: '12px' }}>
                                  {camp.name}
                                </div>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span style={{ padding: '2px 8px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', fontSize: '11px', fontWeight: 700 }}>
                                  {camp.count}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right', fontFamily: 'JetBrains Mono', color: '#38bdf8', fontWeight: 700 }}>
                                R$ {camp.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td style={{ textAlign: 'right', fontFamily: 'JetBrains Mono', color: '#94a3b8', fontSize: '11px' }}>
                                R$ {(camp.revenue / (camp.count || 1)).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

                {/* TikTok Top Campaigns */}
                <div className="cc-card">
                  <div className="cc-card-header" style={{ borderBottom: '1px solid rgba(254, 44, 85, 0.2)' }}>
                    <div className="cc-card-title" style={{ color: '#f43f5e' }}>
                      <TrendingUp size={16} />
                      Top Campanhas TikTok Ads
                    </div>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                      {channelStats.tiktok.campaigns.length} campanhas com vendas
                    </span>
                  </div>
                  <div style={{ padding: '0', maxHeight: '280px', overflowY: 'auto' }}>
                    {channelStats.tiktok.campaigns.length === 0 ? (
                      <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                        Nenhuma venda registrada com campanha TikTok.
                      </div>
                    ) : (
                      <table className="cc-table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th>Campanha (utm_campaign)</th>
                            <th style={{ textAlign: 'center' }}>Vendas</th>
                            <th style={{ textAlign: 'right' }}>Faturamento</th>
                            <th style={{ textAlign: 'right' }}>Ticket Médio</th>
                          </tr>
                        </thead>
                        <tbody>
                          {channelStats.tiktok.campaigns.map((camp, idx) => (
                            <tr key={idx}>
                              <td>
                                <div style={{ fontWeight: 600, color: '#e2e8f0', fontSize: '12px' }}>
                                  {camp.name}
                                </div>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span style={{ padding: '2px 8px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', fontSize: '11px', fontWeight: 700 }}>
                                  {camp.count}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right', fontFamily: 'JetBrains Mono', color: '#f43f5e', fontWeight: 700 }}>
                                R$ {camp.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td style={{ textAlign: 'right', fontFamily: 'JetBrains Mono', color: '#94a3b8', fontSize: '11px' }}>
                                R$ {(camp.revenue / (camp.count || 1)).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>

              {/* Orders Table Container */}
              <div className="cc-card">
                <div
                  className="cc-card-header"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    padding: '16px 20px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div className="cc-card-title">
                      <ShoppingCart size={16} style={{ color: '#38bdf8' }} />
                      Pedidos Filtrados ({filteredTrafficOrders.length})
                    </div>
                  </div>

                  {/* Channel Tabs */}
                  <div style={{ display: 'flex', gap: '6px', background: 'rgba(255,255,255,0.04)', padding: '4px', borderRadius: '8px' }}>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: 'none',
                        background: trafficChannelFilter === 'all' ? '#334155' : 'transparent',
                        color: trafficChannelFilter === 'all' ? '#fff' : '#94a3b8'
                      }}
                      onClick={() => setTrafficChannelFilter('all')}
                    >
                      Todos ({channelStats.totalPaidCount})
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: 'none',
                        background: trafficChannelFilter === 'meta' ? 'rgba(24, 119, 242, 0.25)' : 'transparent',
                        color: trafficChannelFilter === 'meta' ? '#38bdf8' : '#94a3b8',
                        borderBottom: trafficChannelFilter === 'meta' ? '2px solid #1877F2' : 'none'
                      }}
                      onClick={() => setTrafficChannelFilter('meta')}
                    >
                      🔷 Meta Ads ({channelStats.meta.paidCount})
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: 'none',
                        background: trafficChannelFilter === 'tiktok' ? 'rgba(254, 44, 85, 0.25)' : 'transparent',
                        color: trafficChannelFilter === 'tiktok' ? '#f43f5e' : '#94a3b8',
                        borderBottom: trafficChannelFilter === 'tiktok' ? '2px solid #fe2c55' : 'none'
                      }}
                      onClick={() => setTrafficChannelFilter('tiktok')}
                    >
                      ⬛ TikTok Ads ({channelStats.tiktok.paidCount})
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: 'none',
                        background: trafficChannelFilter === 'other' ? '#334155' : 'transparent',
                        color: trafficChannelFilter === 'other' ? '#fff' : '#94a3b8'
                      }}
                      onClick={() => setTrafficChannelFilter('other')}
                    >
                      🌐 Direto ({channelStats.other.paidCount})
                    </button>
                  </div>

                  {/* Status Pills */}
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: `1px solid ${trafficStatusFilter === 'paid' ? '#10b981' : 'rgba(255,255,255,0.1)'}`,
                        background: trafficStatusFilter === 'paid' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
                        color: trafficStatusFilter === 'paid' ? '#10b981' : '#94a3b8'
                      }}
                      onClick={() => setTrafficStatusFilter('paid')}
                    >
                      ✓ Apenas Pagos
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: `1px solid ${trafficStatusFilter === 'pending' ? '#f59e0b' : 'rgba(255,255,255,0.1)'}`,
                        background: trafficStatusFilter === 'pending' ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                        color: trafficStatusFilter === 'pending' ? '#f59e0b' : '#94a3b8'
                      }}
                      onClick={() => setTrafficStatusFilter('pending')}
                    >
                      ⏳ Pendentes
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: `1px solid ${trafficStatusFilter === 'all' ? '#94a3b8' : 'rgba(255,255,255,0.1)'}`,
                        background: trafficStatusFilter === 'all' ? 'rgba(148, 163, 184, 0.15)' : 'transparent',
                        color: trafficStatusFilter === 'all' ? '#fff' : '#94a3b8'
                      }}
                      onClick={() => setTrafficStatusFilter('all')}
                    >
                      Todos
                    </button>
                  </div>
                </div>

                {/* Search Bar */}
                <div style={{ padding: '12px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="cc-search-container" style={{ width: '100%', maxWidth: '100%' }}>
                    <Search className="cc-search-icon" size={16} />
                    <input
                      type="text"
                      className="cc-search-input"
                      placeholder="Buscar por cliente, telefone, CPF, campanha, conjunto, criativo, click_id, ID do pedido..."
                      value={trafficSearchQuery}
                      onChange={(e) => setTrafficSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                {/* Orders List / Table */}
                <div className="cc-table-container">
                  <table className="cc-table">
                    <thead>
                      <tr>
                        <th>Canal / Origem</th>
                        <th>Data / Hora</th>
                        <th>Cliente</th>
                        <th>Rastreio UTM & Criativo</th>
                        <th>Produto</th>
                        <th style={{ textAlign: 'right' }}>Valor</th>
                        <th style={{ textAlign: 'center' }}>Status</th>
                        <th style={{ textAlign: 'center' }}>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTrafficOrders.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                            Nenhum pedido encontrado com os filtros selecionados.
                          </td>
                        </tr>
                      ) : (
                        paginatedTrafficOrders.map((order) => {
                          const isPaid = order.status === 'paid' || order.orderStatus === 'paid';
                          const origin = order.trafficOrigin;

                          return (
                            <tr key={order.id}>
                              {/* Canal / Origem Badge */}
                              <td>
                                {origin === 'meta' && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 10px',
                                      borderRadius: '12px',
                                      fontSize: '11px',
                                      fontWeight: 800,
                                      background: 'rgba(24, 119, 242, 0.15)',
                                      color: '#38bdf8',
                                      border: '1px solid rgba(56, 189, 248, 0.3)'
                                    }}
                                  >
                                    🔷 META ADS
                                  </span>
                                )}
                                {origin === 'tiktok' && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 10px',
                                      borderRadius: '12px',
                                      fontSize: '11px',
                                      fontWeight: 800,
                                      background: 'rgba(254, 44, 85, 0.15)',
                                      color: '#f43f5e',
                                      border: '1px solid rgba(254, 44, 85, 0.3)'
                                    }}
                                  >
                                    ⬛ TIKTOK
                                  </span>
                                )}
                                {origin === 'google' && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 10px',
                                      borderRadius: '12px',
                                      fontSize: '11px',
                                      fontWeight: 800,
                                      background: 'rgba(234, 67, 53, 0.15)',
                                      color: '#f87171',
                                      border: '1px solid rgba(234, 67, 53, 0.3)'
                                    }}
                                  >
                                    🔴 GOOGLE
                                  </span>
                                )}
                                {origin === 'other' && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      padding: '3px 10px',
                                      borderRadius: '12px',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      background: 'rgba(148, 163, 184, 0.1)',
                                      color: '#94a3b8',
                                      border: '1px solid rgba(148, 163, 184, 0.2)'
                                    }}
                                  >
                                    🌐 DIRETO
                                  </span>
                                )}
                              </td>

                              {/* Data / Hora */}
                              <td>
                                <div style={{ fontSize: '12px', color: '#e2e8f0' }}>
                                  {new Date(order.createdAt).toLocaleDateString('pt-BR')}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>
                                  {new Date(order.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </td>

                              {/* Cliente */}
                              <td>
                                <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: '13px' }}>
                                  {order.customer?.name || 'Cliente'}
                                </div>
                                <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span>{order.customer?.phone || '-'}</span>
                                  {order.customer?.cpf && (
                                    <span style={{ color: '#64748b' }}>• CPF: {order.customer.cpf.slice(0, 3)}...</span>
                                  )}
                                </div>
                              </td>

                              {/* UTM Details */}
                              <td>
                                <div style={{ fontWeight: 700, color: '#e2e8f0', fontSize: '12px' }}>
                                  {order.utm?.utm_campaign ? (
                                    <span>🎯 {order.utm.utm_campaign}</span>
                                  ) : (
                                    <span style={{ color: '#64748b' }}>Sem campanha</span>
                                  )}
                                </div>
                                <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                  {order.utm?.utm_medium && <span>Conjunto: <strong>{order.utm.utm_medium}</strong></span>}
                                  {order.utm?.utm_content && <span>Criativo: <strong>{order.utm.utm_content}</strong></span>}
                                  {(order.utm?.fbclid || order.utm?.ttclid) && (
                                    <span style={{ color: '#38bdf8' }} title={order.utm?.fbclid || order.utm?.ttclid}>
                                      • Click ID: {(order.utm?.fbclid || order.utm?.ttclid || '').substring(0, 10)}...
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Produto */}
                              <td>
                                {(() => {
                                  const prodInfo = getOrderProductInfo(order);
                                  return (
                                    <span style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      padding: '3px 8px',
                                      borderRadius: '6px',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      fontFamily: 'JetBrains Mono, monospace',
                                      background: prodInfo.isTikTok ? 'rgba(236, 72, 153, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                                      color: prodInfo.isTikTok ? '#f472b6' : '#38bdf8',
                                      border: prodInfo.isTikTok ? '1px solid rgba(236, 72, 153, 0.3)' : '1px solid rgba(56, 189, 248, 0.3)',
                                      whiteSpace: 'nowrap'
                                    }}>
                                      {prodInfo.isTikTok ? '🌸' : '✨'} {prodInfo.name}
                                    </span>
                                  );
                                })()}
                              </td>

                              {/* Valor */}
                              <td style={{ textAlign: 'right' }}>
                                <span style={{ fontWeight: 800, color: isPaid ? '#10b981' : '#e2e8f0', fontSize: '13px', fontFamily: 'JetBrains Mono' }}>
                                  R$ {Number(order.amount).toFixed(2)}
                                </span>
                              </td>

                              {/* Status */}
                              <td style={{ textAlign: 'center' }}>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '4px 10px',
                                    borderRadius: '20px',
                                    fontSize: '11px',
                                    fontWeight: 800,
                                    background: isPaid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                    color: isPaid ? '#10b981' : '#f59e0b',
                                    border: `1px solid ${isPaid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
                                  }}
                                >
                                  {isPaid ? <CheckCircle size={12} /> : <Clock size={12} />}
                                  {isPaid ? 'PAGO' : 'AGUARDANDO PIX'}
                                </span>
                              </td>

                              {/* Ações */}
                              <td style={{ textAlign: 'center' }}>
                                <div style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
                                  <button
                                    className="cc-nav-item"
                                    style={{ width: 'auto', padding: '6px 8px', background: 'rgba(56,189,248,0.15)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.3)' }}
                                    onClick={() => handleOpenOrderModal(order)}
                                    title="Ver Detalhes do Pedido e Rastreio"
                                  >
                                    <Eye size={13} />
                                  </button>
                                  <button
                                    className="cc-nav-item"
                                    style={{ width: 'auto', padding: '6px 8px', background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)' }}
                                    onClick={() => handleOpenWhatsApp(order)}
                                    title="Chamar no WhatsApp"
                                  >
                                    <MessageCircle size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={trafficPage}
                  totalPages={trafficTotalPages}
                  totalItems={filteredTrafficOrders.length}
                  itemsPerPage={trafficPageSize}
                  onPageChange={setTrafficPage}
                  onItemsPerPageChange={(sz) => { setTrafficPageSize(sz); setTrafficPage(1); }}
                  itemName="pedidos"
                />
              </div>
            </div>
          )}

          {/* =========================================================
              TAB: INTEGRAÇÕES & DISPARO MANUAL UTMIFY
              ========================================================= */}
          {(activeTab === 'settings' || activeTab === 'analytics') && (
            <div>
              {/* Manual UTMify Dispatch */}
              <div className="cc-card">
                <div className="cc-card-header">
                  <div className="cc-card-title">
                    <Zap size={16} style={{ color: '#ec4899' }} />
                    Disparo Manual de Vendas para a UTMify
                  </div>
                </div>

                <div style={{ padding: '24px' }}>
                  <form onSubmit={handleManualDispatch}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                      <div className="cc-input-group">
                        <label className="cc-input-label">VALOR (R$)</label>
                        <input
                          type="number"
                          step="0.01"
                          className="cc-input-field"
                          value={manualSaleForm.amount}
                          onChange={(e) => setManualSaleForm({ ...manualSaleForm, amount: e.target.value })}
                          required
                        />
                      </div>

                      <div className="cc-input-group">
                        <label className="cc-input-label">NOME CLIENTE</label>
                        <input
                          type="text"
                          className="cc-input-field"
                          value={manualSaleForm.customerName}
                          onChange={(e) => setManualSaleForm({ ...manualSaleForm, customerName: e.target.value })}
                          required
                        />
                      </div>

                      <div className="cc-input-group">
                        <label className="cc-input-label">E-MAIL</label>
                        <input
                          type="email"
                          className="cc-input-field"
                          value={manualSaleForm.customerEmail}
                          onChange={(e) => setManualSaleForm({ ...manualSaleForm, customerEmail: e.target.value })}
                          required
                        />
                      </div>

                      <div className="cc-input-group">
                        <label className="cc-input-label">WHATSAPP / TEL</label>
                        <input
                          type="text"
                          className="cc-input-field"
                          value={manualSaleForm.customerPhone}
                          onChange={(e) => setManualSaleForm({ ...manualSaleForm, customerPhone: e.target.value })}
                          required
                        />
                      </div>

                      <div className="cc-input-group">
                        <label className="cc-input-label">CPF</label>
                        <input
                          type="text"
                          className="cc-input-field"
                          value={manualSaleForm.customerCpf}
                          onChange={(e) => setManualSaleForm({ ...manualSaleForm, customerCpf: e.target.value })}
                          required
                        />
                      </div>

                      <div className="cc-input-group">
                        <label className="cc-input-label">UTM SOURCE</label>
                        <input
                          type="text"
                          className="cc-input-field"
                          value={manualSaleForm.utmSource}
                          onChange={(e) => setManualSaleForm({ ...manualSaleForm, utmSource: e.target.value })}
                        />
                      </div>
                    </div>

                    {dispatchResult && (
                      <div
                        style={{
                          padding: '12px 16px',
                          borderRadius: '8px',
                          marginBottom: '20px',
                          fontSize: '13px',
                          fontFamily: 'JetBrains Mono',
                          background: dispatchResult.success ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          color: dispatchResult.success ? '#10b981' : '#ef4444',
                          border: `1px solid ${dispatchResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                        }}
                      >
                        {dispatchResult.message}
                      </div>
                    )}

                    <button type="submit" className="cc-btn-primary" style={{ maxWidth: '280px' }} disabled={dispatchLoading}>
                      <Send size={15} />
                      {dispatchLoading ? 'DISPARANDO...' : 'DISPARAR PARA UTMIFY'}
                    </button>
                  </form>
                </div>
              </div>

              {/* Status Connections */}
              <div className="cc-kpi-grid">
                <div className="cc-kpi-card">
                  <div className="cc-kpi-header">
                    <span className="cc-kpi-title">SUPABASE CLOUD</span>
                    <CheckCircle size={16} style={{ color: '#10b981' }} />
                  </div>
                  <div style={{ fontSize: '13px', color: '#10b981', fontWeight: 700 }}>CONECTADO (ONLINE)</div>
                  <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>jjcmfkwrbwlsgcsdaaeb.supabase.co</div>
                </div>

                <div className="cc-kpi-card">
                  <div className="cc-kpi-header">
                    <span className="cc-kpi-title">UTMIFY API SERVER</span>
                    <CheckCircle size={16} style={{ color: '#10b981' }} />
                  </div>
                  <div style={{ fontSize: '13px', color: '#10b981', fontWeight: 700 }}>AUTENTICADO (HTTP 200)</div>
                  <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>Deduplicação & Idempotência ativa</div>
                </div>

                <div className="cc-kpi-card">
                  <div className="cc-kpi-header">
                    <span className="cc-kpi-title">GATEWAY {gatewaySettings.activeGateway.toUpperCase()}</span>
                    <CheckCircle size={16} style={{ color: '#10b981' }} />
                  </div>
                  <div style={{ fontSize: '13px', color: '#10b981', fontWeight: 700 }}>PIX LIVE & WEBHOOK</div>
                  <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>
                    {gatewaySettings.activeGateway === 'avenpay'
                      ? 'https://miraclebrasil.com/api/webhooks/avenpay'
                      : (gatewaySettings.activeGateway === 'hypercash'
                          ? 'https://miraclebrasil.com/api/webhooks/hypercash'
                          : (gatewaySettings.activeGateway === 'meritus'
                              ? 'https://miraclebrasil.com/api/webhooks/meritus'
                              : 'https://miraclebrasil.com/api/webhooks/venopay'))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB: ORQUESTRADOR DE GATEWAYS DE PAGAMENTO PIX
              ========================================================= */}
          {activeTab === 'gateways' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* Top Banner / Feedback */}
              {gatewayFeedback && (
                <div
                  style={{
                    padding: '14px 20px',
                    borderRadius: '8px',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '13px',
                    background: gatewayFeedback.success ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    color: gatewayFeedback.success ? '#10b981' : '#ef4444',
                    border: `1px solid ${gatewayFeedback.success ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                  }}
                >
                  {gatewayFeedback.success ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                  <span>{gatewayFeedback.message}</span>
                </div>
              )}

              {/* Main Orchestrator Card */}
              <div className="cc-card">
                <div className="cc-card-header" style={{ justifyContent: 'space-between' }}>
                  <div className="cc-card-title">
                    <Sliders size={18} style={{ color: '#10b981' }} />
                    <span>Orquestrador de Gateway Pix & Checkout Transparente</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>GATEWAY ATIVO:</span>
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 800,
                        letterSpacing: '0.05em',
                        background: gatewaySettings.activeGateway === 'avenpay' ? 'rgba(132, 204, 22, 0.2)' : (gatewaySettings.activeGateway === 'hypercash' ? 'rgba(16, 185, 129, 0.2)' : (gatewaySettings.activeGateway === 'meritus' ? 'rgba(1, 123, 252, 0.2)' : 'rgba(249, 115, 22, 0.2)')),
                        color: gatewaySettings.activeGateway === 'avenpay' ? '#84cc16' : (gatewaySettings.activeGateway === 'hypercash' ? '#10b981' : (gatewaySettings.activeGateway === 'meritus' ? '#017BFC' : '#f97316')),
                        border: `1px solid ${gatewaySettings.activeGateway === 'avenpay' ? 'rgba(132, 204, 22, 0.4)' : (gatewaySettings.activeGateway === 'hypercash' ? 'rgba(16, 185, 129, 0.4)' : (gatewaySettings.activeGateway === 'meritus' ? 'rgba(1, 123, 252, 0.4)' : 'rgba(249, 115, 22, 0.4)'))}`
                      }}
                    >
                      💚 GATEWAY ATIVO: {gatewaySettings.activeGateway.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div style={{ padding: '24px' }}>
                  <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 24px 0', lineHeight: 1.5 }}>
                    Configure os provedores de pagamento Pix do checkout da Miracle. A <strong style={{ color: '#84cc16' }}>AvenPay</strong> está definida como o gateway <strong style={{ color: '#84cc16' }}>principal</strong> ativo, com a <strong style={{ color: '#f97316' }}>VenoPay</strong>, <strong style={{ color: '#10b981' }}>HyperCash</strong> e <strong style={{ color: '#017BFC' }}>Meritus Hub</strong> disponíveis para alternância imediata e contingência. Clique no card desejado para alternar o gateway ativo e clique em salvar.
                  </p>

                  <form onSubmit={handleSaveGatewaySettings}>
                    {/* Gateway Selection Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px', marginBottom: '24px' }}>

                      {/* Card 0: AvenPay (Principal) */}
                      <div
                        onClick={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'avenpay' }))}
                        style={{
                          border: `2px solid ${gatewaySettings.activeGateway === 'avenpay' ? '#84cc16' : 'rgba(255, 255, 255, 0.08)'}`,
                          background: gatewaySettings.activeGateway === 'avenpay' ? 'rgba(132, 204, 22, 0.05)' : 'rgba(15, 23, 42, 0.4)',
                          borderRadius: '10px',
                          padding: '20px',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          position: 'relative'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input
                              type="radio"
                              name="activeGateway"
                              checked={gatewaySettings.activeGateway === 'avenpay'}
                              onChange={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'avenpay' }))}
                              style={{ accentColor: '#84cc16', cursor: 'pointer', width: '18px', height: '18px' }}
                            />
                            <span style={{ fontSize: '20px' }}>⚡</span>
                            <span style={{ color: '#fff', fontWeight: 700, fontSize: '16px', letterSpacing: '-0.01em' }}>AvenPay</span>
                          </div>
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: gatewaySettings.activeGateway === 'avenpay' ? 'rgba(132, 204, 22, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                            color: gatewaySettings.activeGateway === 'avenpay' ? '#84cc16' : '#94a3b8',
                            fontWeight: 700
                          }}>
                            {gatewaySettings.activeGateway === 'avenpay' ? 'ATIVO (PRINCIPAL)' : 'CLIQUE P/ ATIVAR'}
                          </span>
                        </div>

                        <p style={{ fontSize: '12px', color: '#94a3b8', margin: '0 0 16px 0', lineHeight: 1.4 }}>
                          Gateway principal via API v1 AvenPayments com geração instantânea de PIX e confirmação automática via webhook.
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} onClick={e => e.stopPropagation()}>
                          <div className="cc-input-group">
                            <label className="cc-input-label">CHAVE DE API (sk_... Bearer)</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.avenpay?.apiKey || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                avenpay: { ...prev.avenpay, apiKey: e.target.value }
                              }))}
                              placeholder="sk_..."
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          <div className="cc-input-group">
                            <label className="cc-input-label">TOKENIZAÇÃO (Checkout Key)</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.avenpay?.tokenizationKey || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                avenpay: { ...prev.avenpay, tokenizationKey: e.target.value }
                              }))}
                              placeholder="Tokenização"
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          <div className="cc-input-group">
                            <label className="cc-input-label">WEBHOOK SECRET (Assinatura X-Signature)</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.avenpay?.webhookSecret || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                avenpay: { ...prev.avenpay, webhookSecret: e.target.value }
                              }))}
                              placeholder="Chave secreta do webhook"
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          {/* Webhook Box */}
                          <div style={{ background: 'rgba(0, 0, 0, 0.3)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                              <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 700 }}>URL DO WEBHOOK AVENPAY:</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText('https://miraclebrasil.com/api/webhooks/avenpay');
                                  setCopiedGatewayWebhook('avenpay');
                                  setTimeout(() => setCopiedGatewayWebhook(null), 2500);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: copiedGatewayWebhook === 'avenpay' ? '#10b981' : '#84cc16',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: 0
                                }}
                              >
                                {copiedGatewayWebhook === 'avenpay' ? <CheckCheck size={13} /> : <Copy size={13} />}
                                {copiedGatewayWebhook === 'avenpay' ? 'Copiado!' : 'Copiar'}
                              </button>
                            </div>
                            <code style={{ fontSize: '11px', color: '#cbd5e1', wordBreak: 'break-all', fontFamily: 'JetBrains Mono, monospace' }}>
                              https://miraclebrasil.com/api/webhooks/avenpay
                            </code>
                          </div>
                        </div>
                      </div>

                      {/* Card 1: HyperCash */}
                      <div
                        onClick={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'hypercash' }))}
                        style={{
                          border: `2px solid ${gatewaySettings.activeGateway === 'hypercash' ? '#10b981' : 'rgba(255, 255, 255, 0.08)'}`,
                          background: gatewaySettings.activeGateway === 'hypercash' ? 'rgba(16, 185, 129, 0.05)' : 'rgba(15, 23, 42, 0.4)',
                          borderRadius: '10px',
                          padding: '20px',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          position: 'relative'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input
                              type="radio"
                              name="activeGateway"
                              checked={gatewaySettings.activeGateway === 'hypercash'}
                              onChange={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'hypercash' }))}
                              style={{ accentColor: '#10b981', cursor: 'pointer', width: '18px', height: '18px' }}
                            />
                            <span style={{ fontSize: '20px' }}>💚</span>
                            <span style={{ color: '#fff', fontWeight: 700, fontSize: '16px', letterSpacing: '-0.01em' }}>HyperCash</span>
                          </div>
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: gatewaySettings.activeGateway === 'hypercash' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                            color: gatewaySettings.activeGateway === 'hypercash' ? '#10b981' : '#94a3b8',
                            fontWeight: 700
                          }}>
                            {gatewaySettings.activeGateway === 'hypercash' ? 'ATIVO (PRINCIPAL)' : 'CLIQUE P/ ATIVAR'}
                          </span>
                        </div>

                        <p style={{ fontSize: '12px', color: '#94a3b8', margin: '0 0 16px 0', lineHeight: 1.4 }}>
                          Gateway principal HyperCash com liquidação instantânea via Pix, alta taxa de aprovação e conciliação em tempo real.
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} onClick={e => e.stopPropagation()}>
                          <div className="cc-input-group">
                            <label className="cc-input-label">SECRET KEY</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.hypercash?.secretKey || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                hypercash: { ...prev.hypercash, secretKey: e.target.value }
                              }))}
                              placeholder="sk_..."
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          <div className="cc-input-group">
                            <label className="cc-input-label">PUBLIC KEY</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.hypercash?.publicKey || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                hypercash: { ...prev.hypercash, publicKey: e.target.value }
                              }))}
                              placeholder="pk_..."
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          {/* Webhook Box */}
                          <div style={{ background: 'rgba(0, 0, 0, 0.3)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                              <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 700 }}>URL DO WEBHOOK HYPERCASH:</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText('https://miraclebrasil.com/api/webhooks/hypercash');
                                  setCopiedGatewayWebhook('hypercash');
                                  setTimeout(() => setCopiedGatewayWebhook(null), 2500);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: copiedGatewayWebhook === 'hypercash' ? '#10b981' : '#10b981',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: 0
                                }}
                              >
                                {copiedGatewayWebhook === 'hypercash' ? <CheckCheck size={13} /> : <Copy size={13} />}
                                {copiedGatewayWebhook === 'hypercash' ? 'Copiado!' : 'Copiar'}
                              </button>
                            </div>
                            <code style={{ fontSize: '11px', color: '#cbd5e1', wordBreak: 'break-all', fontFamily: 'JetBrains Mono, monospace' }}>
                              https://miraclebrasil.com/api/webhooks/hypercash
                            </code>
                          </div>
                        </div>
                      </div>

                      {/* Card 2: Meritus Hub (Secundário) */}
                      <div
                        onClick={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'meritus' }))}
                        style={{
                          border: `2px solid ${gatewaySettings.activeGateway === 'meritus' ? '#017BFC' : 'rgba(255, 255, 255, 0.08)'}`,
                          background: gatewaySettings.activeGateway === 'meritus' ? 'rgba(1, 123, 252, 0.05)' : 'rgba(15, 23, 42, 0.4)',
                          borderRadius: '10px',
                          padding: '20px',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          position: 'relative'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input
                              type="radio"
                              name="activeGateway"
                              checked={gatewaySettings.activeGateway === 'meritus'}
                              onChange={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'meritus' }))}
                              style={{ accentColor: '#017BFC', cursor: 'pointer', width: '18px', height: '18px' }}
                            />
                            <span style={{ fontSize: '20px' }}>⚡</span>
                            <span style={{ color: '#fff', fontWeight: 700, fontSize: '16px', letterSpacing: '-0.01em' }}>Meritus Hub</span>
                          </div>
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: gatewaySettings.activeGateway === 'meritus' ? 'rgba(1, 123, 252, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                            color: gatewaySettings.activeGateway === 'meritus' ? '#017BFC' : '#94a3b8',
                            fontWeight: 700
                          }}>
                            {gatewaySettings.activeGateway === 'meritus' ? 'ATIVO' : 'CLIQUE P/ ATIVAR'}
                          </span>
                        </div>

                        <p style={{ fontSize: '12px', color: '#94a3b8', margin: '0 0 16px 0', lineHeight: 1.4 }}>
                          Gateway secundário Meritus Hub com geração instantânea de PIX dinâmico, QR Code com imagem Base64 e conciliação em tempo real.
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} onClick={e => e.stopPropagation()}>
                          <div className="cc-input-group">
                            <label className="cc-input-label">CHAVE SECRETA DE API (Secret Key Bearer)</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.meritus?.apiKey || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                meritus: { ...prev.meritus, apiKey: e.target.value }
                              }))}
                              placeholder="sk_live_..."
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          {/* Webhook Box */}
                          <div style={{ background: 'rgba(0, 0, 0, 0.3)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                              <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 700 }}>URL DO WEBHOOK MERITUS:</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText('https://miraclebrasil.com/api/webhooks/meritus');
                                  setCopiedGatewayWebhook('meritus');
                                  setTimeout(() => setCopiedGatewayWebhook(null), 2500);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: copiedGatewayWebhook === 'meritus' ? '#10b981' : '#017BFC',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: 0
                                }}
                              >
                                {copiedGatewayWebhook === 'meritus' ? <CheckCheck size={13} /> : <Copy size={13} />}
                                {copiedGatewayWebhook === 'meritus' ? 'Copiado!' : 'Copiar'}
                              </button>
                            </div>
                            <code style={{ fontSize: '11px', color: '#cbd5e1', wordBreak: 'break-all', fontFamily: 'JetBrains Mono, monospace' }}>
                              https://miraclebrasil.com/api/webhooks/meritus
                            </code>
                          </div>
                        </div>
                      </div>

                      {/* Card 2: VenoPay (Secundário / Backup) */}
                      <div
                        onClick={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'venopay' }))}
                        style={{
                          border: `2px solid ${gatewaySettings.activeGateway === 'venopay' ? '#f97316' : 'rgba(255, 255, 255, 0.08)'}`,
                          background: gatewaySettings.activeGateway === 'venopay' ? 'rgba(249, 115, 22, 0.05)' : 'rgba(15, 23, 42, 0.4)',
                          borderRadius: '10px',
                          padding: '20px',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          position: 'relative'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input
                              type="radio"
                              name="activeGateway"
                              checked={gatewaySettings.activeGateway === 'venopay'}
                              onChange={() => setGatewaySettings(prev => ({ ...prev, activeGateway: 'venopay' }))}
                              style={{ accentColor: '#f97316', cursor: 'pointer', width: '18px', height: '18px' }}
                            />
                            <span style={{ fontSize: '20px' }}>🔥</span>
                            <span style={{ color: '#fff', fontWeight: 700, fontSize: '16px', letterSpacing: '-0.01em' }}>VenoPay</span>
                          </div>
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: gatewaySettings.activeGateway === 'venopay' ? 'rgba(249, 115, 22, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                            color: gatewaySettings.activeGateway === 'venopay' ? '#f97316' : '#94a3b8',
                            fontWeight: 700
                          }}>
                            {gatewaySettings.activeGateway === 'venopay' ? 'ATIVO' : 'BACKUP / CONTINGÊNCIA'}
                          </span>
                        </div>

                        <p style={{ fontSize: '12px', color: '#94a3b8', margin: '0 0 16px 0', lineHeight: 1.4 }}>
                          Gateway secundário com liquidação PIX direta, confirmação instantânea via webhook e fallback automático caso necessário.
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} onClick={e => e.stopPropagation()}>
                          <div className="cc-input-group">
                            <label className="cc-input-label">TOKEN DE ACESSO (API Key Bearer)</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.venopay?.apiKey || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                venopay: { ...prev.venopay, apiKey: e.target.value }
                              }))}
                              placeholder="veno_live_..."
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          <div className="cc-input-group">
                            <label className="cc-input-label">ID DA CONTA (Account UUID)</label>
                            <input
                              type="text"
                              className="cc-input-field"
                              value={gatewaySettings.venopay?.accountId || ''}
                              onChange={(e) => setGatewaySettings(prev => ({
                                ...prev,
                                venopay: { ...prev.venopay, accountId: e.target.value }
                              }))}
                              placeholder="019fe90c-..."
                              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
                            />
                          </div>

                          {/* Webhook Box */}
                          <div style={{ background: 'rgba(0, 0, 0, 0.3)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                              <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 700 }}>URL DO WEBHOOK VENOPAY:</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText('https://miraclebrasil.com/api/webhooks/venopay');
                                  setCopiedGatewayWebhook('venopay');
                                  setTimeout(() => setCopiedGatewayWebhook(null), 2500);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: copiedGatewayWebhook === 'venopay' ? '#10b981' : '#f97316',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: 0
                                }}
                              >
                                {copiedGatewayWebhook === 'venopay' ? <CheckCheck size={13} /> : <Copy size={13} />}
                                {copiedGatewayWebhook === 'venopay' ? 'Copiado!' : 'Copiar'}
                              </button>
                            </div>
                            <code style={{ fontSize: '11px', color: '#cbd5e1', wordBreak: 'break-all', fontFamily: 'JetBrains Mono, monospace' }}>
                              https://miraclebrasil.com/api/webhooks/venopay
                            </code>
                          </div>
                        </div>
                      </div>

                    </div>

                    {/* Save & Test Buttons */}
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                      <button
                        type="submit"
                        className="cc-btn-primary"
                        disabled={isSavingGateway}
                        style={{ minWidth: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                      >
                        <CheckCircle size={16} />
                        {isSavingGateway ? 'SALVANDO ALTERAÇÕES...' : 'SALVAR CONFIGURAÇÕES'}
                      </button>

                      <button
                        type="button"
                        onClick={handleTestPixGeneration}
                        disabled={testPixLoading}
                        style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          border: '1px solid rgba(56, 189, 248, 0.4)',
                          color: '#38bdf8',
                          borderRadius: '6px',
                          padding: '10px 20px',
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: testPixLoading ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          transition: 'all 0.2s'
                        }}
                      >
                        <Zap size={16} />
                        {testPixLoading ? 'GERANDO PIX TESTE...' : 'TESTAR GERAÇÃO DE PIX AGORA'}
                      </button>
                    </div>
                  </form>

                  {/* Test Pix Result Display */}
                  {testPixResult && (
                    <div
                      style={{
                        marginTop: '24px',
                        padding: '20px',
                        borderRadius: '8px',
                        background: testPixResult.success ? 'rgba(16, 185, 129, 0.06)' : 'rgba(239, 68, 68, 0.06)',
                        border: `1px solid ${testPixResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {testPixResult.success ? (
                            <CheckCircle size={18} style={{ color: '#10b981' }} />
                          ) : (
                            <AlertCircle size={18} style={{ color: '#ef4444' }} />
                          )}
                          <span style={{ fontWeight: 700, fontSize: '14px', color: testPixResult.success ? '#10b981' : '#ef4444' }}>
                            {testPixResult.success ? 'PIX DE TESTE GERADO COM SUCESSO!' : 'ERRO AO GERAR PIX DE TESTE'}
                          </span>
                        </div>
                        {testPixResult.gateway && (
                          <span style={{ fontSize: '11px', fontFamily: 'JetBrains Mono, monospace', padding: '2px 8px', borderRadius: '4px', background: 'rgba(255, 255, 255, 0.08)', color: '#94a3b8' }}>
                            GATEWAY: {testPixResult.gateway.toUpperCase()} {testPixResult.fallback ? '(FALLBACK ATIVADO)' : ''}
                          </span>
                        )}
                      </div>

                      {testPixResult.success ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
                          {testPixResult.qrCode && (
                            <div style={{ textAlign: 'center', background: '#fff', padding: '12px', borderRadius: '8px', maxWidth: '180px' }}>
                              <img
                                src={testPixResult.qrCode.startsWith('data:image') ? testPixResult.qrCode : `data:image/png;base64,${testPixResult.qrCode}`}
                                alt="QR Code Pix"
                                style={{ width: '100%', height: 'auto', display: 'block' }}
                              />
                              <span style={{ fontSize: '10px', color: '#333', fontWeight: 600 }}>Escaneie para pagar</span>
                            </div>
                          )}

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                            <div>
                              <span style={{ fontSize: '11px', color: '#64748b' }}>TRANSACTION ID:</span>
                              <div style={{ fontSize: '12px', fontFamily: 'JetBrains Mono, monospace', color: '#fff' }}>
                                {testPixResult.transactionId || 'N/A'}
                              </div>
                            </div>

                            {testPixResult.copyPaste && (
                              <div>
                                <span style={{ fontSize: '11px', color: '#64748b' }}>CÓDIGO PIX COPIA E COLA:</span>
                                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                                  <input
                                    readOnly
                                    value={testPixResult.copyPaste}
                                    style={{
                                      flex: 1,
                                      background: 'rgba(0,0,0,0.4)',
                                      border: '1px solid rgba(255,255,255,0.1)',
                                      borderRadius: '4px',
                                      padding: '6px 10px',
                                      fontSize: '11px',
                                      color: '#cbd5e1',
                                      fontFamily: 'JetBrains Mono, monospace'
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(testPixResult.copyPaste);
                                      alert('Código Pix Copiado com sucesso!');
                                    }}
                                    style={{
                                      background: 'rgba(16, 185, 129, 0.2)',
                                      border: '1px solid rgba(16, 185, 129, 0.4)',
                                      color: '#10b981',
                                      borderRadius: '4px',
                                      padding: '6px 12px',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Copiar
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px', color: '#fca5a5', fontFamily: 'JetBrains Mono, monospace' }}>
                          {testPixResult.error || JSON.stringify(testPixResult)}
                        </div>
                      )}
                    </div>
                  )}

                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB: DASHBOARD DE TAXAS, IMPOSTOS E CUSTOS DE PRODUTO
              ========================================================= */}
          {activeTab === 'taxes' && (
            <TaxDashboardView orders={orders} onSettingsChange={setTaxesSettings} />
          )}
        </main>
      </div>

      {/* -------------------------------------------------------------
          DRAWER: TIMELINE DO VISITANTE
          ------------------------------------------------------------- */}
      {selectedVisitorSessionId && (
        <div className="cc-drawer-overlay" onClick={() => setSelectedVisitorSessionId(null)}>
          <div className="cc-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="cc-drawer-header">
              <div>
                <span style={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#38bdf8' }}>SESSÃO DE VISITANTE</span>
                <h3 style={{ margin: '4px 0 0 0', fontSize: '18px', color: '#fff' }}>
                  {selectedVisitorData?.visitorCode || selectedVisitorSessionId}
                </h3>
              </div>
              <button
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setSelectedVisitorSessionId(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="cc-drawer-body">
              {/* Visitor Summary Box */}
              <div style={{ background: 'rgba(15, 23, 42, 0.8)', padding: '16px', borderRadius: '10px', border: '1px solid rgba(139,92,246,0.2)', marginBottom: '20px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '12px' }}>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '10px' }}>ENTRADA:</span>
                    <div style={{ color: '#fff', fontFamily: 'JetBrains Mono' }}>
                      {selectedVisitorData?.startedAt ? new Date(selectedVisitorData.startedAt).toLocaleTimeString('pt-BR') : '-'}
                    </div>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '10px' }}>DISPOSITIVO:</span>
                    <div style={{ color: '#fff' }}>{selectedVisitorData?.deviceInfo?.os} • {selectedVisitorData?.deviceInfo?.device}</div>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '10px' }}>ORIGEM:</span>
                    <div style={{ color: '#ec4899', fontWeight: 700 }}>{selectedVisitorData?.utmParams?.utm_source || 'Direto'}</div>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '10px' }}>CLIENTE:</span>
                    <div style={{ color: selectedVisitorData?.customerData?.name ? '#10b981' : '#94a3b8' }}>
                      {selectedVisitorData?.customerData?.name || 'Não identificado'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Step-by-Step Action Timeline */}
              <h4 style={{ fontSize: '13px', color: '#fff', fontFamily: 'JetBrains Mono', margin: '0 0 12px 0' }}>
                TIMELINE DE AÇÕES DA SESSÃO:
              </h4>

              <div className="cc-timeline">
                {selectedVisitorTimeline.map((step, idx) => (
                  <div key={idx} className="cc-timeline-item active">
                    <div className="cc-timeline-dot" />
                    <div style={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#64748b' }}>
                      {new Date(step.timestamp).toLocaleTimeString('pt-BR')}
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', margin: '2px 0' }}>
                      {step.eventType.toUpperCase().replace(/_/g, ' ')}
                    </div>
                    <div style={{ fontSize: '11px', color: '#ec4899', fontFamily: 'JetBrains Mono' }}>
                      {step.path}
                    </div>
                  </div>
                ))}
                {selectedVisitorTimeline.length === 0 && (
                  <div style={{ color: '#64748b', fontSize: '12px' }}>Nenhum evento registrado nesta sessão.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------
          MODAL: DETALHES DO PEDIDO
          ------------------------------------------------------------- */}
      {selectedOrder && (
        <div className="cc-drawer-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="cc-drawer" style={{ width: '560px' }} onClick={(e) => e.stopPropagation()}>
            <div className="cc-drawer-header">
              <div>
                <span style={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#38bdf8' }}>DETALHES DO PEDIDO</span>
                <h3 style={{ margin: '4px 0 0 0', fontSize: '18px', color: '#fff' }}>
                  {selectedOrder.trackingReference || selectedOrder.id}
                </h3>
              </div>
              <button
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setSelectedOrder(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="cc-drawer-body">
              {/* Status Header */}
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '8px',
                  marginBottom: '12px',
                  background: selectedOrder.status === 'paid' ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)',
                  color: selectedOrder.status === 'paid' ? '#10b981' : '#f59e0b',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontFamily: 'JetBrains Mono',
                  fontWeight: 700
                }}
              >
                <span>STATUS: {selectedOrder.status === 'paid' ? 'PAGO (CONFIRMADO)' : 'AGUARDANDO PIX'}</span>
                <span>R$ {Number(selectedOrder.amount).toFixed(2)}</span>
              </div>

              {/* Comprovante de Pagamento Anexado */}
              {selectedOrder.receipt && (
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    marginBottom: '16px',
                    background: 'rgba(236,72,153,0.1)',
                    border: '1px solid rgba(236,72,153,0.3)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Receipt size={16} color="#ec4899" />
                      <strong style={{ fontSize: '13px', color: '#fff' }}>Comprovante Pix Anexado</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewReceiptModal({
                          url: selectedOrder.receipt!.url,
                          title: `Comprovante - ${selectedOrder.customer?.name || 'Cliente'} (${selectedOrder.id})`,
                          isPdf: selectedOrder.receipt?.fileType?.includes('pdf') || selectedOrder.receipt?.fileName?.endsWith('.pdf'),
                          orderId: selectedOrder.id,
                          amount: selectedOrder.amount,
                          customerName: selectedOrder.customer?.name,
                          isPaid: selectedOrder.status === 'paid'
                        });
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '4px',
                        backgroundColor: '#ec4899',
                        border: 'none',
                        color: '#fff',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Eye size={12} /> Ver Ampliado
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    {selectedOrder.receipt.fileType?.includes('pdf') ? (
                      <div style={{ width: '40px', height: '40px', borderRadius: '4px', backgroundColor: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FileText size={20} color="#ef4444" />
                      </div>
                    ) : (
                      <img
                        src={selectedOrder.receipt.url}
                        alt="Comprovante"
                        style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.1)' }}
                      />
                    )}
                    <div style={{ fontSize: '11px', color: '#cbd5e1' }}>
                      <div style={{ fontWeight: 600 }}>{selectedOrder.receipt.fileName || 'comprovante.png'}</div>
                      <div style={{ color: '#64748b' }}>
                        Enviado em: {selectedOrder.receipt.uploadedAt ? new Date(selectedOrder.receipt.uploadedAt).toLocaleString('pt-BR') : 'N/A'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PIX Copy Status Card */}
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  background: selectedOrder.pixCopied ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.1)',
                  border: selectedOrder.pixCopied ? '1px solid rgba(16,185,129,0.35)' : '1px solid rgba(239,68,68,0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: 'JetBrains Mono'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {selectedOrder.pixCopied ? <Check size={16} color="#10b981" /> : <Clock size={16} color="#ef4444" />}
                  <span style={{ fontSize: '12px', fontWeight: 700, color: selectedOrder.pixCopied ? '#10b981' : '#ef4444' }}>
                    {selectedOrder.pixCopied ? 'CÓDIGO PIX COPIADO PELO LEAD' : 'CHAVE PIX AINDA NÃO COPIADA'}
                  </span>
                </div>
                {selectedOrder.pixCopiedAt && (
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                    {new Date(selectedOrder.pixCopiedAt).toLocaleString('pt-BR')}
                  </span>
                )}
              </div>

              {/* Customer & Address */}
              <div style={{ background: 'rgba(15,23,42,0.8)', padding: '16px', borderRadius: '10px', border: '1px solid rgba(139,92,246,0.2)', marginBottom: '16px' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#ec4899', fontFamily: 'JetBrains Mono' }}>DADOS DO COMPRADOR</h4>
                <div style={{ fontSize: '13px', color: '#fff', fontWeight: 600 }}>{selectedOrder.customer?.name}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>CPF: {selectedOrder.customer?.cpf}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>E-mail: {selectedOrder.customer?.email}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>Tel: {selectedOrder.customer?.phone}</div>
              </div>

              {/* Shipping Address */}
              {selectedOrder.shipping?.street && (
                <div style={{ background: 'rgba(15,23,42,0.8)', padding: '16px', borderRadius: '10px', border: '1px solid rgba(139,92,246,0.2)', marginBottom: '16px' }}>
                  <h4 style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#38bdf8', fontFamily: 'JetBrains Mono' }}>ENDEREÇO DE ENTREGA</h4>
                  <div style={{ fontSize: '13px', color: '#fff' }}>
                    {selectedOrder.shipping.street}, {selectedOrder.shipping.number}
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                    {selectedOrder.shipping.neighborhood} - {selectedOrder.shipping.city}/{selectedOrder.shipping.state}
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8' }}>CEP: {selectedOrder.shipping.zipCode}</div>
                </div>
              )}

              {/* Items */}
              <div style={{ background: 'rgba(15,23,42,0.8)', padding: '16px', borderRadius: '10px', border: '1px solid rgba(139,92,246,0.2)', marginBottom: '16px' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#8b5cf6', fontFamily: 'JetBrains Mono' }}>PRODUTOS</h4>
                {selectedOrder.items?.map((item, idx) => {
                  let displayTitle = item.title;
                  if (!displayTitle || displayTitle.toLowerCase().includes('pré-moldado') || displayTitle.toLowerCase().includes('pre-moldado') || displayTitle === 'Body Modelador Feminino') {
                    const prodInfo = getOrderProductInfo(selectedOrder);
                    displayTitle = prodInfo.name;
                  }
                  const itemSize = item.size || (item as any).selectedSize;
                  const itemColor = item.color || (item as any).selectedColor;
                  return (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <div style={{ color: '#fff', fontWeight: 600 }}>{displayTitle}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                          Qtd: {item.quantity}
                          {itemSize ? ` | Tam: ${itemSize}` : ''}
                          {itemColor ? ` | Cor: ${itemColor}` : ''}
                        </div>
                      </div>
                      <div style={{ color: '#fff', fontWeight: 700 }}>
                        R$ {((item.unitPrice ? item.unitPrice / 100 : selectedOrder.amount) * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Logistic & Tracking Management */}
              <div style={{ background: 'rgba(15,23,42,0.95)', padding: '16px', borderRadius: '10px', border: '1px solid rgba(6,182,212,0.3)', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: '12px', color: '#38bdf8', fontFamily: 'JetBrains Mono', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Truck size={14} /> GESTÃO DE RASTREAMENTO & LOGÍSTICA
                  </h4>
                  <span style={{ fontSize: '10px', fontFamily: 'JetBrains Mono', color: '#94a3b8' }}>
                    {selectedOrder.elapsedHours ? `(${selectedOrder.elapsedHours}h decorridas)` : ''}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                  <div>
                    <label style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '4px', fontFamily: 'JetBrains Mono' }}>
                      CÓDIGO DE RASTREIO:
                    </label>
                    <input
                      type="text"
                      className="cc-input-field"
                      style={{ width: '100%', padding: '8px 10px', fontSize: '12px', fontFamily: 'JetBrains Mono', color: '#38bdf8', fontWeight: 700 }}
                      value={editTrackingCode}
                      onChange={(e) => setEditTrackingCode(e.target.value.toUpperCase())}
                      placeholder="Ex: MB-8F3K92 ou Correios"
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '4px', fontFamily: 'JetBrains Mono' }}>
                      STATUS LOGÍSTICO:
                    </label>
                    <select
                      className="cc-input-field"
                      style={{ width: '100%', padding: '8px 10px', fontSize: '12px', cursor: 'pointer' }}
                      value={editLogisticStatus}
                      onChange={(e) => setEditLogisticStatus(e.target.value)}
                    >
                      <option value="">Automático (+24h = Transporte)</option>
                      <option value="preparing">Forçar: Em Separação</option>
                      <option value="in_transit">Forçar: Em Transporte (Trânsito)</option>
                      <option value="delivered">Forçar: Entregue</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="cc-btn-primary"
                    style={{ width: 'auto', padding: '8px 14px', fontSize: '12px', background: '#0284c7' }}
                    onClick={() => handleSaveTracking(selectedOrder.id)}
                    disabled={isUpdatingTracking}
                  >
                    {isUpdatingTracking ? 'Salvando...' : 'Salvar Rastreio'}
                  </button>

                  <a
                    href={`/rastreio?codigo=${encodeURIComponent(selectedOrder.trackingReference || selectedOrder.id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="cc-nav-item"
                    style={{ width: 'auto', padding: '8px 12px', fontSize: '12px', color: '#38bdf8', background: 'rgba(56,189,248,0.1)', textDecoration: 'none', border: '1px solid rgba(56,189,248,0.3)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <ExternalLink size={13} />
                    Ver Página de Rastreio
                  </a>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  className="cc-btn-primary"
                  style={{ background: '#22c55e', flex: 1, padding: '12px', fontSize: '13px' }}
                  onClick={() => handleSendTrackingWhatsApp(selectedOrder)}
                >
                  <Truck size={15} />
                  Enviar Rastreio no WhatsApp
                </button>

                <button
                  className="cc-btn-primary"
                  style={{ background: '#0284c7', flex: 1, padding: '12px', fontSize: '13px' }}
                  onClick={() => handleOpenWhatsApp(selectedOrder)}
                >
                  <MessageCircle size={15} />
                  Falar no WhatsApp
                </button>

                {selectedOrder.status !== 'paid' && (
                  <button
                    className="cc-btn-primary"
                    style={{ background: '#10b981', flex: 1, padding: '12px', fontSize: '13px' }}
                    onClick={() => handleApproveOrder(selectedOrder.id)}
                  >
                    <CheckCircle size={15} />
                    Aprovar Pedido
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* -------------------------------------------------------------
          MODAL: DETALHES DO CARTÃO RECUSADO
          ------------------------------------------------------------- */}
      {selectedDeclinedCard && (
        <div className="cc-drawer-overlay" onClick={() => setSelectedDeclinedCard(null)}>
          <div className="cc-drawer" style={{ width: '540px' }} onClick={(e) => e.stopPropagation()}>
            <div className="cc-drawer-header">
              <div>
                <span style={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#ef4444' }}>TENTATIVA DE CARTÃO NEGADA</span>
                <h3 style={{ margin: '4px 0 0 0', fontSize: '18px', color: '#fff' }}>
                  {selectedDeclinedCard.id}
                </h3>
              </div>
              <button
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setSelectedDeclinedCard(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="cc-drawer-body">
              {/* Status Header */}
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: '10px',
                  marginBottom: '20px',
                  background: 'rgba(239,68,68,0.15)',
                  border: '1px solid rgba(239,68,68,0.35)',
                  color: '#ef4444',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontFamily: 'JetBrains Mono',
                  fontWeight: 700
                }}
              >
                <span>MOTIVO: RECUSA BANCÁRIA</span>
                <span style={{ color: '#fff' }}>R$ {Number(selectedDeclinedCard.amount).toFixed(2)}</span>
              </div>

              {/* Customer Details */}
              <div style={{ background: 'rgba(15,23,42,0.85)', padding: '18px', borderRadius: '12px', border: '1px solid rgba(139,92,246,0.25)', marginBottom: '16px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#ec4899', fontFamily: 'JetBrains Mono' }}>DADOS DO COMPRADOR</h4>
                <div style={{ fontSize: '14px', color: '#fff', fontWeight: 700 }}>{selectedDeclinedCard.customer?.name}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>CPF: {selectedDeclinedCard.customer?.cpf}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>E-mail: {selectedDeclinedCard.customer?.email}</div>
                <div style={{ fontSize: '12px', color: '#38bdf8', fontFamily: 'JetBrains Mono' }}>WhatsApp: {selectedDeclinedCard.customer?.phone}</div>
              </div>

              {/* Card Info */}
              <div style={{ background: 'rgba(15,23,42,0.85)', padding: '18px', borderRadius: '12px', border: '1px solid rgba(139,92,246,0.25)', marginBottom: '16px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#38bdf8', fontFamily: 'JetBrains Mono' }}>DADOS DA TENTATIVA</h4>
                <div style={{ fontSize: '13px', color: '#fff' }}>
                  Bandeira: {selectedDeclinedCard.cardBrand || 'Cartão'} {selectedDeclinedCard.cardLast4 ? `(Final ${selectedDeclinedCard.cardLast4})` : ''}
                </div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                  Parcelas solicitadas: {selectedDeclinedCard.installments || 1}x
                </div>
                <div style={{ fontSize: '12px', color: '#f59e0b', marginTop: '4px' }}>
                  Status: Transação não autorizada pela operadora do cartão
                </div>
                {selectedDeclinedCard.binInfo && (
                  <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 800, fontFamily: 'JetBrains Mono' }}>
                      BIN {selectedDeclinedCard.binInfo.bin} · {selectedDeclinedCard.binInfo.countryFlag} {selectedDeclinedCard.binInfo.countryName}
                    </div>
                    <div style={{ fontSize: '13px', color: '#fff', fontWeight: 700, marginTop: '2px' }}>
                      🏦 {selectedDeclinedCard.binInfo.issuer}
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {isCardDebit(selectedDeclinedCard) ? (
                        <span style={{
                          background: 'rgba(245, 158, 11, 0.2)',
                          color: '#fbbf24',
                          border: '1px solid rgba(245, 158, 11, 0.4)',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontWeight: 700,
                          fontSize: '11px'
                        }}>
                          ⚡ DÉBITO
                        </span>
                      ) : (
                        <span style={{
                          background: 'rgba(56, 189, 248, 0.15)',
                          color: '#38bdf8',
                          border: '1px solid rgba(56, 189, 248, 0.35)',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontWeight: 700,
                          fontSize: '11px'
                        }}>
                          💳 CRÉDITO
                        </span>
                      )}
                      <span>{selectedDeclinedCard.binInfo.type} {selectedDeclinedCard.binInfo.category && `· ${selectedDeclinedCard.binInfo.category}`}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Items in Cart */}
              {selectedDeclinedCard.items && selectedDeclinedCard.items.length > 0 && (
                <div style={{ background: 'rgba(15,23,42,0.85)', padding: '18px', borderRadius: '12px', border: '1px solid rgba(139,92,246,0.25)', marginBottom: '24px' }}>
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#8b5cf6', fontFamily: 'JetBrains Mono' }}>PRODUTOS NO CARRINHO</h4>
                  {selectedDeclinedCard.items.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <div style={{ color: '#fff', fontWeight: 600 }}>{item.title}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>Qtd: {item.quantity} {item.size ? `| Tam: ${item.size}` : ''}</div>
                      </div>
                      <div style={{ color: '#fff', fontWeight: 700 }}>
                        R$ {((item.unitPrice ? item.unitPrice / 100 : selectedDeclinedCard.amount) * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Button */}
              <button
                className="cc-btn-primary"
                style={{ background: '#22c55e', width: '100%', padding: '16px', fontSize: '14px' }}
                onClick={() => handleWhatsAppRecovery(selectedDeclinedCard)}
              >
                <MessageCircle size={18} />
                Enviar Script de Recuperação no WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------
          LIGHTBOX MODAL: VISUALIZADOR DE COMPROVANTE
          ------------------------------------------------------------- */}
      {previewReceiptModal && (
        <div
          className="cc-drawer-overlay"
          style={{ zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
          onClick={() => setPreviewReceiptModal(null)}
        >
          <div
            style={{
              width: '90%',
              maxWidth: '850px',
              maxHeight: '92vh',
              backgroundColor: '#0f172a',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.15)',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.8)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px'
              }}
            >
              <div>
                <strong style={{ fontSize: '15px', color: '#fff', display: 'block' }}>
                  {previewReceiptModal.title}
                </strong>
                {previewReceiptModal.amount && (
                  <span style={{ fontSize: '12px', color: '#10b981', fontWeight: 600 }}>
                    Valor do Pedido: R$ {previewReceiptModal.amount.toFixed(2)}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <a
                  href={previewReceiptModal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(56, 189, 248, 0.15)',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    color: '#38bdf8',
                    fontSize: '12px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Download size={14} /> Baixar
                </a>

                {previewReceiptModal.orderId && !previewReceiptModal.isPaid && (
                  <button
                    onClick={async () => {
                      await handleApproveOrder(previewReceiptModal.orderId!);
                      setPreviewReceiptModal((prev) => (prev ? { ...prev, isPaid: true } : null));
                    }}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '6px',
                      backgroundColor: '#10b981',
                      border: 'none',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <CheckCircle size={14} /> Aprovar Pedido Agora
                  </button>
                )}

                <button
                  onClick={() => setPreviewReceiptModal(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: '6px',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div
              style={{
                flex: 1,
                overflow: 'auto',
                padding: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#020617'
              }}
            >
              {previewReceiptModal.isPdf ? (
                <iframe
                  src={previewReceiptModal.url}
                  style={{ width: '100%', height: '70vh', border: 'none', borderRadius: '8px' }}
                  title="PDF Comprovante"
                />
              ) : (
                <img
                  src={previewReceiptModal.url}
                  alt="Comprovante de Pagamento"
                  style={{ maxWidth: '100%', maxHeight: '72vh', objectFit: 'contain', borderRadius: '8px' }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── iOS Safari Add to Home Screen Instructions Modal ──────────── */}
      {showIosInstallModal && (
        <div className="cc-modal-overlay" onClick={() => setShowIosInstallModal(false)}>
          <div className="cc-install-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cc-install-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="cc-brand-symbol" style={{ width: 34, height: 34, fontSize: 16 }}>M</div>
                <div>
                  <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#fff', margin: 0 }}>Instalar no iPhone (iOS)</h3>
                  <p style={{ fontSize: '11px', color: '#38bdf8', fontFamily: 'JetBrains Mono', margin: 0 }}>NAVEGADOR SAFARI</p>
                </div>
              </div>
              <button className="cc-modal-close-btn" onClick={() => setShowIosInstallModal(false)} aria-label="Fechar">
                <X size={18} />
              </button>
            </div>
            <div className="cc-install-modal-body">
              <div className="cc-install-step">
                <span className="cc-step-num">1</span>
                <div>
                  <strong>Abra no Safari</strong>
                  <p>Acesse <code>miraclebrasil.com/admin</code> pelo Safari no seu iPhone.</p>
                </div>
              </div>
              <div className="cc-install-step">
                <span className="cc-step-num">2</span>
                <div>
                  <strong>Toque em Compartilhar</strong>
                  <p>Toque no ícone central inferior do Safari (o quadrado com uma seta apontando para cima <ExternalLink size={13} style={{ display: 'inline' }} />).</p>
                </div>
              </div>
              <div className="cc-install-step">
                <span className="cc-step-num">3</span>
                <div>
                  <strong>Adicionar à Tela de Início</strong>
                  <p>Role as opções para baixo e toque em <strong>"Adicionar à Tela de Início"</strong>.</p>
                </div>
              </div>
              <div className="cc-install-step">
                <span className="cc-step-num">4</span>
                <div>
                  <strong>Toque em Adicionar</strong>
                  <p>No canto superior direito, toque em <strong>"Adicionar"</strong>. O ícone do Miracle Admin aparecerá na tela inicial como um app nativo!</p>
                </div>
              </div>
              <div className="cc-install-tip">
                💰 <strong>Dica:</strong> Em tela cheia no iPhone, o app funciona com som de venda em tempo real e sem as barras do navegador!
              </div>
            </div>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------
          MODAL: RESULTADO DA CONSULTA DE BIN
          ------------------------------------------------------------- */}
      {showBinModal && binSearchResult && (
        <div
          className="cc-drawer-overlay"
          style={{ zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
          onClick={() => setShowBinModal(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: '#0f172a',
              borderRadius: '14px',
              border: '1px solid rgba(56,189,248,0.4)',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.9)',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '20px' }}>💳</span>
                <h3 style={{ margin: 0, fontSize: '16px', color: '#fff', fontWeight: 800 }}>
                  CONSULTA DE BIN: {binSearchResult.bin}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBinModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Visual Card Mockup */}
            <div style={{
              background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
              border: '1px solid rgba(56,189,248,0.3)',
              borderRadius: '12px',
              padding: '18px 20px',
              marginBottom: '18px',
              position: 'relative',
              boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <span style={{
                  fontSize: '11px',
                  fontWeight: 800,
                  color: '#38bdf8',
                  letterSpacing: '1px',
                  fontFamily: 'JetBrains Mono, monospace'
                }}>
                  {binSearchResult.brand || 'CARTÃO'}
                </span>
                <span style={{ fontSize: '18px' }}>
                  {binSearchResult.countryFlag || '🌐'}
                </span>
              </div>

              <div style={{ fontSize: '20px', fontWeight: 800, color: '#fff', fontFamily: 'JetBrains Mono, monospace', letterSpacing: '2px', marginBottom: '16px' }}>
                {binSearchResult.bin} •• •••• ••••
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                  <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>EMISSOR</div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', marginTop: '2px' }}>
                    {binSearchResult.issuer || 'BANCO EMISSOR'}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>TIPO / NÍVEL</div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#eab308', marginTop: '2px' }}>
                    {binSearchResult.type} {binSearchResult.category && `· ${binSearchResult.category}`}
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed Table */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                <span style={{ color: '#94a3b8' }}>Bandeira:</span>
                <span style={{ color: '#38bdf8', fontWeight: 700 }}>{binSearchResult.brand}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                <span style={{ color: '#94a3b8' }}>Banco / Emissor:</span>
                <span style={{ color: '#fff', fontWeight: 700 }}>{binSearchResult.issuer}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                <span style={{ color: '#94a3b8' }}>Tipo:</span>
                <span style={{ color: '#fff' }}>{binSearchResult.type}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                <span style={{ color: '#94a3b8' }}>Nível / Categoria:</span>
                <span style={{ color: '#eab308', fontWeight: 700 }}>{binSearchResult.category}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                <span style={{ color: '#94a3b8' }}>País:</span>
                <span style={{ color: '#fff' }}>{binSearchResult.countryFlag} {binSearchResult.countryName} ({binSearchResult.isoCode2})</span>
              </div>
              {binSearchResult.issuerPhone && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                  <span style={{ color: '#94a3b8' }}>Telefone do Emissor:</span>
                  <span style={{ color: '#cbd5e1' }}>{binSearchResult.issuerPhone}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              className="cc-btn-primary"
              style={{ width: '100%', padding: '12px', fontSize: '13px' }}
              onClick={() => setShowBinModal(false)}
            >
              FECHAR CONSULTA
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
