export interface StoryBranch {
  title: string;
  content: string;
  image?: string;
}

export interface Story {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  image: string;
  category: string;
  categoryId: string;
  publishedCategoryId: string;
  tags: string[];
  branches: StoryBranch[];
  author: string;
  views: number;
  published: boolean;
  publishedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoryInput {
  title: string;
  excerpt: string;
  content: string;
  image: string;
  category: string;
  categoryId: string;
  tags: string[];
  branches: StoryBranch[];
  author: string;
  views: number;
  published: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  storyCount: number;
  visible: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SeoSettings {
  keywords: string;
  siteTitle: string;
  siteDescription: string;
  updatedAtMs: number;
}

export interface SiteMetadata {
  tags: string[];
  totalStories: number;
  updatedAtMs: number;
}

export interface ParsedBulkResult {
  stories: StoryInput[];
  categories: { id: string; name: string }[];
  tags: string[];
  skipped: number;
  errors: string[];
}
