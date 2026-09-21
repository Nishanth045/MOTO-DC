const fs = require('fs');

let code = fs.readFileSync('src/App.jsx', 'utf8');

const replacements = [
  [/â€”/g, '—'],
  [/â‚¹/g, '₹'],
  [/âš¡/g, '⚡'],
  [/ðŸ›¡ï¸ /g, '🛡️'],
  [/ðŸ  ï¸ /g, '🏔️'],
  [/âœ“/g, '✓'],
  [/âœ¦/g, '✧'],
  [/ðŸšš/g, '🚚'],
  [/â€¢/g, '•'],
  [/Â©/g, '©'],
  [/ðŸ’¬/g, '💬'],
  [/â†‘/g, '↑'],
  [/âš™ï¸ /g, '⚙️'],
  [/ðŸ  ï¸ /g, '🏍️'],
  [/ðŸŒ¬ï¸ /g, '🌪️'],
  [/ðŸ›‘/g, '🛑'],
  [/ðŸ”—/g, '🔗'],
  [/ðŸ’¡/g, '💡'],
  [/ðŸ§°/g, '🧰'],
  [/ðŸ’³/g, '💳'],
  [/ðŸ ¦/g, '🏦'],
  [/ðŸ’µ/g, '💵'],
  [/AkrapoviÄ /g, 'Akrapovič'],
  [/â”€â”€/g, '──'],
  [/â”€/g, '─']
];

for (const [pattern, repl] of replacements) {
  code = code.replace(pattern, repl);
}

fs.writeFileSync('src/App.jsx', code, 'utf8');
console.log('Done cleaning encoding in App.jsx');
