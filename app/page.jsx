import Home from "./components/Home";
export default function Page() {
  return <><link rel="preload" as="fetch" href="/api/products/featured" crossOrigin="anonymous" /><Home /></>;
}
