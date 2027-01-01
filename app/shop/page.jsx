import { Featured } from "../components/Home";
export const metadata = { title: "Shop | Loomex Apparel" };
export default function Page() {
  return (
    <main>
      <Featured mode="shop" />
    </main>
  );
}
