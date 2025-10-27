import axios from 'axios';
import * as cheerio from 'cheerio';
import TurndownService from 'turndown';
import { URL } from 'url';
import { ExtractedArticle } from './types';

export class HatenaBlogExtractor {
  private turndownService: TurndownService;

  constructor() {
    this.turndownService = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      bulletListMarker: '-',
    });

    // Custom rules for better Markdown conversion
    this.setupTurndownRules();
  }

  private setupTurndownRules(): void {
    // Preserve image URLs with full paths
    this.turndownService.addRule('images', {
      filter: 'img',
      replacement: (content, node) => {
        const element = node as any;
        const alt = element.getAttribute('alt') || '';
        const src = element.getAttribute('src') || '';

        // Ensure absolute URL
        const absoluteSrc = this.ensureAbsoluteUrl(src);

        return `![${alt}](${absoluteSrc})`;
      },
    });

    // Handle links properly
    this.turndownService.addRule('links', {
      filter: 'a',
      replacement: (content, node) => {
        const element = node as any;
        const href = element.getAttribute('href') || '';
        const title = element.getAttribute('title');

        if (!content.trim()) return '';

        // Remove Hatena keyword links
        if (href.includes('d.hatena.ne.jp/keyword/')) {
          return content;
        }

        const absoluteHref = this.ensureAbsoluteUrl(href);

        return title ? `[${content}](${absoluteHref} "${title}")` : `[${content}](${absoluteHref})`;
      },
    });
  }

  private ensureAbsoluteUrl(url: string): string {
    if (!url) return '';

    // Already absolute URL
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    // Protocol-relative URL
    if (url.startsWith('//')) {
      return `https:${url}`;
    }

    // Relative URL (shouldn't happen with Hatena blog, but handle it)
    if (url.startsWith('/')) {
      return `https://www.simple-web-system.work${url}`;
    }

    return url;
  }

  async extract(url: string): Promise<ExtractedArticle> {
    try {
      // Fetch the HTML content
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        },
      });

      const html = response.data;
      const $ = cheerio.load(html);

      // Extract title
      const title = this.extractTitle($);

      // Extract main article content
      const articleHtml = this.extractArticleContent($);

      // Convert to Markdown
      const markdown = this.turndownService.turndown(articleHtml);

      return {
        title,
        content: markdown,
        url,
        extractedAt: new Date().toISOString(),
      };
    } catch (error) {
      throw new Error(`Failed to extract article from ${url}: ${error}`);
    }
  }

  private extractTitle($: cheerio.CheerioAPI): string {
    // Try different title selectors
    let title = $('h1.entry-title').first().text().trim();

    if (!title) {
      title = $('h1').first().text().trim();
    }

    if (!title) {
      title = $('title').text().replace(/\s*-\s*simple-web-system technology\s*$/, '').trim();
    }

    return title || 'Untitled';
  }

  private extractArticleContent($: cheerio.CheerioAPI): string {
    // Remove unwanted elements
    this.removeUnwantedElements($);

    // Find the main entry content
    let $content = $('.entry-content');

    if ($content.length === 0) {
      $content = $('article');
    }

    if ($content.length === 0) {
      // Fallback: try to find content between h1/h2 and footer
      const $body = $('body').clone();
      this.removeUnwantedElements($body);
      return $body.html() || '';
    }

    return $content.html() || '';
  }

  private removeUnwantedElements($element: cheerio.CheerioAPI | cheerio.Cheerio<any>): void {
    const selectors = [
      'script, style, noscript',
      'nav, .navigation, .navbar, .menu',
      'header, footer',
      '.sidebar, .side, aside, .widget',
      '.related, .related-entries, .hatena-module, .archive',
      '.social-buttons, .share, .hatena-star, .bookmark',
      '.comments, #comments, .comment-box',
      '.profile, .author-info, .about',
      '.breadcrumb, .breadcrumbs',
      '.date, .timestamp, .meta',
      '.search, .search-box, .searchbox',
      '.ad, .ads, .advertisement, .adsbygoogle',
      '.entry-header-menu, .entry-footer, .hatena-bookmark-button',
      'script[type="application/ld+json"]',
    ];

    // Handle both CheerioAPI and Cheerio types
    if (typeof $element === 'function') {
      // It's a CheerioAPI
      selectors.forEach((selector) => {
        ($element as cheerio.CheerioAPI)(selector).remove();
      });
    } else {
      // It's a Cheerio element
      selectors.forEach((selector) => {
        ($element as cheerio.Cheerio<any>).find(selector).remove();
      });
    }
  }

  sanitizeFilename(filename: string): string {
    // Remove or replace invalid characters for filenames
    return filename
      .replace(/[<>:"/\\|?*]/g, '') // Remove invalid chars
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .replace(/[　]/g, '_') // Replace full-width spaces
      .replace(/_{2,}/g, '_') // Collapse multiple underscores
      .replace(/^_+|_+$/g, '') // Trim underscores from start/end
      .substring(0, 200); // Limit length
  }

  formatArticleWithFrontmatter(article: ExtractedArticle): string {
    const frontmatter = `---
title: "${article.title.replace(/"/g, '\\"')}"
url: ${article.url}
extracted: ${article.extractedAt}
---

`;
    return frontmatter + article.content;
  }
}
