import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import https from 'https';
import http from 'http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read the products data
const productsPath = path.join(__dirname, '../src/data/products.json');
const imagesDir = path.join(__dirname, '../public/images/products');

async function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https:') ? https : http;
    
    const file = createWriteStream(filepath);
    
    protocol.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${url}: ${response.statusCode}`));
        return;
      }
      
      response.pipe(file);
      
      file.on('finish', () => {
        file.close();
        resolve();
      });
      
      file.on('error', (err) => {
        fs.unlink(filepath).catch(() => {}); // Delete the file if there was an error
        reject(err);
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

async function sanitizeFilename(filename) {
  return filename
    .replace(/[^a-zA-Z0-9-_.]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

async function main() {
  try {
    // Create images directory
    await fs.mkdir(imagesDir, { recursive: true });
    
    // Read products data
    const productsData = JSON.parse(await fs.readFile(productsPath, 'utf8'));
    
    console.log(`Found ${productsData.length} products to download images for...`);
    
    let downloadedCount = 0;
    let failedCount = 0;
    
    for (const product of productsData) {
      if (!product.image || product.image.includes('default-loader')) {
        console.log(`Skipping product ${product.name} - no valid image URL`);
        continue;
      }
      
      try {
        // Create filename from product name and category
        const filename = await sanitizeFilename(`${product.category}_${product.name}.jpg`);
        const filepath = path.join(imagesDir, filename);
        
        // Check if file already exists
        try {
          await fs.access(filepath);
          console.log(`Image already exists: ${filename}`);
          downloadedCount++;
          continue;
        } catch {
          // File doesn't exist, download it
        }
        
        console.log(`Downloading: ${product.name}`);
        await downloadImage(product.image, filepath);
        
        // Update the product data to use local image path
        product.image = `/images/products/${filename}`;
        
        downloadedCount++;
        console.log(`✓ Downloaded: ${filename}`);
        
        // Add a small delay to be respectful to the server
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.error(`✗ Failed to download image for ${product.name}:`, error.message);
        failedCount++;
      }
    }
    
    // Save updated products data with local image paths
    await fs.writeFile(productsPath, JSON.stringify(productsData, null, 2), 'utf8');
    
    console.log(`\nDownload completed!`);
    console.log(`✓ Successfully downloaded: ${downloadedCount} images`);
    console.log(`✗ Failed downloads: ${failedCount}`);
    console.log(`📁 Images saved to: ${imagesDir}`);
    console.log(`📄 Updated products data saved to: ${productsPath}`);
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
