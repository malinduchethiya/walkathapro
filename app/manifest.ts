import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Walkatha',
    short_name: 'Walkatha',
    description: 'Walkatha — Read Sinhala stories, chapters, and categories online.',
    start_url: '/',
    display: 'standalone',
    background_color: '#081226',
    theme_color: '#081226',
    icons: [
      {
        src: '/favicon.jpg',
        sizes: '192x192',
        type: 'image/jpeg',
      },
      {
        src: '/favicon.jpg',
        sizes: '512x512',
        type: 'image/jpeg',
      },
      {
        src: '/assets/aistudio/Gemini_Generated_Image_hv5tbshv5tbshv5t__1__de934ea9.jpg',
        sizes: '512x512',
        type: 'image/jpeg',
      },
    ],
  };
}
