/**
 * bikeData.js — Single source of truth for all bike companies, models,
 * and part categories. Update this file to add/remove brands and models.
 */

export const bikeCompanies = [
  {
    id: 'hero',
    image: '/brands/hero.jpg',
    name: 'Hero',
    logo: 'https://logo.clearbit.com/heromotocorp.com',
    color: '#003087',
    modelsCount: 10,
    models: [
      { id: 'splendor-plus', name: 'Splendor Plus', image: '/brands/hero.jpg' },
      { id: 'xpulse-200-4v', name: 'Xpulse 200 4V', image: '/brands/hero.jpg' },
      { id: 'xtreme-125r', name: 'Xtreme 125R', image: '/brands/hero.jpg' },
      { id: 'glamour', name: 'Glamour', image: '/brands/hero.jpg' },
      { id: 'hf-deluxe', name: 'HF Deluxe', image: '/brands/hero.jpg' },
      { id: 'karizma-xmr', name: 'Karizma XMR', image: '/brands/hero.jpg' },
      { id: 'super-splendor', name: 'Super Splendor', image: '/brands/hero.jpg' },
      { id: 'passion-pro', name: 'Passion Pro', image: '/brands/hero.jpg' },
      { id: 'xtreme-160r', name: 'Xtreme 160R', image: '/brands/hero.jpg' },
      { id: 'mavrick-440', name: 'Mavrick 440', image: '/brands/hero.jpg' },
    ],
  },
  {
    id: 'honda',
    image: '/brands/honda.jpg',
    name: 'Honda',
    logo: 'https://logo.clearbit.com/honda.com',
    color: '#CC0000',
    modelsCount: 10,
    models: [
      { id: 'shine', name: 'Shine', image: '/brands/honda.jpg' },
      { id: 'cb350', name: 'CB350', image: '/brands/honda.jpg' },
      { id: 'cb200x', name: 'CB200X', image: '/brands/honda.jpg' },
      { id: 'unicorn', name: 'Unicorn', image: '/brands/honda.jpg' },
      { id: 'hornet-20', name: 'Hornet 2.0', image: '/brands/honda.jpg' },
      { id: 'activa-6g', name: 'Activa 6G', image: '/brands/honda.jpg' },
      { id: 'cbr650r', name: 'CBR650R', image: '/brands/honda.jpg' },
      { id: 'sp-125', name: 'SP 125', image: '/brands/honda.jpg' },
      { id: 'transalp-750', name: 'Transalp 750', image: '/brands/honda.jpg' },
      { id: 'africa-twin', name: 'Africa Twin', image: '/brands/honda.jpg' },
    ],
  },
  {
    id: 'tvs',
    image: '/brands/tvs.jpg',
    name: 'TVS',
    logo: 'https://logo.clearbit.com/tvsmotor.com',
    color: '#E31836',
    modelsCount: 10,
    models: [
      { id: 'apache-160-4v', name: 'Apache RTR 160 4V', image: '/brands/tvs.jpg' },
      { id: 'apache-200-4v', name: 'Apache RTR 200 4V', image: '/brands/tvs.jpg' },
      { id: 'apache-rr-310', name: 'Apache RR 310', image: '/brands/tvs.jpg' },
      { id: 'raider-125', name: 'Raider 125', image: '/brands/tvs.jpg' },
      { id: 'ronin-225', name: 'Ronin 225', image: '/brands/tvs.jpg' },
      { id: 'ntorq-125', name: 'NTORQ 125', image: '/brands/tvs.jpg' },
      { id: 'jupiter-125', name: 'Jupiter 125', image: '/brands/tvs.jpg' },
      { id: 'sport', name: 'Sport', image: '/brands/tvs.jpg' },
      { id: 'radeon', name: 'Radeon', image: '/brands/tvs.jpg' },
      { id: 'iqube', name: 'iQube', image: '/brands/tvs.jpg' },
    ],
  },
  {
    id: 'royal-enfield',
    image: '/brands/royal-enfield.jpg',
    name: 'Royal Enfield',
    logo: 'https://logo.clearbit.com/royalenfield.com',
    color: '#8B1A1A',
    modelsCount: 10,
    models: [
      { id: 'classic-350', name: 'Classic 350', image: '/brands/royal-enfield.jpg' },
      { id: 'hunter-350', name: 'Hunter 350', image: '/brands/royal-enfield.jpg' },
      { id: 'himalayan-450', name: 'Himalayan 450', image: '/brands/royal-enfield.jpg' },
      { id: 'meteor-350', name: 'Meteor 350', image: '/brands/royal-enfield.jpg' },
      { id: 'interceptor-650', name: 'Interceptor 650', image: '/brands/royal-enfield.jpg' },
      { id: 'continental-gt-650', name: 'Continental GT 650', image: '/brands/royal-enfield.jpg' },
      { id: 'bullet-350', name: 'Bullet 350', image: '/brands/royal-enfield.jpg' },
      { id: 'super-meteor-650', name: 'Super Meteor 650', image: '/brands/royal-enfield.jpg' },
      { id: 'guerrilla-450', name: 'Guerrilla 450', image: '/brands/royal-enfield.jpg' },
      { id: 'shotgun-650', name: 'Shotgun 650', image: '/brands/royal-enfield.jpg' },
    ],
  },
  {
    id: 'yamaha',
    image: '/brands/yamaha.jpg',
    name: 'Yamaha',
    logo: 'https://logo.clearbit.com/yamaha-motor.com',
    color: '#0033A0',
    modelsCount: 10,
    models: [
      { id: 'r15-v4', name: 'R15 V4', image: '/brands/yamaha.jpg' },
      { id: 'mt-15-v2', name: 'MT-15 V2', image: '/brands/yamaha.jpg' },
      { id: 'fz-s-fi', name: 'FZ-S FI', image: '/brands/yamaha.jpg' },
      { id: 'fz-x', name: 'FZ-X', image: '/brands/yamaha.jpg' },
      { id: 'aerox-155', name: 'Aerox 155', image: '/brands/yamaha.jpg' },
      { id: 'rayzr-125', name: 'RayZR 125', image: '/brands/yamaha.jpg' },
      { id: 'r3', name: 'R3', image: '/brands/yamaha.jpg' },
      { id: 'mt-03', name: 'MT-03', image: '/brands/yamaha.jpg' },
      { id: 'tenere-700', name: 'Tenere 700', image: '/brands/yamaha.jpg' },
      { id: 'r1', name: 'R1', image: '/brands/yamaha.jpg' },
    ],
  },
  {
    id: 'bajaj',
    image: '/brands/bajaj.jpg',
    name: 'Bajaj',
    logo: 'https://logo.clearbit.com/bajajauto.com',
    color: '#003087',
    modelsCount: 10,
    models: [
      { id: 'pulsar-ns200', name: 'Pulsar NS200', image: '/brands/bajaj.jpg' },
      { id: 'pulsar-n250', name: 'Pulsar N250', image: '/brands/bajaj.jpg' },
      { id: 'dominar-400', name: 'Dominar 400', image: '/brands/bajaj.jpg' },
      { id: 'pulsar-150', name: 'Pulsar 150', image: '/brands/bajaj.jpg' },
      { id: 'platina-110', name: 'Platina 110', image: '/brands/bajaj.jpg' },
      { id: 'dominar-250', name: 'Dominar 250', image: '/brands/bajaj.jpg' },
      { id: 'pulsar-n160', name: 'Pulsar N160', image: '/brands/bajaj.jpg' },
      { id: 'chetak-ev', name: 'Chetak EV', image: '/brands/bajaj.jpg' },
      { id: 'freedom-125', name: 'Freedom 125', image: '/brands/bajaj.jpg' },
      { id: 'avenger-220', name: 'Avenger 220', image: '/brands/bajaj.jpg' },
    ],
  },
  {
    id: 'ktm',
    image: '/brands/ktm.jpg',
    name: 'KTM',
    logo: 'https://logo.clearbit.com/ktm.com',
    color: '#FF6600',
    modelsCount: 10,
    models: [
      { id: 'duke-390', name: 'Duke 390', image: '/brands/ktm.jpg' },
      { id: 'duke-250', name: 'Duke 250', image: '/brands/ktm.jpg' },
      { id: 'duke-200', name: 'Duke 200', image: '/brands/ktm.jpg' },
      { id: 'rc-390', name: 'RC 390', image: '/brands/ktm.jpg' },
      { id: 'rc-200', name: 'RC 200', image: '/brands/ktm.jpg' },
      { id: 'adventure-390', name: 'Adventure 390', image: '/brands/ktm.jpg' },
      { id: 'adventure-250', name: 'Adventure 250', image: '/brands/ktm.jpg' },
      { id: 'duke-125', name: 'Duke 125', image: '/brands/ktm.jpg' },
      { id: '890-duke', name: '890 Duke GP', image: '/brands/ktm.jpg' },
      { id: '1390-super-duke', name: '1390 Super Duke R', image: '/brands/ktm.jpg' },
    ],
  },
  {
    id: 'suzuki',
    image: '/brands/suzuki.jpg',
    name: 'Suzuki',
    logo: 'https://logo.clearbit.com/suzuki.com',
    color: '#003087',
    modelsCount: 9,
    models: [
      { id: 'gixxer-sf-250', name: 'Gixxer SF 250', image: '/brands/suzuki.jpg' },
      { id: 'v-strom-sx', name: 'V-Strom SX', image: '/brands/suzuki.jpg' },
      { id: 'gixxer-150', name: 'Gixxer 150', image: '/brands/suzuki.jpg' },
      { id: 'access-125', name: 'Access 125', image: '/brands/suzuki.jpg' },
      { id: 'burgman-street', name: 'Burgman Street', image: '/brands/suzuki.jpg' },
      { id: 'hayabusa', name: 'Hayabusa', image: '/brands/suzuki.jpg' },
      { id: 'gsx-8r', name: 'GSX-8R', image: '/brands/suzuki.jpg' },
      { id: 'avenis-125', name: 'Avenis 125', image: '/brands/suzuki.jpg' },
      { id: 'gsx-s1000gx', name: 'GSX-S1000GX', image: '/brands/suzuki.jpg' },
    ],
  },
  {
    id: 'kawasaki',
    image: '/brands/kawasaki.jpg',
    name: 'Kawasaki',
    logo: 'https://logo.clearbit.com/kawasaki.com',
    color: '#009900',
    modelsCount: 10,
    models: [
      { id: 'ninja-300', name: 'Ninja 300', image: '/brands/kawasaki.jpg' },
      { id: 'ninja-500', name: 'Ninja 500', image: '/brands/kawasaki.jpg' },
      { id: 'ninja-650', name: 'Ninja 650', image: '/brands/kawasaki.jpg' },
      { id: 'z900', name: 'Z900', image: '/brands/kawasaki.jpg' },
      { id: 'zx-6r', name: 'ZX-6R', image: '/brands/kawasaki.jpg' },
      { id: 'versys-650', name: 'Versys 650', image: '/brands/kawasaki.jpg' },
      { id: 'vulcan-s', name: 'Vulcan S', image: '/brands/kawasaki.jpg' },
      { id: 'z650rs', name: 'Z650RS', image: '/brands/kawasaki.jpg' },
      { id: 'ninja-zx-10r', name: 'Ninja ZX-10R', image: '/brands/kawasaki.jpg' },
      { id: 'zh2', name: 'ZH2', image: '/brands/kawasaki.jpg' },
    ],
  },
  {
    id: 'bmw-motorrad',
    image: '/brands/bmw-motorrad.jpg',
    name: 'BMW Motorrad',
    logo: 'https://logo.clearbit.com/bmw-motorrad.com',
    color: '#0066CC',
    modelsCount: 9,
    models: [
      { id: 'g310r', name: 'G 310 R', image: '/brands/bmw-motorrad.jpg' },
      { id: 'g310gs', name: 'G 310 GS', image: '/brands/bmw-motorrad.jpg' },
      { id: 's1000rr', name: 'S 1000 RR', image: '/brands/bmw-motorrad.jpg' },
      { id: 'f900gs', name: 'F 900 GS', image: '/brands/bmw-motorrad.jpg' },
      { id: 'r1300gs', name: 'R 1300 GS', image: '/brands/bmw-motorrad.jpg' },
      { id: 'f900xr', name: 'F 900 XR', image: '/brands/bmw-motorrad.jpg' },
      { id: 's1000r', name: 'S 1000 R', image: '/brands/bmw-motorrad.jpg' },
      { id: 'm1000rr', name: 'M 1000 RR', image: '/brands/bmw-motorrad.jpg' },
      { id: 'r1250gs', name: 'R 1250 GS', image: '/brands/bmw-motorrad.jpg' },
    ],
  },
  {
    id: 'triumph',
    image: '/brands/triumph.jpg',
    name: 'Triumph',
    logo: 'https://logo.clearbit.com/triumphmotorcycles.com',
    color: '#CC0000',
    modelsCount: 9,
    models: [
      { id: 'speed-400', name: 'Speed 400', image: '/brands/triumph.jpg' },
      { id: 'scrambler-400x', name: 'Scrambler 400 X', image: '/brands/triumph.jpg' },
      { id: 'trident-660', name: 'Trident 660', image: '/brands/triumph.jpg' },
      { id: 'street-triple-765', name: 'Street Triple 765', image: '/brands/triumph.jpg' },
      { id: 'tiger-900', name: 'Tiger 900', image: '/brands/triumph.jpg' },
      { id: 'speed-twin-900', name: 'Speed Twin 900', image: '/brands/triumph.jpg' },
      { id: 'bonneville-t120', name: 'Bonneville T120', image: '/brands/triumph.jpg' },
      { id: 'tiger-1200', name: 'Tiger 1200', image: '/brands/triumph.jpg' },
      { id: 'rocket-3', name: 'Rocket 3', image: '/brands/triumph.jpg' },
    ],
  },
  {
    id: 'harley-davidson',
    image: '/brands/harley-davidson.jpg',
    name: 'Harley-Davidson',
    logo: 'https://logo.clearbit.com/harley-davidson.com',
    color: '#FF6600',
    modelsCount: 8,
    models: [
      { id: 'x440', name: 'X440', image: '/brands/harley-davidson.jpg' },
      { id: 'nightster', name: 'Nightster', image: '/brands/harley-davidson.jpg' },
      { id: 'sportster-s', name: 'Sportster S', image: '/brands/harley-davidson.jpg' },
      { id: 'fat-bob-114', name: 'Fat Bob 114', image: '/brands/harley-davidson.jpg' },
      { id: 'pan-america-1250', name: 'Pan America 1250', image: '/brands/harley-davidson.jpg' },
      { id: 'low-rider-st', name: 'Low Rider ST', image: '/brands/harley-davidson.jpg' },
      { id: 'breakout-117', name: 'Breakout 117', image: '/brands/harley-davidson.jpg' },
      { id: 'street-glide', name: 'Street Glide', image: '/brands/harley-davidson.jpg' },
    ],
  },
  {
    id: 'benelli',
    image: '/brands/benelli.jpg',
    name: 'Benelli',
    logo: 'https://logo.clearbit.com/benelli.com',
    color: '#C00000',
    modelsCount: 6,
    models: [
      { id: 'trk-502x', name: 'TRK 502X', image: '/brands/benelli.jpg' },
      { id: 'imperiale-400', name: 'Imperiale 400', image: '/brands/benelli.jpg' },
      { id: 'leoncino-500', name: 'Leoncino 500', image: '/brands/benelli.jpg' },
      { id: '502c', name: '502C', image: '/brands/benelli.jpg' },
      { id: 'trk-251', name: 'TRK 251', image: '/brands/benelli.jpg' },
      { id: 'tnt-600i', name: 'TNT 600i', image: '/brands/benelli.jpg' },
    ],
  },
  {
    id: 'jawa',
    image: '/brands/jawa.jpg',
    name: 'Jawa',
    logo: 'https://logo.clearbit.com/jawamotorcycles.com',
    color: '#8B0000',
    modelsCount: 6,
    models: [
      { id: 'jawa-42-fj', name: 'Jawa 42 FJ', image: '/brands/jawa.jpg' },
      { id: 'jawa-350', name: 'Jawa 350', image: '/brands/jawa.jpg' },
      { id: 'perak', name: 'Perak', image: '/brands/jawa.jpg' },
      { id: '42-bobber', name: '42 Bobber', image: '/brands/jawa.jpg' },
      { id: 'jawa-300-cl', name: 'Jawa 300 CL', image: '/brands/jawa.jpg' },
      { id: 'jawa-42-21', name: 'Jawa 42 2.1', image: '/brands/jawa.jpg' },
    ],
  },
  {
    id: 'yezdi',
    image: '/brands/yezdi.jpg',
    name: 'Yezdi',
    logo: 'https://logo.clearbit.com/yezdi.com',
    color: '#CC0033',
    modelsCount: 5,
    models: [
      { id: 'roadster-334', name: 'Roadster 334', image: '/brands/yezdi.jpg' },
      { id: 'scrambler', name: 'Scrambler', image: '/brands/yezdi.jpg' },
      { id: 'adventure', name: 'Adventure', image: '/brands/yezdi.jpg' },
      { id: 'roadking', name: 'Roadking', image: '/brands/yezdi.jpg' },
      { id: 'roadster-dual', name: 'Roadster Dual', image: '/brands/yezdi.jpg' },
    ],
  },
  {
    id: 'aprilia',
    image: '/brands/aprilia.jpg',
    name: 'Aprilia',
    logo: 'https://logo.clearbit.com/aprilia.com',
    color: '#CC0000',
    modelsCount: 8,
    models: [
      { id: 'rs-457', name: 'RS 457', image: '/brands/aprilia.jpg' },
      { id: 'tuono-457', name: 'Tuono 457', image: '/brands/aprilia.jpg' },
      { id: 'rs-660', name: 'RS 660', image: '/brands/aprilia.jpg' },
      { id: 'tuono-660', name: 'Tuono 660', image: '/brands/aprilia.jpg' },
      { id: 'tuareg-660', name: 'Tuareg 660', image: '/brands/aprilia.jpg' },
      { id: 'rsv4-factory', name: 'RSV4 Factory', image: '/brands/aprilia.jpg' },
      { id: 'sr-160', name: 'SR 160', image: '/brands/aprilia.jpg' },
      { id: 'sxr-160', name: 'SXR 160', image: '/brands/aprilia.jpg' },
    ],
  },
  {
    id: 'ducati',
    image: '/brands/ducati.jpg',
    name: 'Ducati',
    logo: 'https://logo.clearbit.com/ducati.com',
    color: '#CC0000',
    modelsCount: 8,
    models: [
      { id: 'panigale-v4', name: 'Panigale V4', image: '/brands/ducati.jpg' },
      { id: 'monster-sp', name: 'Monster SP', image: '/brands/ducati.jpg' },
      { id: 'multistrada-v4-s', name: 'Multistrada V4 S', image: '/brands/ducati.jpg' },
      { id: 'streetfighter-v4', name: 'Streetfighter V4', image: '/brands/ducati.jpg' },
      { id: 'scrambler-icon', name: 'Scrambler Icon', image: '/brands/ducati.jpg' },
      { id: 'desertx', name: 'DesertX', image: '/brands/ducati.jpg' },
      { id: 'diavel-v4', name: 'Diavel V4', image: '/brands/ducati.jpg' },
      { id: 'hypermotard-698', name: 'Hypermotard 698', image: '/brands/ducati.jpg' },
    ],
  },
  {
    id: 'cfmoto',
    image: '/brands/cfmoto.jpg',
    name: 'CFMoto',
    logo: 'https://logo.clearbit.com/cfmoto.com',
    color: '#005BAC',
    modelsCount: 5,
    models: [
      { id: '300nk', name: '300NK', image: '/brands/cfmoto.jpg' },
      { id: '650nk', name: '650NK', image: '/brands/cfmoto.jpg' },
      { id: '650mt', name: '650MT', image: '/brands/cfmoto.jpg' },
      { id: '650gt', name: '650GT', image: '/brands/cfmoto.jpg' },
      { id: '800mt-touring', name: '800MT Touring', image: '/brands/cfmoto.jpg' },
    ],
  },
  {
    id: 'keeway',
    image: '/brands/keeway.jpg',
    name: 'Keeway',
    logo: 'https://logo.clearbit.com/keeway.com',
    color: '#C00000',
    modelsCount: 5,
    models: [
      { id: 'v302c', name: 'V302C', image: '/brands/keeway.jpg' },
      { id: 'k-light-250v', name: 'K-Light 250V', image: '/brands/keeway.jpg' },
      { id: 'sixties-300i', name: 'Sixties 300i', image: '/brands/keeway.jpg' },
      { id: 'vieste-300', name: 'Vieste 300', image: '/brands/keeway.jpg' },
      { id: 'sr250', name: 'SR250', image: '/brands/keeway.jpg' },
    ],
  },
]

