import fs from 'fs';
import path from 'path';

const productsPath = path.resolve('./src/data/products.json');
const publicDir = path.resolve('./public');
const products = JSON.parse(fs.readFileSync(productsPath, 'utf8'));

const missing = [];
for (const p of products) {
  const rel = (p.image || '').replace(/^\//, '');
  const filePath = path.join(publicDir, rel);
  if (!rel || !fs.existsSync(filePath)) {
    missing.push({ name: p.name, category: p.category, image: p.image });
  }
}

console.log(`Toplam ürün: ${products.length}`);
console.log(`Eksik görsel sayısı: ${missing.length}`);
if (missing.length) {
  console.log('\nEksik görseller:');
  for (const m of missing.slice(0, 50)) {
    console.log(`- [${m.category}] ${m.name} -> ${m.image}`);
  }
}
