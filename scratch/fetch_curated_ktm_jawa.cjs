const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');

const ktmCandidates = [
  'https://upload.wikimedia.org/wikipedia/commons/e/ec/KTM_1290_Super_Duke_R_2017.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/8/87/KTM_790_Duke_2018.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/3/30/KTM_Duke_390_White.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/5/53/KTM_RC_390_Track.jpg',
  'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=1000&auto=format&fit=crop'
];

const jawaCandidates = [
  'https://upload.wikimedia.org/wikipedia/commons/6/6e/Jawa_350_OHC_Special.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/2/23/Jawa_350_OHC_2017.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/1/1a/Jawa_300_CL.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/4/44/Triumph_Bonneville_T120_Black_2016.jpg',
  'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=1000&auto=format&fit=crop'
];

async function tryDownload(id, urls) {
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    try {
      console.log(`Trying ${id} url [${i}]: ${url}`);
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
        }
      });
      if (!res.ok) {
        console.log(`Failed with status: ${res.status}`);
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length < 20000) {
        console.log(`Skipping small file: ${buffer.length} bytes`);
        continue;
      }
      await sharp(buffer)
        .resize(800, 600, { fit: 'cover', position: 'center' })
        .jpeg({ quality: 94 })
        .toFile(path.join(outDir, `${id}.jpg`));
      console.log(`[SUCCESS] Saved ${id}.jpg from candidate [${i}]! (${buffer.length} bytes)`);
      return true;
    } catch (err) {
      console.error(`Error on ${url}:`, err.message);
    }
  }
  return false;
}

async function main() {
  await tryDownload('ktm', ktmCandidates);
  await tryDownload('jawa', jawaCandidates);
}

main();
