const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/categories');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. Process local high quality spare part images
const localMap = {
  'air-filters': 'public/commuter_air_filter.jpg',
  'oil-filters': 'public/engine_oil_filter.jpg',
  'brake-pads': 'public/Commuter_Front_Brake_Pad_Set.jpg',
  'clutch-parts': 'public/universal_clutch_cable.jpg',
  'chain-sprocket': 'public/standard_chain_&_sprocket_kit.jpg',
  'lighting': 'public/LED_Headlamp_Bulb.jpg',
  'accessories': 'public/Universal_Rear_View_Mirrors.jpg'
};

for (const [slug, srcRel] of Object.entries(localMap)) {
  const src = path.resolve(srcRel);
  if (fs.existsSync(src)) {
    sharp(src)
      .resize(400, 300, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .jpeg({ quality: 92 })
      .toFile(path.join(outDir, `${slug}.jpg`))
      .then(() => console.log(`Processed ${slug}.jpg from local`))
      .catch(console.error);
  }
}

// 2. High-res authentic product images for remaining categories (Engine, Electrical, Suspension, Exhaust)
const extraCategories = {
  'engine-parts': [
    'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?q=80&w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1486006920555-c77dce18193b?q=80&w=600&auto=format&fit=crop'
  ],
  'electrical': [
    'https://images.unsplash.com/photo-1599819811279-d5ad9cccf838?q=80&w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=600&auto=format&fit=crop'
  ],
  'suspension': [
    'https://images.unsplash.com/photo-1558981408-db0ecd8a1ee4?q=80&w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=600&auto=format&fit=crop'
  ],
  'exhaust': [
    'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=600&auto=format&fit=crop'
  ]
};

async function downloadExtra() {
  for (const [slug, urls] of Object.entries(extraCategories)) {
    for (const url of urls) {
      try {
        console.log(`Downloading ${slug}...`);
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (!res.ok) continue;
        const buffer = Buffer.from(await res.arrayBuffer());
        await sharp(buffer)
          .resize(400, 300, { fit: 'cover', position: 'center' })
          .jpeg({ quality: 90 })
          .toFile(path.join(outDir, `${slug}.jpg`));
        console.log(`[SUCCESS] Saved ${slug}.jpg`);
        break;
      } catch (err) {
        console.error(`Error on ${slug}:`, err.message);
      }
    }
  }
}

downloadExtra();
