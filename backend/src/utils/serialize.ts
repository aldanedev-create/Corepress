import type {
  ActivityLogRow,
  CategoryRow,
  MediaRow,
  PageRow,
  PostRow,
  UserRow,
} from '../db/schema';
import { sanitizeRichText } from './sanitize';

/** Shapes returned by the API. `id` replaces Mongo's `_id` everywhere. */

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar: string | null;
  bio?: string | null;
  isActive?: boolean;
  lastLoginAt?: Date | null;
  createdAt?: Date;
}

export function serializeUser(user: UserRow, includePrivate = false): PublicUser {
  const base: PublicUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
  };
  if (includePrivate) {
    base.bio = user.bio;
    base.isActive = user.isActive;
    base.lastLoginAt = user.lastLoginAt;
    base.createdAt = user.createdAt;
  }
  return base;
}

type AuthorLite = { id: string; name: string; email: string; avatar: string | null } | null;

export function serializePost(
  post: PostRow,
  author?: AuthorLite,
  category?: CategoryRow | null
) {
  const cat = category
    ? { id: category.id, name: category.name, slug: category.slug, color: category.color }
    : null;

  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    content: sanitizeRichText(post.content),
    excerpt: post.excerpt ?? '',
    status: post.status,
    featuredImage: post.featuredImage ?? '',
    author: author ?? null,
    category: cat,
    // Kept as an array for clients written against the old Mongo shape.
    categories: cat ? [cat] : [],
    tags: post.tags ?? [],
    seoTitle: post.seoTitle ?? '',
    seoDescription: post.seoDescription ?? '',
    readingTime: post.readingTime,
    views: post.views,
    likes: post.likes,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };
}

export function serializePage(page: PageRow, author?: AuthorLite) {
  return {
    id: page.id,
    title: page.title,
    slug: page.slug,
    content: sanitizeRichText(page.content),
    status: page.status,
    template: page.template,
    seoTitle: page.seoTitle ?? '',
    seoDescription: page.seoDescription ?? '',
    isHomepage: page.isHomepage,
    author: author ?? null,
    createdAt: page.createdAt,
    updatedAt: page.updatedAt,
  };
}

export function serializeCategory(category: CategoryRow, postCount = 0) {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? '',
    color: category.color,
    parentCategory: category.parentId,
    postCount,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

export function serializeMedia(item: MediaRow, uploadedBy?: AuthorLite) {
  return {
    id: item.id,
    fileName: item.fileName,
    fileUrl: item.url,
    fileType: item.mimeType,
    fileSize: item.fileSize,
    resourceType: item.resourceType,
    altText: item.altText ?? '',
    width: item.width,
    height: item.height,
    uploadedBy: uploadedBy ?? null,
    createdAt: item.createdAt,
  };
}

export function serializeActivity(log: ActivityLogRow) {
  return {
    id: log.id,
    userId: log.userId,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    description: log.description,
    ipAddress: log.ipAddress,
    createdAt: log.createdAt,
  };
}
