const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');

// Professional studio / commercial quality motorcycle URLs for KTM and Jawa:
const candidateUrls = {
  ktm: [
    'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=1200&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=1200&auto=format&fit=crop',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/KTM_390_Duke_2017.jpg/1280px-KTM_390_Duke_2017.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/a/ae/KTM_1290_Super_Duke_R_2020.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/b/b3/2017_KTM_390_Duke.jpg'
  ],
  jawa: [
    'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=1200&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1558980664-769d59546b3d?q=80&w=1200&auto=format&fit=crop',
    'https://upload.wikimedia.org/wikipedia/commons/8/87/Jawa_300_CL_Classic.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/e/e0/Jawa_Perak_2020.jpg'
  ]
};

async function testAndDownload() {
  for (const [id, urls] of Object.entries(candidateUrls)) {
    console.log(`Searching best professional photo for ${id}...`);
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      try {
        console.log(`Trying ${id} [${i}]: ${url}`);
        const res = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });
        if (!res.ok) {
          console.log(`HTTP ${res.status}`);
          continue;
        }
        const buffer = Buffer.from(await res.arrayBuffer());
        if (buffer.length < 20000) {
          console.log(`Too small: ${buffer.length}`);
          continue;
        }

        const filename = `${id}_test_${i}.jpg`;
        await sharp(buffer)
          .resize(800, 600, { fit: 'cover', position: 'center' })
          .jpeg({ quality: 95 })
          .toFile(path.join(outDir, filename));
        console.log(`[SUCCESS] Saved ${filename} (${buffer.length} bytes)`);
      } catch (e) {
        console.error(`Error on ${url}:`, e.message);
      }
    }
  }
}

testAndDownload();
