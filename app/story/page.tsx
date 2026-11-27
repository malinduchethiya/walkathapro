import React, { Suspense } from 'react';
import StoryReaderClient from '@/components/StoryReaderClient';

export default function StoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#081226] text-white flex items-center justify-center text-sm text-slate-300">
          Loading story...
        </div>
      }
    >
      <StoryReaderClient />
    </Suspense>
  );
}
