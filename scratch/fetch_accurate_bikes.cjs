const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outDir = path.resolve('public/brands');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// Exact Wikimedia Commons / high-res authentic motorcycle images for all 19 marques:
const bikeSourceMap = {
  ktm: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/2020_Duke_200.jpg/800px-2020_Duke_200.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/KTM_1290_Super_Duke_R_2020.jpg/800px-KTM_1290_Super_Duke_R_2020.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/KTM_390_Duke_2017.jpg/800px-KTM_390_Duke_2017.jpg'
  ],
  suzuki: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/SUZUKI_Hayabusa_2007TMS.jpg/800px-SUZUKI_Hayabusa_2007TMS.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Suzuki_Hayabusa_%282021%29_IMG_6043.jpg/800px-Suzuki_Hayabusa_%282021%29_IMG_6043.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/78/Suzuki_GSX-R1000_2009.jpg/800px-Suzuki_GSX-R1000_2009.jpg'
  ],
  kawasaki: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/Kawasaki_Ninja_H2_Carbon_Tokyo_Motor_Show_2017.jpg/800px-Kawasaki_Ninja_H2_Carbon_Tokyo_Motor_Show_2017.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/2013_Kawasaki_Ninja_300_Special_Edition.JPG/800px-2013_Kawasaki_Ninja_300_Special_Edition.JPG',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Kawasaki_Ninja_ZX-10R_2016.jpg/800px-Kawasaki_Ninja_ZX-10R_2016.jpg'
  ],
  'bmw-motorrad': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/BMW_S_1000_RR_-_BMW_M_1000_RR_50_Years_M_%2822121615413%29.jpg/800px-BMW_S_1000_RR_-_BMW_M_1000_RR_50_Years_M_%2822121615413%29.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/BMW_S1000RR_2019.jpg/800px-BMW_S1000RR_2019.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/BMW_R1250GS_HP.jpg/800px-BMW_R1250GS_HP.jpg'
  ],
  triumph: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Triumph_Speed_Triple_1200_RS_2021.jpg/800px-Triumph_Speed_Triple_1200_RS_2021.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Triumph_Bonneville_T120_Black_2016.jpg/800px-Triumph_Bonneville_T120_Black_2016.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/52/Triumph_Street_Triple_R_2013.jpg/800px-Triumph_Street_Triple_R_2013.jpg'
  ],
  'harley-davidson': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Harley-Davidson_Fat_Bob_114_2018.jpg/800px-Harley-Davidson_Fat_Bob_114_2018.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c6/Harley-Davidson_Sportster_Iron_883_2015.jpg/800px-Harley-Davidson_Sportster_Iron_883_2015.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Harley-Davidson_Breakout_2018.jpg/800px-Harley-Davidson_Breakout_2018.jpg'
  ],
  benelli: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Benelli_TRK_502_X_2018.jpg/800px-Benelli_TRK_502_X_2018.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Benelli_Leoncino_500_2018.jpg/800px-Benelli_Leoncino_500_2018.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Benelli_TNT_600i.jpg/800px-Benelli_TNT_600i.jpg'
  ],
  jawa: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Jawa_350_OHV_%281938%29.jpg/800px-Jawa_350_OHV_%281938%29.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Jawa_Perak_2020.jpg/800px-Jawa_Perak_2020.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Jawa_300_CL_Classic.jpg/800px-Jawa_300_CL_Classic.jpg'
  ],
  yezdi: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Yezdi_Roadking_250.jpg/800px-Yezdi_Roadking_250.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Yezdi_Classic.jpg/800px-Yezdi_Classic.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Yezdi_Adventure.jpg/800px-Yezdi_Adventure.jpg'
  ],
  aprilia: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Aprilia_RSV4_Factory_2010.jpg/800px-Aprilia_RSV4_Factory_2010.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Aprilia_RS_660_2021.jpg/800px-Aprilia_RS_660_2021.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Aprilia_Tuono_V4_1100_Factory_2017.jpg/800px-Aprilia_Tuono_V4_1100_Factory_2017.jpg'
  ],
  ducati: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Ducati_Panigale_V4_S_2018.jpg/800px-Ducati_Panigale_V4_S_2018.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/52/Ducati_Monster_1200_S_2017.jpg/800px-Ducati_Monster_1200_S_2017.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/af/Ducati_Streetfighter_V4_S_2020.jpg/800px-Ducati_Streetfighter_V4_S_2020.jpg'
  ],
  cfmoto: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/CFMoto_300SR_2020.jpg/800px-CFMoto_300SR_2020.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/CFMoto_650NK_2016.jpg/800px-CFMoto_650NK_2016.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/CFMoto_800MT.jpg/800px-CFMoto_800MT.jpg'
  ],
  keeway: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/58/Keeway_Superlight_125_2016.jpg/800px-Keeway_Superlight_125_2016.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Keeway_K-Light_125.jpg/800px-Keeway_K-Light_125.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Keeway_V302C.jpg/800px-Keeway_V302C.jpg'
  ]
};

async function downloadAndProcess(id, urls) {
  for (const url of urls) {
    try {
      console.log(`Trying ${id}: ${url}`);
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'MotoDC/1.0 (https://motodc.co; contact@motodc.co) Mozilla/5.0'
        }
      });
      if (!res.ok) {
        console.log(`Failed status ${res.status} for ${url}`);
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length < 5000) {
        console.log(`Buffer too small (${buffer.length}) for ${url}`);
        continue;
      }
      await sharp(buffer)
        .resize(800, 600, { fit: 'cover', position: 'center' })
        .jpeg({ quality: 90 })
        .toFile(path.join(outDir, `${id}.jpg`));
      console.log(`[SUCCESS] Saved ${id}.jpg (${buffer.length} bytes)`);
      return true;
    } catch (err) {
      console.error(`Error saving ${id}:`, err.message);
    }
  }
  return false;
}

async function run() {
  for (const [id, urls] of Object.entries(bikeSourceMap)) {
    const ok = await downloadAndProcess(id, urls);
    if (!ok) console.log(`[WARNING] Could not download image for ${id}`);
  }
  console.log('Finished updating brand images!');
}

run();
