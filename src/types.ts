export interface ExtractedArticle {
  title: string;
  content: string;
  url: string;
  extractedAt: string;
}

export interface ExtractorOptions {
  outputDir?: string;
}
