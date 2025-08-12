import fs from 'node:fs/promises';
import path from 'node:path';
import https from 'node:https';
import * as cheerio from 'cheerio';

const BASE = 'https://www.styleofcarmen.com/';

const CATEGORY_SOURCES = [
  { 
    url: 'https://www.styleofcarmen.com/bayan-bileklik', 
    key: 'bayan-bileklik',
    pages: ['', '/sayfa/4', '/sayfa/5', '/sayfa/6', '/sayfa/7']
  },
  { 
    url: 'https://www.styleofcarmen.com/kolye', 
    key: 'bayan-kolye',
    pages: ['', '/sayfa/2', '/sayfa/3', '/sayfa/4', '/sayfa/5', '/sayfa/6', '/sayfa/7', '/sayfa/8', '/sayfa/9']
  },
  { 
    url: 'https://www.styleofcarmen.com/bayan-yuzuk-ve-kombinler', 
    key: 'bayan-yuzuk-kombin',
    pages: ['', '/sayfa/2', '/sayfa/3', '/sayfa/4', '/sayfa/5', '/sayfa/6']
  },
  { 
    url: 'https://www.styleofcarmen.com/kupe', 
    key: 'bayan-kupe',
    pages: ['', '/sayfa/2', '/sayfa/3', '/sayfa/4', '/sayfa/5', '/sayfa/6', '/sayfa/7', '/sayfa/8', '/sayfa/9', '/sayfa/10', '/sayfa/11']
  },
  { 
    url: 'https://www.styleofcarmen.com/erkek-bileklik', 
    key: 'erkek-bileklik',
    pages: ['']
  },
  { 
    url: 'https://www.styleofcarmen.com/erkek-yuzuk', 
    key: 'erkek-yuzuk',
    pages: ['']
  },
  { 
    url: 'https://www.styleofcarmen.com/erkek-kolye', 
    key: 'erkek-kolye',
    pages: ['']
  },
  { 
    url: 'https://www.styleofcarmen.com/erkek-kupe', 
    key: 'erkek-kupe',
    pages: ['']
  },
  { 
    url: 'https://www.styleofcarmen.com/new-collection', 
    key: 'new-collection',
    pages: ['', '/sayfa/2', '/sayfa/3']
  },
  { 
    url: 'https://www.styleofcarmen.com/altin-kaplama-vip', 
    key: 'altin-kaplama-vip',
    pages: ['']
  },
];

async function fetchText(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
  });
}

function absolutize(src) {
  if (!src) return '';
  try {
    return src.startsWith('http') ? src : new URL(src, BASE).toString();
  } catch {
    return src;
  }
}

async function extractProductsFromHtml(html, categoryKey, pageNumber, pageUrl) {
  const $ = cheerio.load(html);
  const products = [];
  
  // productBox class'ındaki ürünleri bul
  const candidates = $('.productBox');
  
  console.log(`Found ${candidates.length} productBox containers`);
  
  for (const el of candidates) {
    try {
      // Ürün adını bul - a tag'ındaki title attribute'dan
      const name = $(el).find('a').attr('title') || $(el).find('a').attr('alt') || '';
      
      // Fiyatı bul - text içinde TL olan kısmı bul
      const allText = $(el).text();
      const priceMatch = allText.match(/(\d+[.,]\d+)\s*TL/);
      const price = priceMatch ? priceMatch[1] + ' TL' : '';
      
      // Ürün linkini bul
      const productUrl = $(el).find('a').attr('href') || '';
      
      if (!name || name.length < 3) continue;
      
      // Ürün sayfasından gerçek resmi al
      let realImage = '';
      if (productUrl) {
        try {
          console.log(`Fetching image for: ${name}`);
          const productHtml = await fetchText(productUrl);
          const product$ = cheerio.load(productHtml);
          
          // Tüm img tag'larını bul
          const allImages = product$('img').map((_, img) => product$(img).attr('src')).get();
          
          // Gerçek ürün resimlerini bul - uploads/urunler/ klasöründeki resimleri seç
          const urunImages = allImages.filter(img => 
            img && 
            img.includes('/uploads/urunler/') && 
            !img.includes('default-urun.png') &&
            !img.includes('logo2.png')
          );
          
          if (urunImages.length > 0) {
            realImage = urunImages[0]; // İlk ürün resmini al
          } else {
            // Alternatif olarak meta og:image'dan al
            realImage = product$('meta[property="og:image"]').attr('content') || '';
          }
          
          if (realImage && !realImage.startsWith('http')) {
            realImage = new URL(realImage, BASE).toString();
          }
          
          console.log(`Image found: ${realImage}`);
          
          // Rate limiting - her ürün arasında biraz bekle
          await new Promise(resolve => setTimeout(resolve, 500));
          
        } catch (e) {
          console.error(`Error fetching image for ${name}:`, e.message);
        }
      }
      
      console.log(`Product found: ${name} - ${price} - ${realImage || 'No image'}`);
      
      products.push({
        id: Buffer.from(`${categoryKey}:${name}`).toString('base64').slice(0, 16),
        name,
        price,
        image: realImage || productUrl, // Gerçek resim yoksa ürün linkini kullan
        category: categoryKey,
        page: typeof pageNumber === 'number' ? pageNumber : undefined,
        sourceUrl: productUrl || pageUrl,
        description: name,
        details: { material: '-', gemstone: '-', size: 'Standart', craftsmanship: '-' },
        gallery: [],
      });
    } catch (e) {
      console.error('Error processing product element:', e.message);
    }
  }
  
  return products;
}

