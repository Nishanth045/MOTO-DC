const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');

// Target real bike URLs:
const fixList = [
  {
    id: 'yezdi',
    urls: [
      'https://upload.wikimedia.org/wikipedia/commons/e/ec/Yezdi_Roadking.jpg',
      'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Yezdi_Roadking.jpg/800px-Yezdi_Roadking.jpg',
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=1000&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1558980664-769d59546b3d?q=80&w=1000&auto=format&fit=crop'
    ]
  },
  {
    id: 'kawasaki',
    urls: [
      'https://upload.wikimedia.org/wikipedia/commons/5/56/Kawasaki_ZX-12R_Bj._2001.jpg',
      'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=1000&auto=format&fit=crop'
    ]
  }
];

async function run() {
  for (const item of fixList) {
    for (const url of item.urls) {
      try {
        console.log(`Downloading ${item.id}: ${url}`);
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
        if (!res.ok) continue;
        const buffer = Buffer.from(await res.arrayBuffer());
        if (buffer.length < 15000) continue;
        await sharp(buffer)
          .resize(800, 600, { fit: 'cover', position: 'center' })
          .jpeg({ quality: 92 })
          .toFile(path.join(outDir, `${item.id}.jpg`));
        console.log(`[SUCCESS] Saved updated ${item.id}.jpg (${buffer.length} bytes)`);
        break;
      } catch (err) {
        console.error(`Error on ${item.id}:`, err.message);
      }
    }
  }
}

run();
