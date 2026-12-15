export interface Comment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
  likes: number;
}

export interface VideoItem {
  id: string;
  title: string;
  creator: string;
  creatorAvatar: string;
  subscribers: string;
  views: number;
  likes: number;
  dislikes: number;
  duration: string;
  uploadedAt: string;
  category: string;
  tags: string[];
  thumbnail: string;
  videoUrl: string;
  quality: '4K' | '1080p' | '720p';
  description: string;
  comments: Comment[];
}

export type SortOption = 'trending' | 'newest' | 'most_viewed' | 'top_rated';
