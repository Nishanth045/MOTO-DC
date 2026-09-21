const fs = require('fs');
const brands = [
  { id: 'hero', name: 'Hero', query: 'Hero XPulse 200' },
  { id: 'honda', name: 'Honda', query: 'Honda CB350 Hness' },
  { id: 'tvs', name: 'TVS', query: 'TVS Apache RR 310' },
  { id: 'royal-enfield', name: 'Royal Enfield', query: 'Royal Enfield Classic 350' },
  { id: 'yamaha', name: 'Yamaha', query: 'Yamaha YZF-R15' },
  { id: 'bajaj', name: 'Bajaj', query: 'Bajaj Pulsar NS200' },
  { id: 'ktm', name: 'KTM', query: 'KTM 390 Duke' },
  { id: 'suzuki', name: 'Suzuki', query: 'Suzuki Hayabusa' },
  { id: 'kawasaki', name: 'Kawasaki', query: 'Kawasaki Ninja ZX-10R' },
  { id: 'bmw-motorrad', name: 'BMW Motorrad', query: 'BMW S1000RR' },
  { id: 'triumph', name: 'Triumph', query: 'Triumph Street Triple' },
  { id: 'harley-davidson', name: 'Harley-Davidson', query: 'Harley-Davidson Sportster' },
  { id: 'benelli', name: 'Benelli', query: 'Benelli TRK 502' },
  { id: 'jawa', name: 'Jawa', query: 'Jawa 300' },
  { id: 'yezdi', name: 'Yezdi', query: 'Yezdi Adventure' },
  { id: 'aprilia', name: 'Aprilia', query: 'Aprilia RS 660' },
  { id: 'ducati', name: 'Ducati', query: 'Ducati Panigale V4' },
  { id: 'cfmoto', name: 'CFMoto', query: 'CFMoto 300NK' },
  { id: 'keeway', name: 'Keeway', query: 'Keeway V302C' },
];

async function searchWikiImage(query) {
  try {
    const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=' + encodeURIComponent(query) + '&gsrlimit=3&prop=pageimages&piprop=thumbnail|original&pithumbsize=800';
    const res = await fetch(url, { headers: { 'User-Agent': 'MotoDC/1.0 (motorcycle website asset downloader)' } });
    const data = await res.json();
    if (!data.query || !data.query.pages) return null;
    for (const pageId in data.query.pages) {
      const page = data.query.pages[pageId];
      if (page.original && page.original.source) return page.original.source;
      if (page.thumbnail && page.thumbnail.source) return page.thumbnail.source;
    }
  } catch (err) {
    console.error('Error querying wiki for ' + query + ':', err.message);
  }
  return null;
}

async function main() {
  for (const b of brands) {
    const imgUrl = await searchWikiImage(b.query);
    console.log(b.name + ' -> ' + imgUrl);
  }
}
main();
