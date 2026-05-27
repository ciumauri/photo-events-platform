'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/contexts/auth-context';
import { AlbunsHomePage } from '@/components/albuns-home-page';

export default function HomePage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (user?.role === 'PHOTOGRAPHER') {
      router.replace('/meus-albuns');
    }
  }, [user?.role, isLoading, router]);

  if (isLoading || user?.role === 'PHOTOGRAPHER') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return <AlbunsHomePage />;
}
