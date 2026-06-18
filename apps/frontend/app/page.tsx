'use client';

import { useAuth } from '@/lib/contexts/auth-context';
import { AlbunsHomePage } from '@/components/albuns-home-page';

export default function HomePage() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return <AlbunsHomePage />;
}
