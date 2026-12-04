import React, { useState, useEffect } from 'react';
import { Check, Truck, ShieldCheck, Minus, Plus, Loader2 } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { formatCurrency } from '../utils/formatters';
import { captureUTMParams } from '../utils/utm';
import { trackPageView } from '../services/metaPixel';
import { trackTikTokPageView } from '../services/tiktokPixel';
import { trackLiveEvent } from '../services/liveTracker';
import './PreCheckoutOfferPage.css';

interface PreCheckoutOfferPageProps {
  mode?: 'pre-checkout' | 'post-pix';
  paidOrderId?: string;
  onAccept: () => void;
  onDecline: () => void;
  onPixCreated?: (newOrderId: string) => void;
}

const SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XG'];

const COLORS = [
  { id: 'Preto', label: 'Preto', hex: '#111111' },
  { id: 'Bege', label: 'Bege', hex: '#c8ab8a' },
];

const UNIT_PRICE = 47.90;

export const PreCheckoutOfferPage: React.FC<PreCheckoutOfferPageProps> = ({
  mode = 'pre-checkout',
  paidOrderId,
  onAccept,
  onDecline,
  onPixCreated,
}) => {
  const isPostPix = mode === 'post-pix';
  const { addItem, clearCart } = useCart();
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [selectedColor, setSelectedColor] = useState<string>('Preto');
  const [quantity, setQuantity] = useState<number>(1);
  const [isGeneratingPix, setIsGeneratingPix] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    document.title = isPostPix
      ? 'Pedido Confirmado! Oferta Exclusiva no Mesmo Frete — Miracle'
      : 'Oferta especial: Shorts Modelador — Miracle';

    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      'Adicione o Shorts Modelador com 4 barbatanas ao seu pedido: afina a cintura, realça as curvas e é super elástico.'
    );

    window.scrollTo(0, 0);
    const trackPath = isPostPix ? '/oferta-pos-pix' : '/oferta-especial';
    trackPageView(trackPath);
    trackTikTokPageView(trackPath);
    trackLiveEvent(isPostPix ? 'post_pix_upsell_view' : 'precheckout_offer_view', {
      path: trackPath,
      paidOrderId: paidOrderId || undefined,
    });
  }, [isPostPix, paidOrderId]);

  const handleDecrease = () => {
    if (quantity > 1) {
      setQuantity((prev) => prev - 1);
    }
  };

  const handleIncrease = () => {
    if (quantity < 20) {
      setQuantity((prev) => prev + 1);
    }
  };

  const totalPrice = UNIT_PRICE * quantity;

  const handleAcceptOffer = async () => {
    setErrorMsg('');

    trackLiveEvent(isPostPix ? 'post_pix_upsell_accepted' : 'precheckout_offer_accepted', {
      sku: 'SHORTS-MOD-4B',
      size: selectedSize,
      color: selectedColor,
      quantity,
      total: totalPrice,
      paidOrderId: paidOrderId || undefined,
    });

    if (isPostPix && onPixCreated) {
      try {
        const rawSaved =
          sessionStorage.getItem('miracle_last_customer') ||
          localStorage.getItem('miracle_last_customer');
        const parsedSaved = rawSaved ? JSON.parse(rawSaved) : null;

        if (parsedSaved?.customer?.name && parsedSaved?.customer?.cpf) {
          setIsGeneratingPix(true);
          const payload = {
            amount: Number(totalPrice.toFixed(2)),
            customer: parsedSaved.customer,
            shipping: {
              ...(parsedSaved.shipping || {}),
              option: 'free',
            },
            items: [
              {
                title: 'Shorts Modelador com 4 Barbatanas',
                unitPrice: Math.round(UNIT_PRICE * 100),
                quantity,
                tangible: true,
                size: selectedSize,
                color: selectedColor,
                image: '/images/product/shorts-modelador-1.jpg',
                sku: 'SHORTS-MOD-4B',
                productId: 'SHORTS-MOD-4B',
              },
            ],
            utm: captureUTMParams(),
          };

          const response = await fetch('/api/payments/pix', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await response.json();
          setIsGeneratingPix(false);

          if (response.ok && data.orderId) {
            try {
              sessionStorage.setItem('miracle_order_' + data.orderId, JSON.stringify(data));
              sessionStorage.setItem('miracle_latest_order', JSON.stringify(data));
              sessionStorage.setItem('miracle_upsell_order_' + data.orderId, 'true');
            } catch {}
            trackLiveEvent('pix_generated', { orderId: data.orderId, amount: totalPrice, upsellFrom: paidOrderId });
            onPixCreated(data.orderId);
            return;
          } else {
            setErrorMsg(data.error || 'Não foi possível gerar o Pix agora. Tente novamente.');
            return;
          }
        }
      } catch (err) {
        setIsGeneratingPix(false);
        setErrorMsg('Erro de conexão ao gerar Pix. Tente novamente.');
        return;
      }

      // Fallback caso os dados não estejam salvos no dispositivo
      clearCart();
    }

    addItem({
      productId: 'SHORTS-MOD-4B',
      name: 'Shorts Modelador com 4 Barbatanas',
      price: UNIT_PRICE,
      size: selectedSize,
      color: selectedColor,
      quantity: quantity,
      image: '/images/product/shorts-modelador-1.jpg',
      noPixDiscount: isPostPix,
    });

    onAccept();
  };

  const handleDeclineOffer = () => {
    trackLiveEvent(isPostPix ? 'post_pix_upsell_declined' : 'precheckout_offer_declined', {
      sku: 'SHORTS-MOD-4B',
      paidOrderId: paidOrderId || undefined,
    });

    onDecline();
  };

  return (
    <div className="precheckout-offer">
      <div className="precheckout-offer__container">
        {/* 1. Selo superior */}
        <div className="precheckout-offer__badge-wrapper">
          <span
            className="precheckout-offer__badge"
            style={isPostPix ? { backgroundColor: '#16A34A', color: '#FFFFFF' } : undefined}
          >
            {isPostPix
              ? '✓ PAGAMENTO CONFIRMADO! OFERTA NO MESMO FRETE'
              : 'OFERTA EXCLUSIVA DESTE PEDIDO'}
          </span>
        </div>

        {isPostPix && (
          <p style={{ fontSize: '0.84rem', color: '#166534', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '10px 12px', textAlign: 'center', margin: '0 0 12px', fontWeight: 600 }}>
            Seu pedido {paidOrderId ? `#${paidOrderId} ` : ''}foi aprovado! Como ele ainda está em preparação, você pode incluir o Shorts Modelador abaixo sem pagar nenhum frete extra.
          </p>
        )}

        {/* 2. Título H1 */}
        <h1 className="precheckout-offer__title">
          {isPostPix
            ? 'Aproveite o Mesmo Envio: Leve também o Shorts Modelador!'
            : 'Que tal Levar também esse Shorts Modelador?'}
        </h1>

        {/* 3. Grade de 2 imagens lado a lado */}
        <div className="precheckout-offer__gallery">
          <div className="precheckout-offer__image-item">
            <img
              src="/images/product/shorts-modelador-1.jpg"
              alt="Shorts Modelador com 4 Barbatanas - Vista frontal"
              className="precheckout-offer__image"
              loading="eager"
            />
          </div>
          <div className="precheckout-offer__image-item">
            <img
              src="/images/product/shorts-modelador-2.jpg"
              alt="Shorts Modelador com 4 Barbatanas - Detalhe suporte"
              className="precheckout-offer__image"
              loading="eager"
            />
          </div>
        </div>

        {/* 4. Lista de benefícios com ícone de check verde */}
        <ul className="precheckout-offer__benefits">
          <li className="precheckout-offer__benefit-item">
            <span className="precheckout-offer__check-icon" aria-hidden="true">
              <Check size={18} strokeWidth={2.8} />
            </span>
            <span>Afina a cintura e realça as curvas</span>
          </li>
          <li className="precheckout-offer__benefit-item">
            <span className="precheckout-offer__check-icon" aria-hidden="true">
              <Check size={18} strokeWidth={2.8} />
            </span>
            <span>Com 4 barbatanas que não enrolam</span>
          </li>
          <li className="precheckout-offer__benefit-item">
            <span className="precheckout-offer__check-icon" aria-hidden="true">
              <Check size={18} strokeWidth={2.8} />
            </span>
            <span>Material macio e super elástico</span>
          </li>
          <li className="precheckout-offer__benefit-item">
            <span className="precheckout-offer__check-icon" aria-hidden="true">
              <Check size={18} strokeWidth={2.8} />
            </span>
            <span>Disponível nas cores Preto e Bege</span>
          </li>
        </ul>

        {/* 5. Dimensões */}
        <p className="precheckout-offer__dimensions">
          Dimensões da embalagem: 20 x 15 x 5 cm
        </p>

        {/* 6. Bloco de preço centralizado */}
        <div className="precheckout-offer__price-block">
          <span className="precheckout-offer__price-old">R$ 139,90</span>
          <div className="precheckout-offer__price-installment">
            5x de R$ 9,58
          </div>
          <span className="precheckout-offer__price-cash">
            ou R$ 47,90 à vista
          </span>
        </div>

        {/* 7. Seletor de tamanho */}
        <div className="precheckout-offer__option-group">
          <label className="precheckout-offer__option-label">
            Escolha o tamanho: <strong>{selectedSize}</strong>
          </label>
          <div className="precheckout-offer__sizes-grid">
            {SIZES.map((size) => (
              <button
                key={size}
                type="button"
                className={`precheckout-offer__size-btn ${
                  selectedSize === size ? 'active' : ''
                }`}
                onClick={() => setSelectedSize(size)}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        {/* 8. Seletor de cor com bolinha de amostra */}
        <div className="precheckout-offer__option-group">
          <label className="precheckout-offer__option-label">
            Escolha a cor: <strong>{selectedColor}</strong>
          </label>
          <div className="precheckout-offer__colors-row">
            {COLORS.map((col) => (
              <button
                key={col.id}
                type="button"
                className={`precheckout-offer__color-btn ${
                  selectedColor === col.id ? 'active' : ''
                }`}
                onClick={() => setSelectedColor(col.id)}
              >
                <span
                  className="precheckout-offer__color-swatch"
                  style={{ backgroundColor: col.hex }}
                />
                <span className="precheckout-offer__color-name">
                  {col.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 9. Seletor de quantidade */}
        <div className="precheckout-offer__quantity-group">
          <label className="precheckout-offer__option-label">Quantidade:</label>
          <div className="precheckout-offer__quantity-control">
            <button
              type="button"
              className="precheckout-offer__qty-btn"
              onClick={handleDecrease}
              disabled={quantity <= 1}
              aria-label="Diminuir quantidade"
            >
              <Minus size={18} />
            </button>
            <span className="precheckout-offer__qty-number">{quantity}</span>
            <button
              type="button"
              className="precheckout-offer__qty-btn"
              onClick={handleIncrease}
              disabled={quantity >= 20}
              aria-label="Aumentar quantidade"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        {errorMsg && (
          <p style={{ color: '#B91C1C', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', padding: '10px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, textAlign: 'center', margin: '0 0 10px' }}>
            {errorMsg}
          </p>
        )}

        {/* 10. Botão principal */}
        <button
          type="button"
          className="precheckout-offer__btn-primary"
          onClick={handleAcceptOffer}
          disabled={isGeneratingPix}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
        >
          {isGeneratingPix ? (
            <>
              <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
              <span>Gerando Pix instantâneo...</span>
            </>
          ) : (
            <span>
              {isPostPix
                ? `Sim, adicionar ao pedido por ${formatCurrency(totalPrice)}`
                : `Sim, quero adicionar por ${formatCurrency(totalPrice)}`}
            </span>
          )}
        </button>

        {/* 11. Botão secundário */}
        <button
          type="button"
          className="precheckout-offer__btn-secondary"
          onClick={handleDeclineOffer}
          disabled={isGeneratingPix}
        >
          {isPostPix
            ? 'Não, obrigada. Ver detalhes e rastreio do meu pedido'
            : 'Não, obrigada. Continuar sem o shorts'}
        </button>

        {/* 12. Rodapé com 2 selos de confiança */}
        <div className="precheckout-offer__trust-footer">
          <div className="precheckout-offer__trust-item">
            <Truck size={20} className="precheckout-offer__trust-icon" />
            <span>Frete grátis</span>
          </div>
          <div className="precheckout-offer__trust-item">
            <ShieldCheck size={20} className="precheckout-offer__trust-icon" />
            <span>Compra segura</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PreCheckoutOfferPage;
