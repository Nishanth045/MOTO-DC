const sharp = require('sharp');
const path = require('path');

async function processClean() {
  const originalPath = path.resolve('C:/Users/kknni/.gemini/antigravity-ide/brain/b75fc39a-3f9f-403a-8bf4-4adb9090b48f/bandidos_racing_hero_1789098262619.jpg');

  const racingSvg = `
    <svg width="1376" height="768" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pitWallDark" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#04070d"/>
          <stop offset="60%" stop-color="#090e1a"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>

        <linearGradient id="raceRed" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#be123c"/>
          <stop offset="50%" stop-color="#e11d48"/>
          <stop offset="100%" stop-color="#f43f5e"/>
        </linearGradient>

        <linearGradient id="goldAccent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#d97706"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>

        <linearGradient id="matDark" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#060910"/>
          <stop offset="50%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#060910"/>
        </linearGradient>
      </defs>

      <!-- 1. Left Garage Pit Box Backdrop (Width 445 covers all background banners and signs cleanly) -->
      <polygon points="0,0 445,0 445,768 0,768" fill="url(#pitWallDark)" />
      <line x1="445" y1="0" x2="445" y2="768" stroke="url(#raceRed)" stroke-width="3.5" />
      <line x1="0" y1="0" x2="445" y2="0" stroke="url(#raceRed)" stroke-width="8" />

      <!-- Top Pit Garage Sign -->
      <g transform="translate(25, 25)">
        <rect x="0" y="0" width="395" height="155" rx="10" fill="#080c14" stroke="#1e293b" stroke-width="2" />
        <rect x="0" y="0" width="395" height="6" fill="url(#raceRed)" rx="3" />
        
        <text x="197" y="70" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="38" text-anchor="middle" fill="#ffffff" letter-spacing="4">
          MOTO <tspan fill="#e11d48">DC</tspan>
        </text>
        <text x="197" y="105" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="14" text-anchor="middle" fill="#f59e0b" letter-spacing="6">
          RACING DIVISION
        </text>
        <text x="197" y="132" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="11" text-anchor="middle" fill="#94a3b8" letter-spacing="3">
          EST. 2024 // PIT GARAGE #01
        </text>
      </g>

      <!-- Center Large Pitstop Sign Board -->
      <g transform="translate(25, 205)">
        <rect x="0" y="0" width="395" height="520" rx="12" fill="#060910" stroke="#334155" stroke-width="2" />
        <rect x="0" y="0" width="395" height="6" fill="url(#goldAccent)" rx="3" />
        
        <!-- DC Badge Crest -->
        <circle cx="197" cy="72" r="38" fill="#0f172a" stroke="#e11d48" stroke-width="3" />
        <path d="M 179 56 L 197 86 L 215 56 Z" fill="#e11d48" />
        <text x="197" y="73" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="14" text-anchor="middle" fill="#ffffff">DC</text>
        <text x="197" y="94" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="8" text-anchor="middle" fill="#f59e0b" letter-spacing="1">PRO SPEC</text>

        <!-- Big MOTO DC PITSTOP Typography -->
        <text x="197" y="170" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="52" text-anchor="middle" fill="#ffffff" letter-spacing="2">
          MOTO <tspan fill="#e11d48">DC</tspan>
        </text>
        <text x="197" y="222" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="38" text-anchor="middle" fill="#f59e0b" letter-spacing="6">
          PITSTOP
        </text>

        <line x1="35" y1="258" x2="360" y2="258" stroke="#1e293b" stroke-width="2" />
        
        <rect x="30" y="280" width="335" height="50" rx="6" fill="#0f172a" stroke="#1e293b" stroke-width="1" />
        <text x="197" y="311" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="12" text-anchor="middle" fill="#ffffff" letter-spacing="2">
          ⚡ 100% GENUINE BOLT-ON PARTS
        </text>

        <rect x="30" y="348" width="335" height="50" rx="6" fill="#0f172a" stroke="#1e293b" stroke-width="1" />
        <text x="197" y="379" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="12" text-anchor="middle" fill="#ffffff" letter-spacing="2">
          🏁 TRACK DYNO-TESTED IN INDIA
        </text>

        <rect x="30" y="416" width="335" height="50" rx="6" fill="#0f172a" stroke="#1e293b" stroke-width="1" />
        <text x="197" y="447" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="12" text-anchor="middle" fill="#ffffff" letter-spacing="2">
          📦 48H EXPRESS DISPATCH
        </text>
      </g>

      <!-- 2. Rider Chest Racing Suit Patch (Directly on chest at x: 620 to 715, y: 175 to 240) -->
      <polygon points="622,175 715,175 710,238 622,238" fill="#090d16" stroke="#e11d48" stroke-width="1.5" rx="4" />
      <text x="668" y="198" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="12" text-anchor="middle" fill="#ffffff" letter-spacing="1">MOTO <tspan fill="#e11d48">DC</tspan></text>
      <text x="668" y="217" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="9" text-anchor="middle" fill="#f59e0b" letter-spacing="2">RACING</text>
      <text x="668" y="231" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="7" text-anchor="middle" fill="#94a3b8" letter-spacing="1">PRO SPEC</text>

      <!-- 3. Ground Pit Mat (Perspective polygon directly over the mat at x: 440 to 1130, y: 565 to 675) -->
      <!-- Inverted / Mirrored mat top text: x: 550 to 860, y: 565 to 600 -->
      <polygon points="545,565 870,565 860,598 540,598" fill="#0d131f" fill-opacity="0.96" />
      <text x="705" y="587" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="12" text-anchor="middle" fill="#94a3b8" letter-spacing="4">MOTO DC PITSTOP</text>

      <!-- Main yellow/white text on mat: x: 445 to 940, y: 598 to 670 -->
      <polygon points="445,600 930,600 920,668 445,668" fill="url(#matDark)" />
      <line x1="445" y1="600" x2="930" y2="600" stroke="url(#raceRed)" stroke-width="2.5" />
      <line x1="445" y1="666" x2="920" y2="666" stroke="#f59e0b" stroke-width="2.5" />
      <text x="685" y="642" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="24" text-anchor="middle" fill="#ffffff" letter-spacing="6">
        MOTO <tspan fill="#e11d48">DC</tspan> <tspan fill="#f59e0b">PITSTOP</tspan>
      </text>
    </svg>
  `;

  await sharp(originalPath)
    .composite([
      {
        input: Buffer.from(racingSvg),
        top: 0,
        left: 0,
      }
    ])
    .jpeg({ quality: 96 })
    .toFile('public/motodc_racing.jpg');

  console.log('Processed perfect MOTO DC racing image!');
}

processClean().catch(console.error);
