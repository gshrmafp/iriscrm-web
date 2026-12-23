import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-only route indicator defaults to bottom-left, where it covers the
  // sidebar's collapse/expand button.
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;