function extractPaginationLinks(html, baseUrl) {
  const $ = cheerio.load(html);
  const links = new Set([baseUrl]);
  $('a').each((_, a) => {
    const href = $(a).attr('href') || '';
    if (!href) return;
    const abs = href.startsWith('http') ? href : new URL(href, baseUrl).toString();
    if (abs.startsWith(baseUrl)) links.add(abs);
  });
  return Array.from(links);
}

async function scrapeCategory({ url, key, pages }) {
  const all = [];
  
  for (const page of pages) {
    try {
      const pageUrl = page ? `${url}${page}` : url;
      console.log(`Scraping: ${pageUrl}`);
      
      const html = await fetchText(pageUrl);
      // Sayfa numarasını çıkar ("/sayfa/X") -> X, yoksa 1
      let pageNumber = 1;
      const m = pageUrl.match(/\/sayfa\/(\d+)/);
      if (m) pageNumber = parseInt(m[1], 10);

      const items = await extractProductsFromHtml(html, key, pageNumber, pageUrl);
      
      // Stok kontrolü ekle
      const itemsWithStock = items.map(item => {
        // Eğer ürün adında "stokta yok" veya benzeri kelimeler varsa
        const isOutOfStock = /stokta\s*yok|tükendi|out\s*of\s*stock|sold\s*out/i.test(item.name);
        return {
          ...item,
          outOfStock: isOutOfStock,
          stockStatus: isOutOfStock ? 'Stokta Yok' : 'Stokta'
        };
      });
      
      all.push(...itemsWithStock);
      
      // Rate limiting - her sayfa arasında biraz bekle
      if (pages.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
    } catch (e) {
      console.error(`Error scraping ${url}${page}:`, e.message);
    }
  }
  
  return all;
}

async function main() {
  const outDir = path.join(process.cwd(), 'src', 'data');
  await fs.mkdir(outDir, { recursive: true });
  const results = [];
  for (const src of CATEGORY_SOURCES) {
    try {
      const items = await scrapeCategory(src);
      console.log(`Scraped ${items.length} items from ${src.url}`);
      results.push(...items);
    } catch (e) {
      console.warn(`Failed to scrape ${src.url}:`, e?.message || e);
    }
  }
  // de-duplicate by (name + category)
  const keySet = new Set();
  const deduped = results.filter((p) => {
    const k = `${p.category}|${p.name}`;
    if (keySet.has(k)) return false;
    keySet.add(k);
    return true;
  });
  const outPath = path.join(outDir, 'products.json');
  await fs.writeFile(outPath, JSON.stringify(deduped, null, 2), 'utf8');
  console.log(`Saved ${deduped.length} products to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});


