import { Featured } from "../components/Home";
export const metadata = { title: "Saved designs | Loomex Apparel" };
export default function Page() {
  return (
    <main>
      <Featured mode="saved" />
    </main>
  );
}
