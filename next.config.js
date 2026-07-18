/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "wkevlvlpffjyuakemnij.supabase.co",
      },
    ],
  },
};

module.exports = nextConfig;
