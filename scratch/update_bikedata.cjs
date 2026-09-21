const fs = require('fs');
let content = fs.readFileSync('src/data/bikeData.js', 'utf8');

const companies = [
  'hero', 'honda', 'tvs', 'royal-enfield', 'yamaha', 'bajaj',
  'ktm', 'suzuki', 'kawasaki', 'bmw-motorrad', 'triumph',
  'harley-davidson', 'benelli', 'jawa', 'yezdi', 'aprilia',
  'ducati', 'cfmoto', 'keeway'
];

for (const comp of companies) {
  const marker = "id: '" + comp + "',";
  const replacement = "id: '" + comp + "',\n    image: '/brands/" + comp + ".jpg',";
  if (content.includes(marker) && !content.includes("image: '/brands/" + comp + ".jpg'")) {
    content = content.replace(marker, replacement);
  }
}

// Now replace all /assets/hero.png inside each company
content = content.replace(/image:\s*'\/assets\/hero\.png'/g, (match, offset) => {
  // find which company this belongs to by looking backwards
  const sub = content.substring(0, offset);
  let matchedComp = 'hero';
  for (const comp of companies) {
    if (sub.lastIndexOf("id: '" + comp + "'") !== -1) {
      if (!matchedComp || sub.lastIndexOf("id: '" + comp + "'") > sub.lastIndexOf("id: '" + matchedComp + "'")) {
        matchedComp = comp;
      }
    }
  }
  return "image: '/brands/" + matchedComp + ".jpg'";
});

fs.writeFileSync('src/data/bikeData.js', content, 'utf8');
console.log('Successfully updated bikeData.js with proper brand images!');
