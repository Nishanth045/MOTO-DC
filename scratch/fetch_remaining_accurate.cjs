const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');

const remainingTargets = [
  { id: 'triumph', titles: ['Triumph_Street_Triple', 'Triumph_Speed_Triple', 'Triumph_Bonneville'] },
  { id: 'harley-davidson', titles: ['Harley-Davidson_Sportster', 'Harley-Davidson_Fat_Boy', 'Harley-Davidson_Street'] },
  { id: 'yezdi', titles: ['Ideal_Jawa', 'Yezdi_Roadking'] },
  { id: 'aprilia', titles: ['Aprilia_RSV4', 'Aprilia_RS_660', 'Aprilia_Tuono'] },
  { id: 'cfmoto', titles: ['CFMoto', 'Zhejiang_Chunfeng_Power'] },
  { id: 'keeway', titles: ['Qianjiang_Motorcycle', 'Keeway'] },
];

async function getArticleLeadImage(title) {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&format=json&pithumbsize=1000`;
    const res = await fetch(url, { headers: { 'User-Agent': 'MotoDC-App/1.0 (contact@motodc.co)' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.query || !data.query.pages) return null;
    for (const pageId in data.query.pages) {
      const page = data.query.pages[pageId];
      if (page.thumbnail && page.thumbnail.source && !page.thumbnail.source.endsWith('.svg')) {
        return page.thumbnail.source;
      }
    }
  } catch (err) {
    console.error(`Error querying title ${title}:`, err.message);
  }
  return null;
}

async function main() {
  for (const item of remainingTargets) {
    console.log(`Processing remaining: ${item.id}...`);
    for (const title of item.titles) {
      const imgUrl = await getArticleLeadImage(title);
      if (imgUrl) {
        console.log(`Found lead image for ${item.id} (${title}): ${imgUrl}`);
        try {
          const res = await fetch(imgUrl, { headers: { 'User-Agent': 'MotoDC-App/1.0 (contact@motodc.co) Mozilla/5.0' } });
          if (res.ok) {
            const buffer = Buffer.from(await res.arrayBuffer());
            await sharp(buffer)
              .resize(800, 600, { fit: 'cover', position: 'center' })
              .jpeg({ quality: 92 })
              .toFile(path.join(outDir, `${item.id}.jpg`));
            console.log(`[SUCCESS] Saved ${item.id}.jpg!`);
            break;
          }
        } catch (err) {
          console.error(`Error saving ${item.id}:`, err.message);
        }
      }
    }
  }
  console.log('Done with remaining!');
}

main();
