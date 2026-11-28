import React, { useState } from "react";
import {
  product,
  productCinta4Fechos,
  productSutia,
  type ProductData,
} from "../data/product";
import { AnnouncementBar } from "../components/AnnouncementBar";
import { Header } from "../components/Header";
import { Breadcrumb } from "../components/Breadcrumb";
import { Footer } from "../sections/Footer";
import { CartDrawer } from "../components/CartDrawer";
import { AuthModal } from "../components/AuthModal";
import {
  InstitutionalModal,
  type InstitutionalTab,
} from "../components/InstitutionalModal";
import { formatCurrency } from "../utils/formatters";
import "./CombosPage.css";

interface CombosPageProps {
  onNavigateToProduct: (path: string) => void;
  onNavigateToCheckout?: () => void;
  onNavigateToTracking?: () => void;
}

interface CatalogEntry {
  data: ProductData;
  href: string;
  badgeText: string;
  bundleTag?: string;
}

const STORE_PRODUCTS: CatalogEntry[] = [
  {
    data: product,
    href: "/",
    badgeText: "-55% OFF",
    bundleTag: "MAIS VENDIDO",
  },
  {
    data: productCinta4Fechos,
    href: "/cinta-modeladora-feminina-4-fechos",
    badgeText: "-85% OFF",
    bundleTag: "4 REGULAGENS",
  },
  {
    data: productSutia,
    href: "/sutia-premium-sustentacao",
    badgeText: "-71% OFF",
    bundleTag: "LEVE 2 UNIDADES",
  },
];

export const CombosPage: React.FC<CombosPageProps> = ({
  onNavigateToProduct,
  onNavigateToCheckout,
  onNavigateToTracking,
}) => {
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [instModalTab, setInstModalTab] = useState<InstitutionalTab>(null);

  // Estado de cor selecionada por card para pré-visualizar a foto na grade
  const [selectedVarIdx, setSelectedVarIdx] = useState<Record<string, number>>({
    [product.id]: 0,
    [productCinta4Fechos.id]: 0,
    [productSutia.id]: 0,
  });

  return (
    <div className="combos-page">
      <AnnouncementBar />
      <Header
        onCartClick={() => setCartDrawerOpen(true)}
        onAuthClick={() => setAuthModalOpen(true)}
        onTrackingClick={onNavigateToTracking}
      />

      <Breadcrumb items={["Início", "Combos & Modelos"]} />

      <main className="combos-main">
        <div className="container">
          <div className="combos-header">
            <span className="combos-header__tag">COLEÇÃO OFICIAL MIRACLE</span>
            <h1 className="combos-header__title">Nossos Modeladores & Kits</h1>
            <p className="combos-header__subtitle">
              Escolha o seu modelador de alta compressão com desconto especial no Pix e Frete Grátis disponível.
            </p>
          </div>

          <div className="combos-grid">
            {STORE_PRODUCTS.map(({ data, href, badgeText, bundleTag }) => {
              const activeVarIndex = selectedVarIdx[data.id] ?? 0;
              const activeVariation =
                data.variations[activeVarIndex] || data.variations[0];
              const cardImage =
                data.images[activeVariation?.imageIndex ?? 0] || data.images[0];

              return (
                <article
                  key={data.id}
                  className="combo-card"
                  onClick={() => onNavigateToProduct(href)}
                >
                  <div className="combo-card__media">
                    <img
                      src={cardImage}
                      alt={data.name}
                      className="combo-card__img"
                      loading="lazy"
                    />
                    <span className="combo-card__badge">{badgeText}</span>
                    {bundleTag && (
                      <span className="combo-card__bundle-tag">{bundleTag}</span>
                    )}
                  </div>

                  <div className="combo-card__body">
                    <div className="combo-card__rating">
                      <span className="combo-card__stars">★★★★★</span>
                      <span>
                        {data.rating.toFixed(1).replace(".", ",")} ({data.reviewCount})
                      </span>
                    </div>

                    <h2 className="combo-card__title">{data.name}</h2>

                    {/* Seletor rápido de cores no card */}
                    <div
                      className="combo-card__swatches"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {data.variations.map((v, vIdx) => (
                        <button
                          key={v.id}
                          type="button"
                          title={v.name}
                          aria-label={`Cor ${v.name}`}
                          className={`combo-card__swatch ${
                            activeVarIndex === vIdx
                              ? "combo-card__swatch--active"
                              : ""
                          }`}
                          style={{ backgroundColor: v.colorCode }}
                          onClick={() =>
                            setSelectedVarIdx((prev) => ({
                              ...prev,
                              [data.id]: vIdx,
                            }))
                          }
                        />
                      ))}
                    </div>

                    <div className="combo-card__pricing">
                      <span className="combo-card__old-price">
                        {formatCurrency(data.originalPrice)}
                      </span>
                      <div className="combo-card__price-row">
                        <span className="combo-card__price">
                          {formatCurrency(data.price)}
                        </span>
                      </div>
                      <span className="combo-card__installments">
                        ou <strong>{data.installmentsMax}x</strong> de{" "}
                        <strong>{formatCurrency(data.installmentValue)}</strong>
                      </span>

                      <div className="combo-card__pix-box">
                        <strong>{formatCurrency(data.pixPrice)} no Pix</strong>
                        {data.pixDiscountPercent > 0 && (
                          <span className="combo-card__pix-discount">
                            (-{data.pixDiscountPercent}% OFF)
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="combo-card__cta"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigateToProduct(href);
                      }}
                    >
                      VER PRODUTO
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>

      <Footer
        onOpenExchanges={() => setInstModalTab("exchanges")}
        onOpenPrivacy={() => setInstModalTab("privacy")}
        onOpenTracking={() => {
          if (onNavigateToTracking) {
            onNavigateToTracking();
          } else {
            setInstModalTab("tracking");
          }
        }}
      />

      <CartDrawer
        isOpen={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        onCheckout={onNavigateToCheckout}
      />
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      <InstitutionalModal
        activeTab={instModalTab}
        onClose={() => setInstModalTab(null)}
      />
    </div>
  );
};
