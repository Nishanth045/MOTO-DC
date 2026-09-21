const fs = require('fs');

function cleanFile(filePath) {
  let code = fs.readFileSync(filePath, 'utf8');

  const replacements = [
    [/â€”/g, '—'],
    [/â‚¹/g, '₹'],
    [/âš¡/g, '⚡'],
    [/âš /g, '⚠️'],
    [/â† /g, '←'],
    [/â†‘/g, '↑'],
    [/ðŸ›¡ï¸ /g, '🛡️'],
    [/ðŸ  ï¸ /g, '🏔️'],
    [/ðŸŒ¬ï¸ /g, '🌪️'],
    [/ðŸ›‘/g, '🛑'],
    [/ðŸ”—/g, '🔗'],
    [/âš™ï¸ /g, '⚙️'],
    [/ðŸ’¡/g, '💡'],
    [/ðŸ§³/g, '🧳'],
    [/ðŸ§°/g, '🧰'],
    [/ðŸ’³/g, '💳'],
    [/ðŸ ¦/g, '🏦'],
    [/ðŸ’µ/g, '💵'],
    [/ðŸšš/g, '🚚'],
    [/ðŸ’¬/g, '💬'],
    [/âœ“/g, '✓'],
    [/âœ¦/g, '✧'],
    [/â€¢/g, '•'],
    [/Â©/g, '©'],
    [/AkrapoviÄ /g, 'Akrapovič'],
    [/â”€â”€/g, '──'],
    [/â”€/g, '─']
  ];

  for (const [pattern, repl] of replacements) {
    code = code.replace(pattern, repl);
  }

  fs.writeFileSync(filePath, code, 'utf8');
  console.log('Cleaned: ' + filePath);
}

cleanFile('src/App.jsx');
cleanFile('src/AdminDashboard.jsx');
