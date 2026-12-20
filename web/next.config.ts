import createNextIntlPlugin from 'next-intl/plugin';
import type { NextConfig } from 'next';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: webRoot,
  distDir: process.env.PLAYWRIGHT_TEST === 'true' ? '.next-playwright' : '.next',
  allowedDevOrigins: ['127.0.0.1'],
  turbopack: { root: webRoot },
};

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
export default withNextIntl(nextConfig);
