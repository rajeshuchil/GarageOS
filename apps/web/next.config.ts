import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The shared package is TypeScript source, so Next.js must compile it.
  transpilePackages: ['@garageos/shared'],
  poweredByHeader: false,
};

export default nextConfig;
