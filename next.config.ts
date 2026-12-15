import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ['ws', '@electric-sql/pglite', 'postgres'],
};

export default config;
