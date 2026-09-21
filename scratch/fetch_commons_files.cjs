const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// Exact Wikimedia Commons files of actual motorcycles:
const brandFiles = {
  ktm: [
    '2020_Duke_200.jpg',
    'KTM_1290_Super_Duke_R_2020.jpg',
    'KTM_390_Duke_2017.jpg',
    'KTM_RC_390.jpg'
  ],
  suzuki: [
    'SUZUKI_Hayabusa_2007TMS.jpg',
    'Suzuki_Hayabusa_(2021)_IMG_6043.jpg',
    'Suzuki_GSX-R1000_2009.jpg'
  ],
  kawasaki: [
    'Kawasaki_Ninja_H2_Carbon_Tokyo_Motor_Show_2017.jpg',
    '2013_Kawasaki_Ninja_300_Special_Edition.JPG',
    'Kawasaki_Ninja_ZX-10R_2016.jpg'
  ],
  'bmw-motorrad': [
    'BMW_S_1000_RR_-_BMW_M_1000_RR_50_Years_M_(22121615413).jpg',
    'BMW_S1000RR_2019.jpg',
    'BMW_R1250GS_HP.jpg'
  ],
  triumph: [
    'Triumph_Speed_Triple_1200_RS_2021.jpg',
    'Triumph_Bonneville_T120_Black_2016.jpg',
    'Triumph_Street_Triple_R_2013.jpg'
  ],
  'harley-davidson': [
    'Harley-Davidson_Fat_Bob_114_2018.jpg',
    'Harley-Davidson_Sportster_Iron_883_2015.jpg',
    'Harley-Davidson_Breakout_2018.jpg'
  ],
  benelli: [
    'Benelli_TRK_502X_-_gris.jpg',
    'Benelli_Leoncino_500_2018.jpg',
    'Benelli_TNT_600i.jpg'
  ],
  jawa: [
    'Jawa_350_OHV_(1938).jpg',
    'Jawa_Perak_2020.jpg',
    'Jawa_300_CL_Classic.jpg'
  ],
  yezdi: [
    'Yezdi_Roadking_250.jpg',
    'Yezdi_Classic.jpg',
    'Yezdi_Adventure.jpg'
  ],
  aprilia: [
    'Aprilia_RSV4_Factory_2010.jpg',
    'Aprilia_RS_660_2021.jpg',
    'Aprilia_Tuono_V4_1100_Factory_2017.jpg'
  ],
  ducati: [
    'Ducati_Panigale_V4_S_2018.jpg',
    'Ducati_1199_Panigale_S.jpg',
    'Ducati_Monster_1200_S_2017.jpg'
  ],
  cfmoto: [
    'CFMoto_300SR_2020.jpg',
    'CFMoto_650NK_2016.jpg',
    'CFMoto_800MT.jpg'
  ],
  keeway: [
    'Keeway_Superlight_125_2016.jpg',
    'Keeway_K-Light_125.jpg',
    'Keeway_V302C.jpg'
  ]
};

async function getCommonsFileUrl(fileName) {
  try {
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=File:${encodeURIComponent(fileName)}&prop=imageinfo&iiprop=url&format=json`;
    const res = await fetch(apiUrl, { headers: { 'User-Agent': 'MotoDC-App/1.0 (contact@motodc.co)' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.query || !data.query.pages) return null;
    for (const pageId in data.query.pages) {
      const page = data.query.pages[pageId];
      if (page.imageinfo && page.imageinfo[0] && page.imageinfo[0].url) {
        return page.imageinfo[0].url;
      }
    }
  } catch (err) {
    console.error(`Error querying ${fileName}:`, err.message);
  }
  return null;
}

async function downloadAndProcess(id, fileNames) {
  for (const fileName of fileNames) {
    console.log(`Checking ${id} -> ${fileName}...`);
    const directUrl = await getCommonsFileUrl(fileName);
    if (!directUrl) {
      console.log(`No direct URL found for ${fileName}`);
      continue;
    }
    console.log(`Found direct URL: ${directUrl}`);
    try {
      const res = await fetch(directUrl, { headers: { 'User-Agent': 'MotoDC-App/1.0 (contact@motodc.co) Mozilla/5.0' } });
      if (!res.ok) {
        console.log(`Download failed with status ${res.status}`);
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length < 5000) continue;

      await sharp(buffer)
        .resize(800, 600, { fit: 'cover', position: 'center' })
        .jpeg({ quality: 92 })
        .toFile(path.join(outDir, `${id}.jpg`));
      console.log(`[SUCCESS] Saved ${id}.jpg (${buffer.length} bytes)`);
      return true;
    } catch (err) {
      console.error(`Error processing ${id}:`, err.message);
    }
  }
  return false;
}

async function run() {
  for (const [id, files] of Object.entries(brandFiles)) {
    const ok = await downloadAndProcess(id, files);
    if (!ok) {
      console.log(`[FAILED] Could not get image for ${id}`);
    }
    // slight delay to be gentle with commons
    await new Promise(r => setTimeout(r, 400));
  }
  console.log('Finished updating all accurate brand photos!');
}

run();