export const partCategories = [
  { slug: 'air-filters', aliases: ['air-filter', 'air-filters', 'filters'], name: 'Air Filters', image: '/categories/air-filters.jpg', desc: 'High-flow performance & OEM replacement air filters' },
  { slug: 'oil-filters', aliases: ['oil-filter', 'oil-filters'], name: 'Oil Filters', image: '/categories/oil-filters.jpg', desc: 'Spin-on & cartridge oil filters for all engine types' },
  { slug: 'brake-pads', aliases: ['brake-pad', 'brake-pads', 'brakes'], name: 'Brake Pads', image: '/categories/brake-pads.jpg', desc: 'Sintered, organic, and semi-metallic brake friction pads' },
  { slug: 'clutch-parts', aliases: ['clutch', 'clutch-parts', 'clutch-plates'], name: 'Clutch Parts', image: '/categories/clutch-parts.jpg', desc: 'Clutch plates, cables, and complete clutch kits' },
  { slug: 'chain-sprocket', aliases: ['chain', 'sprocket', 'chain-sprocket'], name: 'Chain & Sprocket', image: '/categories/chain-sprocket.jpg', desc: 'O-ring, X-ring chains and steel sprocket combos' },
  { slug: 'engine-parts', aliases: ['engine', 'engine-parts'], name: 'Engine Parts', image: '/categories/engine-parts.jpg', desc: 'Pistons, gaskets, spark plugs, and engine internals' },
  { slug: 'electrical', aliases: ['electrical', 'electrical-parts', 'battery'], name: 'Electrical Parts', image: '/categories/electrical.jpg', desc: 'Batteries, starters, rectifiers & ignition parts' },
  { slug: 'suspension', aliases: ['suspension', 'fork-seals', 'shocks'], name: 'Suspension', image: '/categories/suspension.jpg', desc: 'Fork seals, springs, rear shocks, and linkages' },
  { slug: 'lighting', aliases: ['lighting', 'lights', 'headlight', 'fog-lights'], name: 'Lighting', image: '/categories/lighting.jpg', desc: 'LED headlamps, indicators, fog lights, and bulbs' },
  { slug: 'exhaust', aliases: ['exhaust', 'exhausts', 'silencer'], name: 'Exhaust', image: '/categories/exhaust.jpg', desc: 'Performance exhausts, slip-ons, headers, and db killers' },
  { slug: 'accessories', aliases: ['accessories', 'riding-gear', 'crash-guards'], name: 'Accessories', image: '/categories/accessories.jpg', desc: 'Mirrors, handlebars, crash guards, and riding gear' },
]

