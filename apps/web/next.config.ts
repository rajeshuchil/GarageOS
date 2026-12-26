import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The shared package is TypeScript source, so Next.js must compile it.
  transpilePackages: ['@garageos/shared'],
  poweredByHeader: false,
  // These two stop "next dev" from generating AGENTS.md; CLAUDE.md is this project's only instruction file.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
