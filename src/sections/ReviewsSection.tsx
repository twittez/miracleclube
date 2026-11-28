import React, { useState } from "react";
import { product as defaultProduct, type ProductData } from "../data/product";
import { ReviewSummary } from "../components/ReviewSummary";
import { ReviewCard } from "../components/ReviewCard";
import "./ReviewsSection.css";

interface ReviewsSectionProps {
  product?: ProductData;
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({ product: propProduct }) => {
  const product = propProduct || defaultProduct;
  const [hasLoadedMore, setHasLoadedMore] = useState<boolean>(false);

  const displayedCount = hasLoadedMore ? 8 : 3;
  const visibleReviews = product.reviews.slice(0, displayedCount);

  return (
    <section className="reviews-section" id="avaliacoes">
      <div className="container">
        <div className="reviews-section__header">
          <span className="reviews-section__tag">DEPOIMENTOS REAIS</span>
          <h2 className="reviews-section__title">Avaliações dos Clientes</h2>
        </div>

        {/* Rating Breakdown Summary */}
        <ReviewSummary rating={product.rating} reviewCount={product.reviewCount} />

        {/* Customer Review Cards Grid */}
        <div className="reviews-section__grid">
          {visibleReviews.map((rev) => (
            <ReviewCard key={rev.id} review={rev} />
          ))}
        </div>

        {/* 1º Botão: Carrega +5 avaliações ao clicar. Após clicar, exibe o 2º botão que não carrega ao clicar */}
        {!hasLoadedMore ? (
          <div className="reviews-section__load-more">
            <button
              type="button"
              className="btn-secondary reviews-section__btn"
              onClick={() => setHasLoadedMore(true)}
            >
              VER MAIS AVALIAÇÕES
            </button>
          </div>
        ) : (
          <div className="reviews-section__load-more">
            <button
              type="button"
              className="btn-secondary reviews-section__btn"
              onClick={() => {}}
            >
              VER MAIS AVALIAÇÕES
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