export function findCategory(slugOrAlias) {
  if (!slugOrAlias) return null
  const normalized = slugOrAlias.toLowerCase().trim()
  return partCategories.find(
    (c) => c.slug === normalized || c.aliases?.includes(normalized) || c.name.toLowerCase() === normalized
  )
}

/**
 * Parse a natural-language search query into structured params.
 * e.g. "Shine air filter" => { company: "Honda", model: "Shine", category: "air-filters" }
 */
export function parseSearchQuery(query) {
  const q = query.toLowerCase()
  let result = {}

  // Detect bike model (scan all models in all companies)
  for (const company of bikeCompanies) {
    for (const model of company.models) {
      if (q.includes(model.name.toLowerCase())) {
        result.company = company.name
        result.companyId = company.id
        result.model = model.name
        result.modelId = model.id
        break
      }
    }
    // Also check company name
    if (!result.company && q.includes(company.name.toLowerCase())) {
      result.company = company.name
      result.companyId = company.id
    }
    if (result.model) break
  }

  // Detect category
  for (const cat of partCategories) {
    const keywords = cat.name.toLowerCase().split(/\s+/)
    if (keywords.some((kw) => q.includes(kw))) {
      result.category = cat.slug
      result.categoryName = cat.name
      break
    }
  }

  return result
}
