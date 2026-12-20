export function getSellableVariants(item) {
  if (!Array.isArray(item?.variants)) return []
  return item.variants.filter((v) => !v.status || v.status === 'ACTIVE')
}

export function hasMultipleVariants(item) {
  return getSellableVariants(item).length > 1
}

export function getSingleVariant(item) {
  const active = getSellableVariants(item)
  return active.length === 1 ? active[0] : null
}

export function isProductPurchasable(item) {
  if (!item) return false
  const active = getSellableVariants(item)
  if (active.length > 0) {
    return active.some((v) => Number(v.stock || 0) > 0)
  }
  return Number(item?.stock ?? 0) > 0 && item?.inStock !== false
}

export function getProductCtaLabel(item) {
  if (!isProductPurchasable(item)) return 'Out of Stock'
  if (hasMultipleVariants(item)) return 'Select options'
  return 'Add to cart'
}

export function getNumericPrice(valueOrItem) {
  const raw =
    valueOrItem && typeof valueOrItem === 'object'
      ? valueOrItem.numericPrice ?? valueOrItem.price_raw ?? valueOrItem.price
      : valueOrItem
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0
  }
  const parsed = Number(String(raw ?? '0').replace(/[^0-9.]/g, ''))
  return Number.isFinite(parsed) ? parsed : 0
}

export function formatRupees(valueOrItem) {
  const numeric = getNumericPrice(valueOrItem)
  return `₹${numeric.toLocaleString('en-IN')}`
}

function normalizeFitmentToken(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function matchesSelectedBikeEntry(entry, selectedBike) {
  if (!entry || !selectedBike) return false
  const reqCompany = normalizeFitmentToken(selectedBike.company || selectedBike.companyId)
  const reqModel = normalizeFitmentToken(selectedBike.model || selectedBike.modelId)
  if (reqCompany) {
    const cTok = normalizeFitmentToken(entry.company || entry.brandSlug)
    if (cTok && cTok !== reqCompany) return false
  }
  if (reqModel) {
    const mTok = normalizeFitmentToken(entry.model || entry.modelSlug)
    if (mTok && mTok !== reqModel) return false
  }
  if (selectedBike.year && !Number.isNaN(Number(selectedBike.year))) {
    const y = Number(selectedBike.year)
    if (typeof entry.yearFrom === 'number' && y < entry.yearFrom) return false
    if (typeof entry.yearTo === 'number' && y > entry.yearTo) return false
  }
  return true
}

export function getStoredCompatibilityText(item) {
  if (!item) return ''
  if (item.fitmentType === 'UNIVERSAL') return 'Universal Fit'
  if (Array.isArray(item.compatibleBikes) && item.compatibleBikes.length > 0) {
    return item.compatibleBikes
      .slice(0, 3)
      .map((b) => [b.company, b.model, b.variant].filter(Boolean).join(' '))
      .join(' · ')
  }
  return ''
}

export function getFitmentBadge(item, selectedBike = null) {
  if (!item) {
    return {
      status: 'unknown',
      label: 'Fitment Unconfirmed',
      detail: 'Fitment data is unavailable — confirm measurements before ordering.',
    }
  }
  if (item.fitmentType === 'UNIVERSAL') {
    return {
      status: 'universal',
      label: 'Universal Fit',
      detail: 'Compatible with most motorcycles using standard mounting.',
    }
  }
  if (Array.isArray(item.compatibleBikes) && item.compatibleBikes.length > 0) {
    const names = getStoredCompatibilityText(item)
    if (selectedBike && (selectedBike.company || selectedBike.model)) {
      const matched = item.compatibleBikes.some((b) => matchesSelectedBikeEntry(b, selectedBike))
      const bikeText = [selectedBike.company, selectedBike.model, selectedBike.year].filter(Boolean).join(' ')
      if (matched) {
        return {
          status: 'compatible',
          label: selectedBike.model ? `Confirmed Fit · ${selectedBike.model}` : 'Confirmed Fit',
          detail: `Verified compatible with your selected ${bikeText}.`,
        }
      }
      return {
        status: 'unknown',
        label: 'Fitment Unconfirmed',
        detail: `Stored fitment lists ${names}, which does not confirm fitment for ${bikeText}.`,
      }
    }
    return {
      status: 'compatible',
      label: names ? `Confirmed Fit · ${names}` : 'Confirmed Fit',
      detail: `Verified compatibility for ${names}.`,
    }
  }
  return {
    status: 'unknown',
    label: 'Fitment Unconfirmed',
    detail: 'Fitment data has not been added for this SKU yet — verify measurements before purchase.',
  }
}

export function getProductAttributeBadges(item) {
  const attrs = item?.attributes && typeof item.attributes === 'object' ? item.attributes : {}
  const chips = []
  const variants = getSellableVariants(item)
  if (variants.length > 1) {
    const optName = variants[0]?.optionName || 'Options'
    chips.push(`${optName}: ${variants.map((v) => v.label).join(', ')}`)
  } else if (Array.isArray(attrs.sizes) && attrs.sizes.length > 0) {
    chips.push(`Sizes: ${attrs.sizes.join(', ')}`)
  } else if (attrs.helmetSize) {
    chips.push(`Size: ${attrs.helmetSize}`)
  }
  if (attrs.helmetType) chips.push(attrs.helmetType)
  if (attrs.tyreSize) chips.push(`Tyre: ${attrs.tyreSize}`)
  if (attrs.tyrePosition) chips.push(`${attrs.tyrePosition} Tyre`)
  if (attrs.tubeType) chips.push(attrs.tubeType)
  if (attrs.lightType) chips.push(attrs.lightType)
  if (attrs.partType) chips.push(attrs.partType)
  return chips
}

export function formatProductRecord(item, selectedBike = null) {
  const activeVariants = getSellableVariants(item)
  const rawPrice =
    activeVariants.length > 0
      ? Math.min(...activeVariants.map((v) => Number(v.price ?? item?.price ?? 0)))
      : getNumericPrice(item)
  const rawStock =
    activeVariants.length > 0
      ? activeVariants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
      : Number(item?.stock ?? (item?.inStock === false ? 0 : 12))
  const categorySlug =
    typeof item?.category === 'object' ? item.category?.slug || '' : item?.category || ''
  const attributes = item?.attributes && typeof item.attributes === 'object' ? item.attributes : {}
  const normalizedItem = {
    ...item,
    price: rawPrice,
    stock: rawStock,
    variants: activeVariants,
  }
  return {
    ...normalizedItem,
    categorySlug,
    attributes,
    attributeBadges: getProductAttributeBadges(normalizedItem),
    numericPrice: rawPrice,
    price_raw: rawPrice,
    price: formatRupees(rawPrice),
    inStock: rawStock > 0,
    hasMultipleVariants: activeVariants.length > 1,
    isPurchasable: isProductPurchasable(normalizedItem),
    ctaLabel: getProductCtaLabel(normalizedItem),
    compatible: getStoredCompatibilityText(normalizedItem),
    fitmentBadge: getFitmentBadge(normalizedItem, selectedBike),
  }
}
