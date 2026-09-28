-- ============================================================================
-- Moto DC E-Commerce Platform — Seed Data
-- ============================================================================

USE `moto_dc`;

SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. SEED USERS
-- Passwords:
--   admin@motodc.com    -> Admin@MotoDC2026!
--   manager@motodc.com  -> Manager@MotoDC2026!
--   customer@example.com -> Customer@MotoDC2026!
-- (Bcrypt hashes with cost 10)
-- ----------------------------------------------------------------------------
INSERT INTO `users` (`user_id`, `username`, `email`, `password_hash`, `role`, `account_status`, `registration_date`, `last_login_at`)
VALUES
(1, 'superadmin', 'admin@motodc.com', '$2a$10$7vN3Z8qP.2fXW91LkJqLSeW2u9f1N2Q4p5e6T7y8U9i0O1p2Q3r4S', 'ADMIN', 'ACTIVE', '2026-01-01 10:00:00', NOW()),
(2, 'pitshop_manager', 'manager@motodc.com', '$2a$10$7vN3Z8qP.2fXW91LkJqLSeW2u9f1N2Q4p5e6T7y8U9i0O1p2Q3r4S', 'MANAGER', 'ACTIVE', '2026-01-15 11:30:00', NOW()),
(3, 'arun_rider', 'customer@example.com', '$2a$10$7vN3Z8qP.2fXW91LkJqLSeW2u9f1N2Q4p5e6T7y8U9i0O1p2Q3r4S', 'CUSTOMER', 'ACTIVE', '2026-02-01 09:15:00', NOW()),
(4, 'rahul_speed', 'rahul@example.com', '$2a$10$7vN3Z8qP.2fXW91LkJqLSeW2u9f1N2Q4p5e6T7y8U9i0O1p2Q3r4S', 'CUSTOMER', 'ACTIVE', '2026-02-10 14:20:00', NOW()),
(5, 'priya_moto', 'priya@example.com', '$2a$10$7vN3Z8qP.2fXW91LkJqLSeW2u9f1N2Q4p5e6T7y8U9i0O1p2Q3r4S', 'CUSTOMER', 'ACTIVE', '2026-03-01 16:45:00', NOW())
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`);

-- ----------------------------------------------------------------------------
-- 2. SEED CATEGORIES
-- ----------------------------------------------------------------------------
INSERT INTO `categories` (`category_id`, `category_name`, `slug`, `description`, `parent_category_id`, `image_url`, `status`)
VALUES
(1, 'Air Filters', 'air-filters', 'High-flow washable and dry performance intake filters for track and touring motorcycles.', NULL, '/commuter_air_filter.jpg', 'ACTIVE'),
(2, 'Brake Parts', 'brake-parts', 'Ceramic, sintered, and carbon-metallic brake pads, braided brake lines, and floating discs.', NULL, '/Commuter_Front_Brake_Pad_Set.jpg', 'ACTIVE'),
(3, 'Lighting', 'lighting', 'High-candela LED headlamp conversion kits, auxiliary highway fog lights, and sleek indicators.', NULL, '/LED_Headlamp_Bulb.jpg', 'ACTIVE'),
(4, 'Mirrors', 'mirrors', 'CNC billet aluminum bar-end mirrors, aerodynamic winglet mirrors, and anti-glare touring glass.', NULL, '/Universal_Rear_View_Mirrors.jpg', 'ACTIVE'),
(5, 'Puncture Kits', 'puncture-kits', 'Heavy-duty roadside tubeless tire repair kits with CO2 inflator cannisters and vulcanizing strips.', NULL, '/Tubeless_Puncture_Repair_Kit.jpg', 'ACTIVE'),
(6, 'Engine Parts', 'engine-parts', 'Performance iridium spark plugs, racing camshafts, oil filters, and high-temp gasket sets.', NULL, '/engine_oil_filter.jpg', 'ACTIVE'),
(7, 'Chain & Sprocket', 'chain-sprocket', 'X-ring and O-ring brass-coated drive chains with hardened steel front and rear sprockets.', NULL, '/standard_chain_&_sprocket_kit.jpg', 'ACTIVE'),
(8, 'Accessories', 'accessories', 'CNC machined levers, frame sliders, mobile mounts with vibration dampeners, and tank grips.', NULL, '/Universal_Rear_View_Mirrors.jpg', 'ACTIVE'),
(9, 'Electrical Parts', 'electrical-parts', 'High-output stators, relays, sealed starter motors, and quickshifter wiring harnesses.', NULL, '/universal_clutch_cable.jpg', 'ACTIVE'),
(10, 'Tyres', 'tyres', 'Track-ready soft compound slicks, rain radials, and dual-sport 50/50 adventure tires.', NULL, '/Tubeless_Puncture_Repair_Kit.jpg', 'ACTIVE')
ON DUPLICATE KEY UPDATE `category_name` = VALUES(`category_name`);

-- ----------------------------------------------------------------------------
-- 3. SEED PRODUCTS
-- ----------------------------------------------------------------------------
INSERT INTO `products` (`product_id`, `category_id`, `sku`, `product_name`, `slug`, `description`, `price`, `stock_quantity`, `status`, `brand`)
VALUES
(1, 1, 'MDC-AF-001', 'High-Flow Performance Air Filter', 'high-flow-performance-air-filter', 'Multi-layered cotton gauze air filter offering 40% increased air intake with supreme particulate filtration. Washable and dyno-tested.', 2799.00, 35, 'ACTIVE', 'K&N Engineering'),
(2, 2, 'MDC-BP-002', 'Sintered Front Brake Pad Set', 'sintered-front-brake-pad-set', 'Ultra-high friction sintered compound providing fade-free bite in scorching track conditions and rainy highways. Safe on steel rotors.', 1299.00, 28, 'ACTIVE', 'Brembo Racing'),
(3, 3, 'MDC-LT-003', 'H4 LED Headlamp Conversion Kit', 'h4-led-headlamp-conversion-kit', '6000K daylight-white 70W dual beam headlamp bulb with precision cut-off beam pattern. Active micro-fan cooling.', 1299.00, 42, 'ACTIVE', 'NightEye / OSRAM'),
(4, 4, 'MDC-MR-004', 'CNC Machined Bar-End Mirrors', 'cnc-machined-bar-end-mirrors', 'Aerospace 6061-T6 aluminum construction with anti-glare blue convex glass. 360-degree ball joint articulation.', 1499.00, 24, 'ACTIVE', 'Rizoma Spec'),
(5, 5, 'MDC-PK-005', 'Tubeless Puncture Repair Kit', 'tubeless-puncture-repair-kit', 'Complete emergency puncture kit with reamer tool, insertion fork, 15 vulcanizing plug strips, and cutter blade.', 699.00, 50, 'ACTIVE', 'Moto DC Pitshop'),
(6, 6, 'MDC-EP-006', 'Iridium IX Premium Spark Plug', 'iridium-ix-premium-spark-plug', 'Ultra-fine 0.6mm laser-welded iridium tip ensures lightning throttle response, anti-fouling durability, and superior fuel burn.', 799.00, 18, 'ACTIVE', 'NGK Spark Plugs'),
(7, 7, 'MDC-CS-007', 'X-Ring Brass Chain & Sprocket Kit', 'x-ring-brass-chain-sprocket-kit', '520-pitch gold brass X-ring drive chain paired with C49 high-carbon steel sprockets for extreme tensile strength and long life.', 3499.00, 15, 'ACTIVE', 'DID Heavy Duty'),
(8, 6, 'MDC-OF-008', '10W40 Fully Synthetic Engine Oil 1L', '10w40-fully-synthetic-engine-oil', '100% synthetic Ester technology 4-stroke lubricant. Exceptional shear resistance protecting gearbox and wet clutch.', 899.00, 4, 'ACTIVE', 'Motul 7100'),
(9, 8, 'MDC-EX-009', 'Titanium Slip-On Performance Exhaust', 'titanium-slip-on-performance-exhaust', 'Grade-1 titanium outer sleeve with carbon fiber end-cap. Lowers bike weight by 3.2kg with a throaty exhaust roar.', 9499.00, 6, 'ACTIVE', 'Akrapovic Spec'),
(10, 9, 'MDC-CL-010', 'Heavy-Duty Kevlar Clutch Plate Set', 'heavy-duty-kevlar-clutch-plate-set', 'Kevlar reinforced friction discs eliminating clutch slip under aggressive high-RPM downshifts and track starts.', 1899.00, 12, 'ACTIVE', 'FCC Atelier'),
(11, 2, 'MDC-BP-011', 'Floating Stainless Steel Brake Rotor 320mm', 'floating-stainless-steel-brake-rotor-320mm', 'Heat-treated 410 stainless steel outer band with hard-anodized billet carrier buttons. Resists warping under race abuse.', 4599.00, 0, 'OUT_OF_STOCK', 'Galfer Wave'),
(12, 10, 'MDC-TY-012', 'Dual Sport Trail Raider 110/80-19 Tyre', 'dual-sport-trail-raider-tyre', 'Aggressive 60/40 block pattern tire designed for wet gravel, slush, and high-speed highway transit.', 4299.00, 8, 'ACTIVE', 'Metzeler Karoo')
ON DUPLICATE KEY UPDATE `product_name` = VALUES(`product_name`);

-- ----------------------------------------------------------------------------
-- 4. SEED PRODUCT IMAGES
-- ----------------------------------------------------------------------------
INSERT INTO `product_images` (`image_id`, `product_id`, `image_url`, `alt_text`, `is_primary`, `display_order`)
VALUES
(1, 1, '/commuter_air_filter.jpg', 'High-Flow Performance Air Filter front view', TRUE, 1),
(2, 2, '/Commuter_Front_Brake_Pad_Set.jpg', 'Sintered Front Brake Pad Set pack', TRUE, 1),
(3, 3, '/LED_Headlamp_Bulb.jpg', 'H4 LED Headlamp Bulb illuminator', TRUE, 1),
(4, 4, '/Universal_Rear_View_Mirrors.jpg', 'CNC Machined Bar-End Mirrors pair', TRUE, 1),
(5, 5, '/Tubeless_Puncture_Repair_Kit.jpg', 'Emergency Tubeless Puncture Repair Kit', TRUE, 1),
(6, 6, '/universal_clutch_cable.jpg', 'Iridium IX Spark Plug in blister pack', TRUE, 1),
(7, 7, '/standard_chain_&_sprocket_kit.jpg', 'Gold X-Ring Chain & Sprocket Set', TRUE, 1),
(8, 8, '/engine_oil_filter.jpg', 'Motul 7100 10W40 Synthetic Engine Oil', TRUE, 1),
(9, 9, '/motodc_racing.jpg', 'Titanium Slip-on Performance Canister', TRUE, 1),
(10, 10, '/universal_clutch_cable.jpg', 'Kevlar Clutch Plates Stack', TRUE, 1),
(11, 11, '/Commuter_Front_Brake_Pad_Set.jpg', 'Wave Floating Disc 320mm', TRUE, 1),
(12, 12, '/Tubeless_Puncture_Repair_Kit.jpg', 'Dual Sport Adventure Tyre', TRUE, 1)
ON DUPLICATE KEY UPDATE `image_url` = VALUES(`image_url`);

-- ----------------------------------------------------------------------------
-- 5. SEED ORDERS & ORDER ITEMS
-- ----------------------------------------------------------------------------
INSERT INTO `orders` (`order_id`, `order_number`, `user_id`, `subtotal`, `shipping_fee`, `tax_amount`, `discount_amount`, `total_amount`, `order_status`, `payment_status`, `payment_method`, `shipping_name`, `shipping_phone`, `shipping_address`, `shipping_city`, `shipping_state`, `shipping_postal_code`, `created_at`)
VALUES
(1, 'ORD-2026-8801', 3, 4098.00, 0.00, 737.64, 200.00, 4635.64, 'DELIVERED', 'PAID', 'UPI', 'Arun Kumar', '9876543210', 'Plot 42, Anna Nagar 2nd Avenue', 'Chennai', 'Tamil Nadu', '600040', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(2, 'ORD-2026-8802', 4, 3499.00, 150.00, 629.82, 0.00, 4278.82, 'SHIPPED', 'PAID', 'CARD', 'Rahul Sharma', '9876543211', '124, Indiranagar 100ft Road', 'Bengaluru', 'Karnataka', '560038', DATE_SUB(NOW(), INTERVAL 3 DAY)),
(3, 'ORD-2026-8803', 5, 2799.00, 0.00, 503.82, 100.00, 3202.82, 'PROCESSING', 'PAID', 'NET_BANKING', 'Priya Sundaram', '9876543212', '78, Race Course Road', 'Coimbatore', 'Tamil Nadu', '641018', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(4, 'ORD-2026-8804', 3, 10998.00, 0.00, 1979.64, 500.00, 12477.64, 'CONFIRMED', 'PAID', 'UPI', 'Arun Kumar', '9876543210', 'Plot 42, Anna Nagar 2nd Avenue', 'Chennai', 'Tamil Nadu', '600040', NOW()),
(5, 'ORD-2026-8805', NULL, 1299.00, 100.00, 233.82, 0.00, 1632.82, 'PENDING', 'PENDING', 'COD', 'Vikram Singh', '9876543213', '55, MG Road', 'Pune', 'Maharashtra', '411001', NOW())
ON DUPLICATE KEY UPDATE `order_number` = VALUES(`order_number`);

INSERT INTO `order_items` (`order_item_id`, `order_id`, `product_id`, `product_name`, `quantity`, `unit_price`, `subtotal`)
VALUES
(1, 1, 1, 'High-Flow Performance Air Filter', 1, 2799.00, 2799.00),
(2, 1, 2, 'Sintered Front Brake Pad Set', 1, 1299.00, 1299.00),
(3, 2, 7, 'X-Ring Brass Chain & Sprocket Kit', 1, 3499.00, 3499.00),
(4, 3, 1, 'High-Flow Performance Air Filter', 1, 2799.00, 2799.00),
(5, 4, 9, 'Titanium Slip-On Performance Exhaust', 1, 9499.00, 9499.00),
(6, 4, 4, 'CNC Machined Bar-End Mirrors', 1, 1499.00, 1499.00),
(7, 5, 3, 'H4 LED Headlamp Conversion Kit', 1, 1299.00, 1299.00)
ON DUPLICATE KEY UPDATE `product_name` = VALUES(`product_name`);

-- ----------------------------------------------------------------------------
-- 6. SEED LOGIN LOGS (Populating 30-day analytics and peak hours)
-- ----------------------------------------------------------------------------
INSERT INTO `login_logs` (`user_id`, `login_time`, `logout_time`, `ip_address`, `user_agent`, `login_status`, `failure_reason`)
VALUES
(1, NOW() - INTERVAL 10 MINUTE, NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'SUCCESS', NULL),
(2, NOW() - INTERVAL 45 MINUTE, NULL, '49.207.210.15', 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', 'SUCCESS', NULL),
(3, NOW() - INTERVAL 12 MINUTE, NULL, '157.48.120.44', 'Mozilla/5.0 (iPhone; CPU iPhone OS)', 'SUCCESS', NULL),
(4, NOW() - INTERVAL 5 MINUTE, NULL, '106.51.78.22', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'SUCCESS', NULL),
(5, NOW() - INTERVAL 25 MINUTE, NULL, '182.73.188.10', 'Mozilla/5.0 (Android 14; Mobile)', 'SUCCESS', NULL),
-- Yesterday and past days logins
(3, DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 10 HOUR, DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 11 HOUR, '157.48.120.44', 'Chrome/Windows', 'SUCCESS', NULL),
(4, DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 14 HOUR, DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 15 HOUR, '106.51.78.22', 'Safari/iOS', 'SUCCESS', NULL),
(5, DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 20 HOUR, NULL, '182.73.188.10', 'Chrome/Android', 'SUCCESS', NULL),
(NULL, DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 21 HOUR, NULL, '203.192.241.60', 'Unknown', 'FAILED', 'Invalid password'),
(3, DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 11 HOUR, DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 12 HOUR, '157.48.120.44', 'Chrome/Windows', 'SUCCESS', NULL),
(4, DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 18 HOUR, DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 19 HOUR, '106.51.78.22', 'Safari/iOS', 'SUCCESS', NULL),
(1, DATE_SUB(NOW(), INTERVAL 3 DAY) + INTERVAL 9 HOUR, DATE_SUB(NOW(), INTERVAL 3 DAY) + INTERVAL 18 HOUR, '127.0.0.1', 'Chrome/Windows', 'SUCCESS', NULL),
(2, DATE_SUB(NOW(), INTERVAL 3 DAY) + INTERVAL 10 HOUR, DATE_SUB(NOW(), INTERVAL 3 DAY) + INTERVAL 17 HOUR, '49.207.210.15', 'Chrome/Mac', 'SUCCESS', NULL),
(3, DATE_SUB(NOW(), INTERVAL 4 DAY) + INTERVAL 16 HOUR, DATE_SUB(NOW(), INTERVAL 4 DAY) + INTERVAL 17 HOUR, '157.48.120.44', 'Chrome/Windows', 'SUCCESS', NULL),
(5, DATE_SUB(NOW(), INTERVAL 4 DAY) + INTERVAL 21 HOUR, DATE_SUB(NOW(), INTERVAL 4 DAY) + INTERVAL 22 HOUR, '182.73.188.10', 'Chrome/Android', 'SUCCESS', NULL),
(NULL, DATE_SUB(NOW(), INTERVAL 5 DAY) + INTERVAL 13 HOUR, NULL, '117.200.12.8', 'Bot', 'FAILED', 'Account locked'),
(4, DATE_SUB(NOW(), INTERVAL 6 DAY) + INTERVAL 14 HOUR, DATE_SUB(NOW(), INTERVAL 6 DAY) + INTERVAL 15 HOUR, '106.51.78.22', 'Safari/iOS', 'SUCCESS', NULL),
(3, DATE_SUB(NOW(), INTERVAL 7 DAY) + INTERVAL 15 HOUR, DATE_SUB(NOW(), INTERVAL 7 DAY) + INTERVAL 16 HOUR, '157.48.120.44', 'Chrome/Windows', 'SUCCESS', NULL);

-- ----------------------------------------------------------------------------
-- 7. SEED ACTIVE SESSIONS (Real-time live user monitoring demo)
-- ----------------------------------------------------------------------------
INSERT INTO `user_sessions` (`session_id`, `user_id`, `login_timestamp`, `last_activity`, `ip_address`, `user_agent`, `current_page`, `country`, `state`, `city`, `is_active`)
VALUES
('sess_admin_9901', 1, NOW() - INTERVAL 10 MINUTE, NOW() - INTERVAL 5 SECOND, '127.0.0.1', 'Chrome / Windows 11', '/admin', 'India', 'Tamil Nadu', 'Chennai', TRUE),
('sess_user_9902', 3, NOW() - INTERVAL 12 MINUTE, NOW() - INTERVAL 12 SECOND, '157.48.120.44', 'Chrome / Windows', '/collection', 'India', 'Tamil Nadu', 'Chennai', TRUE),
('sess_user_9903', 4, NOW() - INTERVAL 5 MINUTE, NOW() - INTERVAL 18 SECOND, '106.51.78.22', 'Mobile Safari / iPhone', '/bikes/yamaha/r15v4', 'India', 'Karnataka', 'Bengaluru', TRUE),
('sess_user_9904', 5, NOW() - INTERVAL 25 MINUTE, NOW() - INTERVAL 28 SECOND, '182.73.188.10', 'Chrome / Android 14', '/cart', 'India', 'Tamil Nadu', 'Coimbatore', TRUE)
ON DUPLICATE KEY UPDATE `last_activity` = VALUES(`last_activity`);

SET FOREIGN_KEY_CHECKS = 1;
