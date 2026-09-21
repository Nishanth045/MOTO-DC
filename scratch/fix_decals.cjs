const sharp = require('sharp');
const path = require('path');

async function processImages() {
  // 1. Process Street Armor image
  const rawArmorPath = path.resolve('C:/Users/kknni/.gemini/antigravity-ide/brain/b75fc39a-3f9f-403a-8bf4-4adb9090b48f/bandidos_street_armor_1789098299301.jpg');
  
  // Swingarm decal position: x: 435 to 525, y: 620 to 675
  const armorSvg = `
    <svg width="1376" height="768" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="armDecal" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#080c14"/>
          <stop offset="100%" stop-color="#141c2b"/>
        </linearGradient>
      </defs>
      <!-- Swingarm Decal Cover -->
      <polygon points="432,632 528,620 524,668 430,678" fill="url(#armDecal)" />
      <text x="480" y="654" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="13" text-anchor="middle" fill="#ffffff" transform="rotate(-6, 480, 654)">
        MOTO <tspan fill="#ea580c">DC</tspan> RACING
      </text>
    </svg>
  `;

  await sharp(rawArmorPath)
    .composite([
      {
        input: Buffer.from(armorSvg),
        top: 0,
        left: 0,
      }
    ])
    .jpeg({ quality: 96 })
    .toFile('public/motodc_armor.jpg');

  console.log('Processed pristine motodc_armor.jpg');

  // 2. Process Touring image
  const rawTouringPath = path.resolve('C:/Users/kknni/.gemini/antigravity-ide/brain/b75fc39a-3f9f-403a-8bf4-4adb9090b48f/bandidos_touring_hero_1789098110576.jpg');

  // Pannier box sticker: x: 242 to 345, y: 462 to 590
  const touringSvg = `
    <svg width="1376" height="768" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="boxSticker" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0b101c"/>
          <stop offset="100%" stop-color="#1a2538"/>
        </linearGradient>
      </defs>

      <!-- Pannier Box Decal Cover -->
      <polygon points="244,464 345,482 338,590 238,572" fill="url(#boxSticker)" stroke="#334155" stroke-width="1.5" />
      <polygon points="244,464 345,482 344,489 243,471" fill="#e11d48" />
      
      <text x="290" y="508" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="18" text-anchor="middle" fill="#ffffff" transform="rotate(10, 290, 508)">
        MOTO <tspan fill="#e11d48">DC</tspan>
      </text>
      <text x="288" y="530" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="10" text-anchor="middle" fill="#f59e0b" letter-spacing="2" transform="rotate(10, 288, 530)">
        EXPEDITION
      </text>
      <text x="286" y="548" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="8" text-anchor="middle" fill="#94a3b8" letter-spacing="1" transform="rotate(10, 286, 548)">
        RALLY SPEC 450
      </text>
    </svg>
  `;

  await sharp(rawTouringPath)
    .composite([
      {
        input: Buffer.from(touringSvg),
        top: 0,
        left: 0,
      }
    ])
    .jpeg({ quality: 96 })
    .toFile('public/motodc_touring.jpg');

  console.log('Processed pristine motodc_touring.jpg');
}

processImages().catch(console.error);
