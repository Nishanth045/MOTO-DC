// Tab-separated cells copied from a stock register. No default quantities or prices.
export function parseStockRows(text, categories) {
    const rows = text.split(/\r?\n/).filter(row => row.trim())
    if (!rows.length || rows.length > 50) throw new Error('Paste between 1 and 50 rows.')
    const used = new Set()
    return rows.map((line, i) => {
        const values = line.split('\t').map(v => v.trim())
        const [sku, name, brand, category, price, stock] = values
        const error = reason => { throw new Error('Row ' + (i + 1) + ' — ' + reason) }
        if (values.length !== 6 || values.some(v => !v)) error('All six columns are required.')
        if (name.length > 160 || brand.length > 100 || sku.length > 64) error('Name, brand or SKU is too long.')
        if (used.has(sku.toLowerCase())) error('Repeated SKU ' + sku)
        used.add(sku.toLowerCase())
        const match = categories.find(c => [c.name, c.slug].some(v => v?.toLowerCase() === category.toLowerCase()))
        if (!match) error('Select a current store category for ' + sku)
        if (!/^\d+$/.test(price) || +price < 1 || +price > 2147483647) error('Enter a positive whole-rupee price.')
        if (!/^\d+$/.test(stock) || +stock > 2147483647) error('Enter a whole quantity of zero or more.')
        return { sku, name, brand, category: match.slug, price: +price, stock: +stock,
            status: 'DRAFT', fitmentType: 'VEHICLE_SPECIFIC' }
    })
}
