import React, { useState, useEffect } from "react";
import { ShoppingBag } from "lucide-react";
import { formatCurrency } from "../utils/formatters";
import { product as defaultProduct, type ProductData } from "../data/product";
import "./MobileStickyCTA.css";

interface MobileStickyCTAProps {
  onBuyClick: () => void;
  product?: ProductData;
}

export const MobileStickyCTA: React.FC<MobileStickyCTAProps> = ({ onBuyClick, product: propProduct }) => {
  const product = propProduct || defaultProduct;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      // Show sticky CTA when scrolled past 400px
      if (window.scrollY > 400) {
        setVisible(true);
      } else {
        setVisible(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!visible) return null;

  const hasPixDiscount = (product.pixDiscountPercent ?? 0) > 0 && product.pixPrice < product.price;

  return (
    <div className="mobile-sticky-cta mobile-only">
      <div className="mobile-sticky-cta__inner">
        <div className="mobile-sticky-cta__price-info">
          {hasPixDiscount ? (
            <>
              <div className="mobile-sticky-cta__top-row">
                <span className="mobile-sticky-cta__old-price">{formatCurrency(product.price)}</span>
                <span className="mobile-sticky-cta__pix-badge">-{product.pixDiscountPercent}% NO PIX</span>
              </div>
              <div className="mobile-sticky-cta__pix-main">
                <span className="mobile-sticky-cta__price">{formatCurrency(product.pixPrice)}</span>
                <span className="mobile-sticky-cta__pix-label">no Pix</span>
              </div>
              <span className="mobile-sticky-cta__installment">
                ou {product.installmentsMax}x de {formatCurrency(product.installmentValue)}
              </span>
            </>
          ) : (
            <>
              <span className="mobile-sticky-cta__price">{formatCurrency(product.price)}</span>
              <span className="mobile-sticky-cta__installment">
                em até {product.installmentsMax}x de {formatCurrency(product.installmentValue)}
              </span>
            </>
          )}
        </div>

        <button type="button" className="mobile-sticky-cta__btn" onClick={onBuyClick}>
          <ShoppingBag size={18} />
          <span>COMPRAR AGORA</span>
        </button>
      </div>
    </div>
  );
};
