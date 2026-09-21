import sharp from 'sharp';
import path from 'path';
import fs from 'fs';

async function processImages() {
  // 1. Process Racing Image (1376 x 768)
  const racingSvg = `
    <svg width="1376" height="768" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bannerBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#090d16" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#111827" stop-opacity="0.98"/>
        </linearGradient>
        <linearGradient id="copperAccent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#ea580c"/>
          <stop offset="100%" stop-color="#f97316"/>
        </linearGradient>
        <linearGradient id="metalStripe" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
        <filter id="subtleShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="2" dy="4" stdDeviation="4" flood-color="#000000" flood-opacity="0.8"/>
        </filter>
      </defs>

      <!-- Upper Left Pit Header Sign -->
      <polygon points="10,40 370,55 370,185 10,200" fill="url(#bannerBg)" filter="url(#subtleShadow)" />
      <polygon points="10,40 370,55 370,63 10,48" fill="url(#copperAccent)" />
      <text x="190" y="120" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="34" text-anchor="middle" fill="#ffffff" letter-spacing="3">MOTO <tspan fill="#f97316">DC</tspan></text>
      <text x="190" y="155" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="12" text-anchor="middle" fill="#94a3b8" letter-spacing="5">RACING &amp; PERFORMANCE</text>

      <!-- Lower Left Pit Wall Banner -->
      <polygon points="12,270 420,255 420,580 12,650" fill="url(#bannerBg)" filter="url(#subtleShadow)" />
      <polygon points="12,270 420,255 420,263 12,278" fill="url(#copperAccent)" />
      <polygon points="12,642 420,572 420,580 12,650" fill="#334155" />

      <!-- Left Crest / Emblem -->
      <circle cx="90" cy="460" r="45" fill="#0b0f17" stroke="#f97316" stroke-width="3" />
      <path d="M 70 440 L 90 475 L 110 440 Z" fill="#f97316" />
      <text x="90" y="475" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="15" text-anchor="middle" fill="#ffffff">DC</text>
      <text x="90" y="492" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="8" text-anchor="middle" fill="#f97316" letter-spacing="1">PRO SPEC</text>

      <!-- Center Big Typography -->
      <text x="270" y="415" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="54" text-anchor="middle" fill="#ffffff" letter-spacing="3">
        MOTO <tspan fill="#f97316">DC</tspan>
      </text>
      <text x="270" y="465" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="28" text-anchor="middle" fill="#cbd5e1" letter-spacing="6">
        PARTS THAT POWER YOUR RIDE
      </text>
      <text x="270" y="505" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="12" text-anchor="middle" fill="#94a3b8" letter-spacing="4">
        OEM PRECISION &amp; RACE-TESTED FITMENT
      </text>

      <!-- Ground Pit Mat -->
      <polygon points="260,715 1100,715 1100,768 260,768" fill="#0b0f17" fill-opacity="0.96"/>
      <line x1="260" y1="715" x2="1100" y2="715" stroke="#f97316" stroke-width="4"/>
      <text x="680" y="750" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="28" text-anchor="middle" fill="#ffffff" letter-spacing="8">
        MOTO <tspan fill="#f97316">DC</tspan> <tspan fill="#94a3b8">PERFORMANCE</tspan>
      </text>
    </svg>
  `;

  await sharp('public/bandidos_racing.jpg')
    .composite([
      {
        input: Buffer.from(racingSvg),
        top: 0,
        left: 0,
      }
    ])
    .jpeg({ quality: 95 })
    .toFile('public/motodc_racing.jpg');

  console.log('Processed motodc_racing.jpg successfully!');

  // 2. Process Touring Image (1376 x 768)
  const touringSvg = `
    <svg width="1376" height="768" xmlns="http://www.w3.org/2000/svg">
      <polygon points="175,465 310,490 306,545 170,520" fill="#0b0f17" stroke="#f97316" stroke-width="2" />
      <polygon points="175,465 310,490 309,497 174,472" fill="#f97316" />
      <text x="240" y="508" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="16" text-anchor="middle" fill="#ffffff" transform="rotate(12, 240, 508)">MOTO <tspan fill="#f97316">DC</tspan></text>
      <text x="238" y="525" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="9" text-anchor="middle" fill="#cbd5e1" letter-spacing="2" transform="rotate(12, 238, 525)">TOURING SPEC</text>
    </svg>
  `;

  await sharp('public/bandidos_touring.jpg')
    .composite([
      {
        input: Buffer.from(touringSvg),
        top: 0,
        left: 0,
      }
    ])
    .jpeg({ quality: 95 })
    .toFile('public/motodc_touring.jpg');

  console.log('Processed motodc_touring.jpg successfully!');

  // 3. Process Street Armor Image (1376 x 768)
  const armorSvg = `
    <svg width="1376" height="768" xmlns="http://www.w3.org/2000/svg">
      <polygon points="315,625 415,618 412,652 312,658" fill="#0b0f17" fill-opacity="0.95" />
      <text x="363" y="642" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="14" text-anchor="middle" fill="#ffffff" transform="rotate(-5, 363, 642)">MOTO <tspan fill="#f97316">DC ARMOR</tspan></text>
    </svg>
  `;

  await sharp('public/bandidos_armor.jpg')
    .composite([
      {
        input: Buffer.from(armorSvg),
        top: 0,
        left: 0,
      }
    ])
    .jpeg({ quality: 95 })
    .toFile('public/motodc_armor.jpg');

  console.log('Processed motodc_armor.jpg successfully!');
}

processImages().catch(err => {
  console.error('Error processing images:', err);
  process.exit(1);
});

