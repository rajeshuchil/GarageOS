import type { NextConfig } from 'next';

// Where Next.js forwards /api requests. Read when the website is built and when it starts.
const apiUrl = process.env.API_INTERNAL_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? 4000}`;

const nextConfig: NextConfig = {
  // The browser talks only to the website, so session cookies are first-party and no
  // cross-origin setup is needed.
  rewrites: async () => [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }],
  // The shared package is TypeScript source, so Next.js must compile it.
  transpilePackages: ['@garageos/shared'],
  poweredByHeader: false,
  // These two stop "next dev" from generating AGENTS.md; CLAUDE.md is this project's only instruction file.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
