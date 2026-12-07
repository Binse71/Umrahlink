/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true
  },
  async redirects() {
    return [
      {
        source: "/",
        has: [{ type: "host", value: "admin.linkumrah.com" }],
        destination: "/staff-portal",
        permanent: false
      }
    ];
  },
  async rewrites() {
    return [
      {
        source: "/backend-api/:path*/",
        destination: "https://api.linkumrah.com/api/:path*/"
      },
      {
        source: "/backend-api/:path*",
        destination: "https://api.linkumrah.com/api/:path*/"
      },
      {
        source: "/api/bookings/webhook/:path*",
        destination: "https://api.linkumrah.com/api/bookings/webhook/:path*"
      }
    ];
  }
};

export default nextConfig;
