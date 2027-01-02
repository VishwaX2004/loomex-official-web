import { Featured } from "../components/Home";
export const metadata = { title: "Shop | Loomex Apparel" };
export default function Page() {
  return (
    <main>
      <link rel="preload" as="fetch" href="/api/products" crossOrigin="anonymous" />
      <Featured mode="shop" />
    </main>
  );
}
