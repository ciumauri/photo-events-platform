import { cn, getSafeRedirectPath, isPresignedStorageUrl, shouldUseUnoptimizedImage } from '@/lib/utils';

describe('Utils', () => {
  describe('getSafeRedirectPath', () => {
    it('returns fallback for external or invalid paths', () => {
      expect(getSafeRedirectPath(null)).toBe('/');
      expect(getSafeRedirectPath('//evil.com')).toBe('/');
      expect(getSafeRedirectPath('https://evil.com')).toBe('/');
    });

    it('returns internal paths unchanged', () => {
      expect(getSafeRedirectPath('/minhas-fotos')).toBe('/minhas-fotos');
    });
  });

  describe('image URL helpers', () => {
    it('detects presigned S3/R2 URLs', () => {
      expect(isPresignedStorageUrl('https://cdn.example.com/x.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256')).toBe(true)
      expect(isPresignedStorageUrl('https://cdn.example.com/x.jpg')).toBe(false)
    })

    it('uses unoptimized for presigned and public CDN URLs', () => {
      expect(shouldUseUnoptimizedImage('https://cdn.registraae.com/photos/album/id/thumbnail.JPG')).toBe(true)
      expect(shouldUseUnoptimizedImage('https://cdn.example.com/thumb.jpg')).toBe(false)
      expect(shouldUseUnoptimizedImage('https://cdn.example.com/t.jpg?X-Amz-Signature=abc')).toBe(true)
      expect(shouldUseUnoptimizedImage('/placeholder.svg')).toBe(false)
      expect(shouldUseUnoptimizedImage('blob:http://localhost/abc')).toBe(true)
    })
  })

  describe('cn (className utility)', () => {
    it('merges class names correctly', () => {
      const result = cn('class1', 'class2');
      expect(result).toBe('class1 class2');
    });

    it('handles conditional classes', () => {
      const result = cn('base-class', true && 'conditional-class', false && 'hidden-class');
      expect(result).toBe('base-class conditional-class');
    });

    it('handles undefined and null values', () => {
      const result = cn('class1', undefined, null, 'class2');
      expect(result).toBe('class1 class2');
    });

    it('handles empty strings', () => {
      const result = cn('class1', '', 'class2');
      expect(result).toBe('class1 class2');
    });

    it('handles conflicting Tailwind classes', () => {
      const result = cn('p-4', 'p-2');
      expect(result).toBe('p-2');
    });

    it('handles arrays of classes', () => {
      const result = cn(['class1', 'class2'], 'class3');
      expect(result).toBe('class1 class2 class3');
    });

    it('handles objects with boolean values', () => {
      const result = cn({
        'class1': true,
        'class2': false,
        'class3': true,
      });
      expect(result).toBe('class1 class3');
    });

    it('handles complex combinations', () => {
      const isActive = true;
      const size = 'large';
      
      const result = cn(
        'base-class',
        isActive && 'active',
        size === 'large' && 'text-lg',
        ['flex', 'items-center'],
        {
          'bg-blue-500': isActive,
          'text-white': true,
        }
      );
      
      expect(result).toBe('base-class active text-lg flex items-center bg-blue-500 text-white');
    });

    it('handles no arguments', () => {
      const result = cn();
      expect(result).toBe('');
    });

    it('handles single class', () => {
      const result = cn('single-class');
      expect(result).toBe('single-class');
    });
  });
});
