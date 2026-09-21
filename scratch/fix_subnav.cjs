const fs = require('fs');

let content = fs.readFileSync('src/App.jsx', 'utf8');

// Replace sub-nav bar
const subNavRegex = /\{\/\* ── Bandidos-Style Sub-Navigation Category Bar ── \*\/\}[\s\S]*?<\/div>\s*<\/div>\s*<Routes>|\{\/\* ── Bandidos-Style Sub-Navigation Category Bar ── \*\/\}[\s\S]*?<\/div>\s*<Routes>/;

const newSubNav = `{/* ── Bandidos-Style Sub-Navigation Category Bar ── */}
      <div className="sub-nav-bar">
        <button type="button" className={\`sub-nav-item \${activeCategory === null ? 'is-active' : ''}\`} onClick={() => { navigate('/'); clearCategory() }}>
          <Layers size={14} className="icon" /> All Spares
        </button>
        <button type="button" className={\`sub-nav-item \${activeCategory === 'air-filters' ? 'is-active' : ''}\`} onClick={() => navigate('/collections/air-filters')}>
          <Wind size={14} className="icon" /> Air Filters
        </button>
        <button type="button" className={\`sub-nav-item \${activeCategory === 'brake-pads' ? 'is-active' : ''}\`} onClick={() => navigate('/collections/brake-pads')}>
          <Disc size={14} className="icon" /> Brake Pads
        </button>
        <button type="button" className={\`sub-nav-item \${activeCategory === 'chain-sprocket' ? 'is-active' : ''}\`} onClick={() => navigate('/collections/chain-sprocket')}>
          <Link2 size={14} className="icon" /> Chain & Sprocket
        </button>
        <button type="button" className={\`sub-nav-item \${activeCategory === 'engine-parts' ? 'is-active' : ''}\`} onClick={() => navigate('/collections/engine-parts')}>
          <Cog size={14} className="icon" /> Engine Parts
        </button>
        <button type="button" className={\`sub-nav-item \${activeCategory === 'lighting' ? 'is-active' : ''}\`} onClick={() => navigate('/collections/lighting')}>
          <Lightbulb size={14} className="icon" /> Lighting
        </button>
        <button type="button" className={\`sub-nav-item \${activeCategory === 'suspension' ? 'is-active' : ''}\`} onClick={() => navigate('/collections/suspension')}>
          <Sliders size={14} className="icon" /> Suspension
        </button>
        <button type="button" className={\`sub-nav-item \${activeCategory === 'accessories' ? 'is-active' : ''}\`} onClick={() => navigate('/collections/accessories')}>
          <Package size={14} className="icon" /> Accessories
        </button>
      </div>

      <Routes>`;

content = content.replace(subNavRegex, newSubNav);

// Replace payment methods icons
const paymentRegex = /\{\s*id:\s*'UPI',\s*label:\s*'UPI \/ QR Protocol'[\s\S]*?\{\s*id:\s*'COD',\s*label:\s*'Cash on Delivery'[\s\S]*?\},?\s*\]/;

const newPayment = `[
                { id: 'UPI',         label: 'UPI / QR Protocol',  icon: <QrCode size={18} /> },
                { id: 'CARD',        label: 'Credit / Debit',     icon: <CreditCard size={18} /> },
                { id: 'NET_BANKING', label: 'Net Banking',        icon: <Landmark size={18} /> },
                { id: 'COD',         label: 'Cash on Delivery',   icon: <Banknote size={18} /> },
              ]`;

content = content.replace(paymentRegex, newPayment);

// Replace whatsapp icon
content = content.replace(/<span className="whatsapp-icon">[\s\S]*?<\/span>/g, '<MessageSquare size={18} className="whatsapp-icon" />');

fs.writeFileSync('src/App.jsx', content, 'utf8');
console.log('Successfully updated subnav and payment icons in App.jsx');
