import { useState } from 'react'
import { parseStockRows } from '../../lib/inventory.js'
import { productsApi } from '../../services/api.js'

export default function InventoryImport({ categories, reload }) {
  const [text, setText] = useState('')
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  function preview() {
    setNotice('')
    try { setRows(parseStockRows(text, categories)) }
    catch (e) { setNotice(e.message) }
  }

  async function save() {
    setBusy(true)
    let saved = 0
    try {
      for (const row of rows) {
        await productsApi.create(row)
        saved++
      }
      setText('')
      setNotice(`Saved ${saved} drafts. Add photos and confirm bike compatibility before publishing.`)
    } catch (e) {
      setText(text.split(/\r?\n/).filter(row => row.trim()).slice(saved).join('\n'))
      setNotice(`Saved ${saved} drafts. Stopped at ${rows[saved].sku}. ${e.message} Check the catalog before retrying the remaining rows.`)
    } finally {
      setRows([])
      setBusy(false)
      reload()
    }
  }

  return (
    <details className="admin-card" style={{ padding: '1rem 1.25rem' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Import inventory as drafts</summary>
      <p>Copy up to 50 rows from your spreadsheet without the header. Use these six columns in order.</p>
      <p><strong>SKU · Product name · Brand · Category · Price (₹) · Stock</strong></p>
      <p style={{ fontSize: '.82rem' }}>Categories include {categories.map(c => c.name).join(', ')}.</p>
      <textarea className="admin-input" style={{ width: '100%', minHeight: 96, resize: 'vertical', marginBottom: 12 }}
        aria-label="Inventory rows" placeholder="Paste spreadsheet rows here" value={text} disabled={busy}
        onChange={e => { setRows([]); setNotice(''); setText(e.target.value) }} />
      {rows.length > 0 && (
        <div style={{ maxHeight: 230, overflowY: 'auto', marginBottom: 14 }}>
          {rows.map(row => <p key={row.sku} style={{ overflowWrap: 'anywhere' }}>
            <strong>{row.sku} · {row.name}</strong> · {row.brand} · {row.category} · ₹{row.price.toLocaleString('en-IN')} · {row.stock} units
          </p>)}
        </div>
      )}
      <button className="admin-btn admin-btn-primary" type="button" disabled={busy || !text.trim()} onClick={rows.length ? save : preview}>
        {busy ? 'Saving…' : rows.length ? `Save ${rows.length} as drafts` : 'Review rows'}
      </button>
      <p role="status" style={{ overflowWrap: 'anywhere' }}>{notice}</p>
    </details>
  )
}
