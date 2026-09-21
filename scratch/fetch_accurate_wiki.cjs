const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// Brand target search queries for exact real bike photos
const brandTargets = [
  { id: 'ktm', query: 'KTM 390 Duke motorcycle' },
  { id: 'suzuki', query: 'Suzuki Hayabusa motorcycle' },
  { id: 'kawasaki', query: 'Kawasaki Ninja ZX-10R' },
  { id: 'bmw-motorrad', query: 'BMW S1000RR motorcycle' },
  { id: 'triumph', query: 'Triumph Street Triple motorcycle' },
  { id: 'harley-davidson', query: 'Harley-Davidson Fat Bob' },
  { id: 'benelli', query: 'Benelli TRK 502' },
  { id: 'jawa', query: 'Jawa Perak motorcycle' },
  { id: 'yezdi', query: 'Yezdi motorcycle' },
  { id: 'aprilia', query: 'Aprilia RS 660 motorcycle' },
  { id: 'ducati', query: 'Ducati Panigale V4' },
  { id: 'cfmoto', query: 'CFMoto 300SR motorcycle' },
  { id: 'keeway', query: 'Keeway Superlight motorcycle' },
];

async function getWikiImageUrl(query) {
  try {
    const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=' + encodeURIComponent(query) + '&gsrlimit=5&prop=pageimages|images&pithumbsize=1000';
    const res = await fetch(url, { headers: { 'User-Agent': 'MotoDC-App/1.0 (contact@motodc.co)' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.query || !data.query.pages) return null;
    for (const id in data.query.pages) {
      const page = data.query.pages[id];
      if (page.thumbnail && page.thumbnail.source && !page.thumbnail.source.endsWith('.svg') && !page.thumbnail.source.toLowerCase().includes('logo')) {
        return page.thumbnail.source;
      }
    }
  } catch (err) {
    console.error('Error fetching wiki image:', err.message);
  }
  return null;
}

async function main() {
  for (const item of brandTargets) {
    console.log(`Searching for ${item.id} (${item.query})...`);
    const imgUrl = await getWikiImageUrl(item.query);
    if (imgUrl) {
      console.log(`Found URL for ${item.id}: ${imgUrl}`);
      try {
        const res = await fetch(imgUrl, { headers: { 'User-Agent': 'MotoDC-App/1.0 (contact@motodc.co)' } });
        if (res.ok) {
          const buffer = Buffer.from(await res.arrayBuffer());
          await sharp(buffer)
            .resize(800, 600, { fit: 'cover', position: 'center' })
            .jpeg({ quality: 90 })
            .toFile(path.join(outDir, `${item.id}.jpg`));
          console.log(`[SUCCESS] Saved ${item.id}.jpg!`);
          continue;
        }
      } catch (err) {
        console.error(`Download error for ${item.id}:`, err.message);
      }
    }
    console.log(`[FAILED] for ${item.id}`);
  }
}

main();
