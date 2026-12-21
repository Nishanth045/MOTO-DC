import assert from 'node:assert/strict'
import test from 'node:test'
import { parseStockRows } from '../src/lib/inventory.js'

const categories = [{ name: 'Brake Pads', slug: 'brake-pads' }]
const line = 'BP1\tRoad pads\tTest\tBrake Pads\t550\t0'
test('import requires explicit counts and stages products for fitment review', () => {
    assert.deepEqual(parseStockRows(line, categories), [{
        sku: 'BP1', name: 'Road pads', brand: 'Test', category: 'brake-pads',
        price: 550, stock: 0, status: 'DRAFT', fitmentType: 'VEHICLE_SPECIFIC',
    }])
})
test('invalid imports stop at preview instead of substituting missing business data', () => {
    for (const invalid of [line.slice(0,-1), line + '\n' + line, line.replace('550','0'),
        line.replace('550','1.5'), line.replace('Brake Pads','Unknown'), line + 'x']) {
        assert.throws(() => parseStockRows(invalid, categories))
    }
})
