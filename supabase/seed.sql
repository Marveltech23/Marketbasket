-- ==========================================================
-- MarketBasket Abuja — Initial Foodstuff Database Seed Data
-- ==========================================================

-- 1. SEED CATEGORIES
INSERT INTO public.categories (id, name, slug, description, image, item_count) VALUES
('rice-grains', 'Rice, Beans & Grains', 'rice-grains', 'Cleaned local rice, brown beans, sweet corn & sorghum from Benue & Kano', 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80', 8),
('garri-swallow', 'Garri & Swallow', 'garri-swallow', 'Yellow and white garri, poundo yam flour, elubo, and cassava fufu', 'https://images.unsplash.com/photo-1627483262268-9c2b5b2834b5?auto=format&fit=crop&w=800&q=80', 6),
('yam-potatoes', 'Yam & Potatoes', 'yam-potatoes', 'Fresh Benue & Abuja yams, sweet potatoes, and Jos Irish potatoes', 'https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=800&q=80', 5),
('fresh-vegetables', 'Fresh Vegetables', 'fresh-vegetables', 'Hand-picked Ugwu, bitterleaf, waterleaf, scent leaf and spinach', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80', 7),
('tomatoes-peppers', 'Tomatoes & Peppers', 'tomatoes-peppers', 'Fresh Jos tomatoes, fiery Ata Rodo, Tatase, Shombo and blend baskets', 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80', 6),
('onions-seasonings', 'Onions & Seasonings', 'onions-seasonings', 'Aliero dry red onions, Cameroon pepper, locust beans (Iru), ginger & garlic', 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=800&q=80', 8),
('palm-oil-vegetable-oil', 'Palm Oil & Vegetable Oil', 'palm-oil-vegetable-oil', 'Unadulterated Nsukka red palm oil, pure groundnut and soya vegetable oil', 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80', 4),
('dried-fish-seafood', 'Dried Fish & Seafood', 'dried-fish-seafood', 'Calabar crayfish, Mangala smoked fish, catfish, and original Stockfish', 'https://images.unsplash.com/photo-1534483509719-3feaee7c30da?auto=format&fit=crop&w=800&q=80', 6),
('meat-poultry', 'Meat & Poultry (Subject to Market)', 'meat-poultry', 'Sourced early morning from certified slaughterhouses and butcher markets', 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=800&q=80', 3),
('nuts-other', 'Nuts & Soup Thickener', 'nuts-other', 'Hand-picked Egusi seeds, Ogbono (dika nut), Groundnuts, and achi', 'https://images.unsplash.com/photo-1508737804141-4c3b688e2546?auto=format&fit=crop&w=800&q=80', 5)
ON CONFLICT (id) DO NOTHING;

-- 2. SEED POPULAR PRODUCTS
INSERT INTO public.products (id, name, local_name, category_id, description, storage_tips, sourcing_origin, image, is_popular, is_seasonal, in_stock, last_price_updated) VALUES
('prod-yam-benue', 'Benue Sweet White Yam', 'Ji Gwari / Benue Yam', 'yam-potatoes', 'Firm, dry and naturally sweet old-crop white yams sourced directly from Benue farmers at Utako Market. Excellent for smooth pounded yam or crispy boiled yam with egg sauce.', 'Store in a cool, airy, dry basket away from direct sunlight and damp floors.', 'Utako Market, Abuja (Sourced from Zaki Biam, Benue State)', 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-garri-yellow', 'Yellow Garri (Ijebu & Edo Palm Style)', 'Yellow Garri', 'garri-swallow', 'Crisp, sour, oil-infused yellow garri. Well-fried and thoroughly dried without moisture or sand. Ideal for heavy eba swallow or refreshing cold soak with roasted groundnuts.', 'Keep tightly sealed in an airtight plastic drum or bucket.', 'Wuse Market, Abuja', 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-garri-white', 'Fine White Garri (Ijebu Style)', 'Ijebu White Garri', 'garri-swallow', 'Fine-grained, delightfully sharp and tangy Ijebu-style white garri. Sifted clean without chaff. Perfect for quick drinking or light eba.', 'Keep in dry container with tight lid.', 'Wuse Market, Abuja', 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80', false, false, true, now()),
('prod-rice-local-stonefree', 'Stone-Free Nigerian Rice (Abakaliki Standard)', 'Local Rice', 'rice-grains', 'Double de-stoned Nigerian long-grain rice. Clean, aromatic, high swelling capacity, and free from chaff or sand particles.', 'Store in dry pantry. Place bay leaves or dried pepper in bag to repel weevils.', 'Dutse Market & Direct Millers, Abuja', 'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-beans-honey-oloyin', 'Sweet Honey Beans (Oloyin)', 'Ewa Oloyin', 'rice-grains', 'Naturally sweet, fast-cooking brown honey beans. Carefully hand-picked to remove stones, dirt, and damaged grains.', 'Store in tightly sealed airtight containers.', 'Wuse Market, Abuja', 'https://images.unsplash.com/photo-1515543237350-b3eea1ec8082?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-fresh-tomatoes-jos', 'Fresh Firm Jos Tomatoes', 'Jos Tomatoes', 'tomatoes-peppers', 'Crisp, thick-fleshed round tomatoes harvested from Jos farms. Free from rot or sour water. Picked firm so they stay fresh in your kitchen for over a week.', 'Spread out on open tray in well-ventilated room or blend and freeze.', 'Utako Market Produce Trucks, Abuja', 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-red-onions-aliero', 'Aliero Dry Red Onions', 'Albasa', 'onions-seasonings', 'Strong, dry, pungent purple-red onions from Kebbi State. Firm bulbs with tight papery skins that last for weeks without sprouting or rotting.', 'Store in open mesh bags or ventilated baskets.', 'Utako Market Night Wholesalers, Abuja', 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-palm-oil-nsukka', 'Pure Unadulterated Nsukka Palm Oil', 'Mmanụ Nri / Epo Pupa', 'palm-oil-vegetable-oil', 'Thick, rich, aromatic virgin red palm oil pressed from fresh oil palm fruit in Enugu State. Zero artificial colouring, zero paraffin wax, zero foul odor.', 'Store at room temperature in dark cabinet.', 'Direct Nsukka Traders, Garki Market, Abuja', 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-ground-crayfish-calabar', 'Sun-Dried Calabar Oron Crayfish', 'Eja Oron / Crayfish', 'dried-fish-seafood', 'Crunchy, sweet-scented whole sun-dried sea crayfish from Oron waterways. Clean, orange-red hue, sand-free, and full of rich natural umami for soups and stews.', 'Refrigerate or keep in airtight tin container.', 'Wuse Market Seafood Wing, Abuja', 'https://images.unsplash.com/photo-1534483509719-3feaee7c30da?auto=format&fit=crop&w=800&q=80', true, false, true, now()),
('prod-mangala-smoked-fish', 'Dried Mangala River Smoked Fish', 'Mangala / Smoked Catfish', 'dried-fish-seafood', 'Hardwood-smoked sweetwater river fish from Lake Chad basin. Dry, golden-brown skin, bug-free, imparting deep smokiness to bitterleaf, egusi or afang soups.', 'Store in dry airy spot; wrap in clean brown paper.', 'Dei-Dei Market Wholesale Depots, Abuja', 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=800&q=80', true, false, true, now())
ON CONFLICT (id) DO NOTHING;

-- 3. SEED PRODUCT VARIANTS (Explicit units and pricing)
INSERT INTO public.product_variants (id, product_id, name, unit, unit_amount, price, market_purchase_est_cost, in_stock) VALUES
('v-yam-1', 'prod-yam-benue', '1 Large Tuber (Approx. 2.5kg)', 'tuber', 1, 3500, 2700, true),
('v-yam-3', 'prod-yam-benue', 'Set of 3 Selected Large Tubers', 'pieces', 3, 10000, 7800, true),
('v-yam-5', 'prod-yam-benue', 'Bundle of 5 Tubers (Family Size)', 'pieces', 5, 16200, 12500, true),
('v-gy-paint', 'prod-garri-yellow', '1 Paint Bucket (Approx. 3.8kg)', 'paint bucket', 1, 4200, 3300, true),
('v-gy-derica', 'prod-garri-yellow', '1 Derica Tin', 'derica', 1, 1200, 900, true),
('v-gy-bag-25', 'prod-garri-yellow', '25kg Half Bag', 'bag', 25, 27500, 22000, true),
('v-gw-paint', 'prod-garri-white', '1 Paint Bucket (Approx. 4kg)', 'paint bucket', 1, 4500, 3500, true),
('v-gw-derica', 'prod-garri-white', '1 Derica Tin', 'derica', 1, 1300, 950, true),
('v-rice-paint', 'prod-rice-local-stonefree', '1 Paint Bucket (Approx. 4kg)', 'paint bucket', 1, 6800, 5500, true),
('v-rice-derica', 'prod-rice-local-stonefree', '1 Derica Tin (Approx. 850g)', 'derica', 1, 1950, 1550, true),
('v-rice-25kg', 'prod-rice-local-stonefree', '25kg Cleaned Bag', 'bag', 25, 42000, 35500, true),
('v-rice-50kg', 'prod-rice-local-stonefree', '50kg Full Sourced Bag', 'bag', 50, 82000, 71000, true),
('v-beans-paint', 'prod-beans-honey-oloyin', '1 Paint Bucket (Approx. 4.2kg)', 'paint bucket', 1, 7800, 6300, true),
('v-beans-derica', 'prod-beans-honey-oloyin', '1 Derica Tin', 'derica', 1, 2100, 1650, true),
('v-beans-25kg', 'prod-beans-honey-oloyin', '25kg Half Bag', 'bag', 25, 47000, 39000, true),
('v-tom-basket-small', 'prod-fresh-tomatoes-jos', 'Small Market Basket (Approx. 3kg)', 'basket', 1, 3500, 2600, true),
('v-tom-paint', 'prod-fresh-tomatoes-jos', '1 Paint Bucket Filled', 'paint bucket', 1, 5200, 4000, true),
('v-tom-crate', 'prod-fresh-tomatoes-jos', 'Full Wooden Crate (Approx. 20kg)', 'pack', 1, 24000, 19000, true),
('v-onion-small-basket', 'prod-red-onions-aliero', 'Small Market Heap / Basket', 'basket', 1, 3000, 2200, true),
('v-onion-paint', 'prod-red-onions-aliero', '1 Paint Bucket Overflowing', 'paint bucket', 1, 5800, 4500, true),
('v-oil-2l', 'prod-palm-oil-nsukka', '2 Litre Keg (Sealed Clean Bottle)', 'litre', 2, 4800, 3800, true),
('v-oil-5l', 'prod-palm-oil-nsukka', '5 Litre Traditional Yellow Jerrycan', 'keg', 5, 11500, 9200, true),
('v-cray-paint', 'prod-ground-crayfish-calabar', '1 Paint Bucket Whole Uncrushed', 'paint bucket', 1, 8500, 6800, true),
('v-cray-derica', 'prod-ground-crayfish-calabar', '1 Derica Tin Whole', 'derica', 1, 2400, 1900, true),
('v-fish-medium-pack', 'prod-mangala-smoked-fish', 'Bundle of 4 Large Smoked Mangala Fishes', 'pack', 1, 9500, 7500, true),
('v-fish-big-basket', 'prod-mangala-smoked-fish', 'Whole Smoked Market Basket (Approx. 12-14 Fishes)', 'basket', 1, 26000, 21000, true)
ON CONFLICT (id) DO NOTHING;
