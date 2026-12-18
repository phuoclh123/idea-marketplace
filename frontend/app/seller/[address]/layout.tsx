export function generateStaticParams() {
  // Seller addresses are unbounded, so real seller pages cannot be
  // pre-rendered: the normal (Vercel server) build renders
  // /seller/<address> on demand. Static export rejects dynamic routes
  // without generateStaticParams (and an empty array), so emit one
  // placeholder page to keep `build:static` working; other addresses
  // need the server build.
  return [{ address: "0x0000000000000000000000000000000000000000" }];
}

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
