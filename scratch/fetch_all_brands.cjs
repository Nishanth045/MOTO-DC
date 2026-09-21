const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// Copy the 6 already generated high quality images
const brainDir = 'C:/Users/kknni/.gemini/antigravity-ide/brain/1ff4b46b-97da-4a8d-b2ff-0e9a4095483c';
const localGenerated = {
  hero: 'brand_hero_1789818790766.jpg',
  honda: 'brand_honda_1789818811040.jpg',
  tvs: 'brand_tvs_1789818840737.jpg',
  'royal-enfield': 'brand_re_1789818861326.jpg',
  yamaha: 'brand_yamaha_1789818887639.jpg',
  bajaj: 'brand_bajaj_1789818922346.jpg'
};

for (const [key, filename] of Object.entries(localGenerated)) {
  const src = path.join(brainDir, filename);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(outDir, `${key}.jpg`));
    console.log(`Copied ${key}.jpg`);
  }
}

// Check KTM in src/assets
const ktmSrc = path.resolve('src/assets/hero_ktm.png');
if (fs.existsSync(ktmSrc)) {
  sharp(ktmSrc)
    .resize(800, 600, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .jpeg({ quality: 92 })
    .toFile(path.join(outDir, 'ktm.jpg'))
    .then(() => console.log('Processed ktm.jpg from assets'))
    .catch(console.error);
}

// List of high quality direct motorcycle photos for remaining brands
const brandUrls = {
  suzuki: [
    'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=1000&auto=format&fit=crop'
  ],
  kawasaki: [
    'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1571655071190-67c293557e10?q=80&w=1000&auto=format&fit=crop'
  ],
  'bmw-motorrad': [
    'https://images.unsplash.com/photo-1615172282427-9a57ef2d142e?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1599819811279-d5ad9cccf838?q=80&w=1000&auto=format&fit=crop'
  ],
  triumph: [
    'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1558980664-769d59546b3d?q=80&w=1000&auto=format&fit=crop'
  ],
  'harley-davidson': [
    'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1558981408-db0ecd8a1ee4?q=80&w=1000&auto=format&fit=crop'
  ],
  ducati: [
    'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1596706275815-54e7d41f39f9?q=80&w=1000&auto=format&fit=crop'
  ],
  aprilia: [
    'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1615172282427-9a57ef2d142e?q=80&w=1000&auto=format&fit=crop'
  ],
  benelli: [
    'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=1000&auto=format&fit=crop'
  ],
  jawa: [
    'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=1000&auto=format&fit=crop'
  ],
  yezdi: [
    'https://images.unsplash.com/photo-1558980664-769d59546b3d?q=80&w=1000&auto=format&fit=crop'
  ],
  cfmoto: [
    'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=1000&auto=format&fit=crop'
  ],
  keeway: [
    'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=1000&auto=format&fit=crop'
  ]
};

async function downloadAndProcess(id, urls) {
  for (const url of urls) {
    try {
      console.log(`Downloading for ${id}: ${url}`);
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) continue;
      const buffer = Buffer.from(await res.arrayBuffer());
      await sharp(buffer)
        .resize(800, 600, { fit: 'cover', position: 'center' })
        .jpeg({ quality: 90 })
        .toFile(path.join(outDir, `${id}.jpg`));
      console.log(`Successfully saved ${id}.jpg`);
      return true;
    } catch (err) {
      console.error(`Error saving ${id}:`, err.message);
    }
  }
  return false;
}

async function run() {
  for (const [id, urls] of Object.entries(brandUrls)) {
    await downloadAndProcess(id, urls);
  }
  console.log('Finished processing brand images!');
}

run();
