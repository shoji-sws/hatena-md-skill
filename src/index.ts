#!/usr/bin/env node

import { HatenaBlogExtractor } from './extractor';
import * as fs from 'fs';
import * as path from 'path';

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('Usage: node dist/index.js <hatena-blog-url> [output-directory]');
    console.error('Example: node dist/index.js https://www.simple-web-system.work/entry/2024/10/17/223212');
    process.exit(1);
  }

  const url = args[0];
  const outputDir = args[1] || './hatena-posts';

  // Validate URL
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    console.error('Error: Please provide a valid URL starting with http:// or https://');
    process.exit(1);
  }

  console.log(`Extracting article from: ${url}`);

  try {
    const extractor = new HatenaBlogExtractor();
    const article = await extractor.extract(url);

    // Create output directory if it doesn't exist
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate filename from title
    const filename = extractor.sanitizeFilename(article.title) + '.md';
    const outputPath = path.join(outputDir, filename);

    // Format article with frontmatter
    const content = extractor.formatArticleWithFrontmatter(article);

    // Write to file
    fs.writeFileSync(outputPath, content, 'utf-8');

    console.log(`✅ Successfully extracted article!`);
    console.log(`📄 Title: ${article.title}`);
    console.log(`💾 Saved to: ${outputPath}`);
    console.log(`📊 Content length: ${article.content.length} characters`);
  } catch (error) {
    console.error(`❌ Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

main();
