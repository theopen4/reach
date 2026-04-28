/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    domains: ['api.dicebear.com', 'images.unsplash.com'],
  },
};

module.exports = nextConfig;
