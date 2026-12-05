/** @type {import('next').NextConfig} */
// STATIC_EXPORT=1 builds a static site (GitHub Pages). The /api/ask route is server-only,
// so the Pages workflow removes it before building; the Ask page then answers from in-browser retrieval.
const isStatic = process.env.STATIC_EXPORT === '1';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

module.exports = isStatic
  ? { output: 'export', basePath, trailingSlash: true, reactStrictMode: true }
  : { output: 'standalone', reactStrictMode: true };
