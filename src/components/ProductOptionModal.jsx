import React, { useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, ShieldCheck, ShoppingBag, X } from 'lucide-react'
import { formatRupees, getFitmentBadge, getSellableVariants } from '../lib/productFormat.js'
import { isBikeExemptCategory } from '../lib/selectedBike.js'

function resolveProductImg(product) {
  const raw = product?.image_url || product?.images?.[0]?.url || product?.image || ''
  if (!raw) return '/motodc_racing.jpg'
  if (raw.startsWith('http') || raw.startsWith('/')) return raw
  return `/${raw}`
}

export default function ProductOptionModal({
  product,
  selectedBike = null,
  loading = false,
  onClose,
  onAddToCart,
  onBuyNow,
  children = null,
}) {
  const activeVariants = getSellableVariants(product)
  const hasVariants = activeVariants.length > 0
  const requiresSelection = activeVariants.length > 1

  const [selectedVariantId, setSelectedVariantId] = useState(() =>
    activeVariants.length === 1 ? activeVariants[0].id : ''
  )
  const [validationError, setValidationError] = useState('')

  useEffect(() => {
    setSelectedVariantId(activeVariants.length === 1 ? activeVariants[0].id : '')
    setValidationError('')
  }, [product?.id])

  if (!product) return null

  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId) || null
  const optionName = selectedVariant?.optionName || activeVariants[0]?.optionName || 'Option'
  const displayedPrice = selectedVariant
    ? formatRupees(selectedVariant.price)
    : product.price || formatRupees(product.numericPrice || 0)
  const displayedStock = selectedVariant
    ? Number(selectedVariant.stock || 0)
    : Number(product.stock || 0)
  const displayedSku = selectedVariant?.sku || product.sku || ''
  const fitmentBadge = product.fitmentBadge || getFitmentBadge(product, selectedBike)
  const showFitment = !isBikeExemptCategory(product.categorySlug || product.category)

  const isSelectedOutOfStock = hasVariants
    ? Boolean(selectedVariant) && Number(selectedVariant.stock || 0) <= 0
    : Number(product.stock || 0) <= 0

  const handleAction = async (mode = 'cart') => {
    if (requiresSelection && !selectedVariant) {
      setValidationError(`Please select a ${optionName} before adding to cart.`)
      return
    }
    if (hasVariants && selectedVariant && Number(selectedVariant.stock || 0) <= 0) {
      setValidationError(`${product.name} (${selectedVariant.label}) is currently out of stock.`)
      return
    }
    if (!hasVariants && Number(product.stock || 0) <= 0) {
      setValidationError(`${product.name} is currently out of stock.`)
      return
    }
    setValidationError('')
    const chosenVariant = selectedVariant || (activeVariants.length === 1 ? activeVariants[0] : null)
    const ok =
      mode === 'buy' && onBuyNow
        ? await onBuyNow(product, chosenVariant)
        : await onAddToCart?.(product, chosenVariant)
    if (ok !== false) {
      onClose?.()
    }
  }

  return (
    <div
      className="product-detail-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      onClick={onClose}
    >
      <section className="product-detail" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="icon-button product-detail-close"
          onClick={onClose}
          aria-label="Close product details"
        >
          <X size={20} />
        </button>

        <div className="product-detail-main">
          <img
            src={resolveProductImg(product)}
            alt={product.name}
            onError={(e) => {
              e.currentTarget.onerror = null
              e.currentTarget.src = '/motodc_racing.jpg'
            }}
          />

          <div>
            <p className="eyebrow">{product.brand}</p>
            <h2
              id="product-detail-title"
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.7rem',
                margin: '0.35rem 0 0.5rem',
                color: '#142D4E',
              }}
            >
              {product.name}
            </h2>

            {displayedSku && (
              <p style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 700, margin: '0 0 0.5rem' }}>
                SKU: {displayedSku}
              </p>
            )}

            {showFitment && fitmentBadge && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.28rem 0.65rem',
                  borderRadius: '6px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  marginBottom: '0.8rem',
                  background:
                    fitmentBadge.status === 'compatible'
                      ? '#ECFDF5'
                      : fitmentBadge.status === 'universal'
                        ? '#EFF6FF'
                        : '#F8FAFC',
                  color:
                    fitmentBadge.status === 'compatible'
                      ? '#065F46'
                      : fitmentBadge.status === 'universal'
                        ? '#1E40AF'
                        : '#475569',
                  border:
                    fitmentBadge.status === 'compatible'
                      ? '1px solid #A7F3D0'
                      : fitmentBadge.status === 'universal'
                        ? '1px solid #BFDBFE'
                        : '1px solid #CBD5E1',
                }}
                title={fitmentBadge.detail}
              >
                <ShieldCheck size={14} />
                <span>{fitmentBadge.label}</span>
              </div>
            )}

            <p className="product-detail-copy">
              {product.description || 'Spare part listed in the Moto DC catalog.'}
            </p>

            <strong className="product-detail-price">
              {displayedPrice}
              {!selectedVariant && requiresSelection ? (
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', marginLeft: '0.45rem' }}>
                  onwards
                </span>
              ) : null}
            </strong>

            {hasVariants && (
              <div style={{ margin: '0.75rem 0 1.1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#142D4E', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Select {optionName}
                  </span>
                  {selectedVariant ? (
                    <span
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: Number(selectedVariant.stock || 0) > 0 ? '#065F46' : '#DC2626',
                      }}
                    >
                      {Number(selectedVariant.stock || 0) > 0
                        ? `${selectedVariant.stock} in stock`
                        : 'Out of Stock'}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.78rem', color: '#D97706', fontWeight: 700 }}>
                      Selection required
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {activeVariants.map((variant) => {
                    const isSelected = variant.id === selectedVariantId
                    const out = Number(variant.stock || 0) <= 0
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        data-variant-id={variant.id}
                        data-variant-label={variant.label}
                        data-out-of-stock={out ? 'true' : 'false'}
                        onClick={() => {
                          setSelectedVariantId(variant.id)
                          setValidationError('')
                        }}
                        style={{
                          padding: '0.5rem 0.85rem',
                          borderRadius: '6px',
                          border: isSelected
                            ? `2px solid ${out ? '#DC2626' : '#D62828'}`
                            : '1px solid #CBD5E1',
                          background: isSelected ? (out ? '#FEF2F2' : '#FFF1F2') : '#FFFFFF',
                          color: isSelected ? '#142D4E' : out ? '#94A3B8' : '#1E293B',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: '0.1rem',
                          opacity: out && !isSelected ? 0.72 : 1,
                        }}
                      >
                        <span style={{ textDecoration: out ? 'line-through' : 'none' }}>
                          {variant.label}
                        </span>
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, color: out ? '#DC2626' : '#475569' }}>
                          {formatRupees(variant.price)} {out ? '· Out of stock' : ''}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {!hasVariants && (
              <p
                style={{
                  margin: '0 0 0.9rem',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  color: displayedStock > 0 ? '#065F46' : '#DC2626',
                }}
              >
                {displayedStock > 0 ? `${displayedStock} available in stock` : 'Currently Out of Stock'}
              </p>
            )}

            {isSelectedOutOfStock && (
              <p
                role="status"
                style={{
                  margin: '0 0 0.85rem',
                  padding: '0.6rem 0.8rem',
                  borderRadius: '6px',
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#B91C1C',
                  fontSize: '0.83rem',
                  fontWeight: 700,
                }}
              >
                {selectedVariant
                  ? `${selectedVariant.label} is out of stock and cannot be added to your cart.`
                  : 'This product is currently out of stock.'}
              </p>
            )}

            {validationError && !isSelectedOutOfStock && (
              <p
                role="alert"
                style={{
                  margin: '0 0 0.85rem',
                  padding: '0.6rem 0.8rem',
                  borderRadius: '6px',
                  background: '#FFF7ED',
                  border: '1px solid #FED7AA',
                  color: '#C2410C',
                  fontSize: '0.83rem',
                  fontWeight: 700,
                }}
              >
                {validationError}
              </p>
            )}

            <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="button button-primary"
                disabled={loading || (requiresSelection && !selectedVariant) || isSelectedOutOfStock}
                onClick={() => handleAction('cart')}
              >
                <ShoppingBag size={15} />
                {isSelectedOutOfStock
                  ? 'Out of Stock'
                  : requiresSelection && !selectedVariant
                    ? `Select ${optionName}`
                    : 'Add to cart'}{' '}
                <ArrowRight size={15} />
              </button>

              {onBuyNow && (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={loading || (requiresSelection && !selectedVariant) || isSelectedOutOfStock}
                  onClick={() => handleAction('buy')}
                >
                  <CheckCircle2 size={15} />
                  Buy Now
                </button>
              )}
            </div>
          </div>
        </div>

        {children}
      </section>
    </div>
  )
}
