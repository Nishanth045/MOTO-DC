const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');

async function searchCommons(query) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=10&prop=imageinfo&iiprop=url|size|mime&format=json`;
  const res = await fetch(url, { headers: { 'User-Agent': 'MotoDC-App/1.0 (contact@motodc.co)' } });
  const data = await res.json();
  const results = [];
  if (data.query && data.query.pages) {
    for (const pageId in data.query.pages) {
      const page = data.query.pages[pageId];
      if (page.imageinfo && page.imageinfo[0]) {
        const info = page.imageinfo[0];
        if (info.mime === 'image/jpeg' || info.mime === 'image/png') {
          results.push({
            title: page.title,
            url: info.url,
            size: info.size
          });
        }
      }
    }
  }
  return results;
}

async function run() {
  console.log('--- KTM Results ---');
  const ktmResults = await searchCommons('KTM 390 Duke OR KTM RC 390 OR KTM 1290');
  ktmResults.forEach((r, i) => console.log(`KTM [${i}]: ${r.title} -> ${r.url}`));

  console.log('--- JAWA Results ---');
  const jawaResults = await searchCommons('Jawa 350 OHC OR Jawa 300 OR Jawa Perak OR Jawa 42');
  jawaResults.forEach((r, i) => console.log(`JAWA [${i}]: ${r.title} -> ${r.url}`));
}

run();
