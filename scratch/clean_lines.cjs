const fs = require('fs');

// App.jsx
let appLines = fs.readFileSync('src/App.jsx', 'utf8').split('\n');
appLines = appLines.map(line => {
  if (line.includes('32mm High-Tensile Steel') && line.includes('tag:')) {
    return "    tag: '32mm High-Tensile Steel',";
  }
  if (line.includes('15,000+ KM Himalayan Proven') && line.includes('tag:')) {
    return "    tag: '15,000+ KM Himalayan Proven',";
  }
  return line;
});
fs.writeFileSync('src/App.jsx', appLines.join('\n'), 'utf8');

// AdminDashboard.jsx
let adminLines = fs.readFileSync('src/AdminDashboard.jsx', 'utf8').split('\n');
adminLines = adminLines.map(line => {
  if (line.includes('Body, Crash Guards & Armor') && line.includes('<option')) {
    return '                  <option value="body-design">Body, Crash Guards & Armor</option>';
  }
  if (line.includes('Engine & Mechanical') && line.includes('<option')) {
    return '                  <option value="engine-mechanical">Engine & Mechanical</option>';
  }
  if (line.includes('placeholder=') && line.includes('Titanium Race Spec') && line.includes('32mm High-Tensile Steel')) {
    return '                placeholder="e.g. Titanium Race Spec / 32mm High-Tensile Steel"';
  }
  return line;
});
fs.writeFileSync('src/AdminDashboard.jsx', adminLines.join('\n'), 'utf8');

console.log('Line-based cleanup completed successfully!');
