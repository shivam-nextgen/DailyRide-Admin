import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      '@tanstack/react-table',
      '@tanstack/react-query',
      '@radix-ui/react-dialog',
      '@radix-ui/react-switch',
    ],
  },
};

export default nextConfig;
