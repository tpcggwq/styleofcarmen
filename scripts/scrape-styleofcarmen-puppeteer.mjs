import fs from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer';

const SOURCES = [
  { url: 'https://www.styleofcarmen.com/bayan-bileklik', key: 'bayan-bileklik' },
  { url: 'https://www.styleofcarmen.com/kolye', key: 'bayan-kolye' },
  { url: 'https://www.styleofcarmen.com/bayan-yuzuk-ve-kombinler', key: 'bayan-yuzuk-kombin' },
  { url: 'https://www.styleofcarmen.com/kupe', key: 'bayan-kupe' },
  { url: 'https://www.styleofcarmen.com/erkek-bileklik', key: 'erkek-bileklik' },
  { url: 'https://www.styleofcarmen.com/erkek-yuzuk', key: 'erkek-yuzuk' },
  { url: 'https://www.styleofcarmen.com/erkek-kolye', key: 'erkek-kolye' },
  { url: 'https://www.styleofcarmen.com/erkek-kupe', key: 'erkek-kupe' },
  { url: 'https://www.styleofcarmen.com/new-collection', key: 'new-collection' },
  { url: 'https://www.styleofcarmen.com/altin-kaplama-vip', key: 'altin-kaplama-vip' },
];

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function scrapeCategory(page, { url, key }) {
  const results = [];
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await sleep(3000); // Wait for dynamic content
  
  // Take a screenshot for debugging
  await page.screenshot({ path: `debug-${key}.png` });
  
  // Try to find products using more specific selectors
  const items = await page.evaluate(() => {
    const products = [];
    
    // Look for product containers more specifically
    const productContainers = document.querySelectorAll('.product, .urun, .product-item, .productbox, .item, .card, [class*="product"], [class*="urun"], .col-lg-3, .col-md-4, .col-sm-6');
    
    productContainers.forEach((container) => {
      // Skip if this container is too small (likely not a product)
      if (container.offsetWidth < 200 || container.offsetHeight < 200) return;
      
      // Look for product name
      const nameSelectors = [
        '.product-name', '.urun-adi', '.title', 'h3', 'h2', 'h4',
        '[class*="name"]', '[class*="title"]', '.product-title',
        'a[href*="urun"]', 'a[href*="product"]'
      ];
      
      let nameEl = null;
      for (const selector of nameSelectors) {
        nameEl = container.querySelector(selector);
        if (nameEl && nameEl.textContent.trim().length > 10) break;
      }
      
      // Look for price
      const priceSelectors = [
        '.price', '.product-price', '.fiyat', '.pricenew', '.urun-fiyat',
        '[class*="price"]', '[class*="fiyat"]', '.product-cost'
      ];
      
      let priceEl = null;
      for (const selector of priceSelectors) {
        priceEl = container.querySelector(selector);
        if (priceEl && /tl|₺|\d/.test(priceEl.textContent)) break;
      }
      
      // Look for image
      const imgEl = container.querySelector('img');
      
      if (nameEl && priceEl && imgEl) {
        const name = nameEl.textContent.trim();
        const price = priceEl.textContent.trim();
        const image = imgEl.getAttribute('data-src') || imgEl.getAttribute('src') || imgEl.getAttribute('data-original');
        
        // Validate that this looks like a real product
        if (name.length > 10 && name.length < 200 && 
            /tl|₺|\d/.test(price) && 
            image && 
            !image.includes('default-loader') &&
            !name.toLowerCase().includes('style of carmen') &&
            !name.toLowerCase().includes('whatsapp') &&
            !name.toLowerCase().includes('sepet') &&
            !name.toLowerCase().includes('iletişim') &&
            !name.toLowerCase().includes('blog') &&
            !name.toLowerCase().includes('giriş') &&
            !name.toLowerCase().includes('sipariş')) {
          
          products.push({ name, price, image });
        }
      }
    });
    
    return products;
  });
  
  console.log(`Found ${items.length} valid products on ${url}`);
  
  // Only add products that are unique to this category
  const seenNames = new Set();
  for (const it of items) {
    if (!seenNames.has(it.name)) {
      seenNames.add(it.name);
      results.push({
        id: Buffer.from(`${key}:${it.name}`).toString('base64').slice(0, 16),
        name: it.name,
        price: it.price,
        image: it.image,
        category: key, // Use the specific category key
        description: it.name,
        details: { material: '-', gemstone: '-', size: 'Standart', craftsmanship: '-' },
        gallery: [],
      });
    }
  }
  
  return results;
}

async function main() {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36');
  await page.setViewport({ width: 1920, height: 1080 });
  const all = [];
  
  for (const src of SOURCES) {
    try {
      const items = await scrapeCategory(page, src);
      console.log(`Scraped ${items.length} unique items from ${src.url} for category ${src.key}`);
      all.push(...items);
    } catch (e) {
      console.warn('Failed source', src.url, e?.message || e);
    }
  }
  
  await browser.close();
  
  // Final deduplication across all categories
  const seen = new Set();
  const deduped = all.filter((p) => {
    const k = `${p.category}|${p.name}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  
  const outDir = path.join(process.cwd(), 'src', 'data');
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, 'products.json');
  await fs.writeFile(outPath, JSON.stringify(deduped, null, 2), 'utf8');
  console.log(`Saved ${deduped.length} unique products to ${outPath}`);
  
  // Print category distribution
  const categoryCounts = {};
  deduped.forEach(p => {
    categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
  });
  console.log('Category distribution:', categoryCounts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});


