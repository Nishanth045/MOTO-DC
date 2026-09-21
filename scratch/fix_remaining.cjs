const fs = require('fs');

let app = fs.readFileSync('src/App.jsx', 'utf8');
app = app.replace(/tag:\s*['"]ðŸ›¡ï¸ \s*32mm High-Tensile Steel['"]/g, "tag: '🛡️ 32mm High-Tensile Steel'");
app = app.replace(/tag:\s*['"]ðŸ  ï¸ \s*15,000\+\s*KM Himalayan Proven['"]/g, "tag: '🏔️ 15,000+ KM Himalayan Proven'");
// also clean any remaining ð or â in App.jsx
app = app.replace(/ðŸ›¡ï¸ /g, '🛡️').replace(/ðŸ  ï¸ /g, '🏔️').replace(/âš™ï¸ /g, '⚙️');
fs.writeFileSync('src/App.jsx', app, 'utf8');

let admin = fs.readFileSync('src/AdminDashboard.jsx', 'utf8');
admin = admin.replace(/â†\s*/g, '← ');
admin = admin.replace(/âš /g, '⚠️');
admin = admin.replace(/ðŸ›¡ï¸ /g, '🛡️');
admin = admin.replace(/âš™ï¸ /g, '⚙️');
fs.writeFileSync('src/AdminDashboard.jsx', admin, 'utf8');

console.log('Fixed final 7 sequences');
