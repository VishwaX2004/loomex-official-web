import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { Art } from "../components/Home";
export const metadata = { title: "About | Loomex Apparel" };
export default function Page() {
  return (
    <main className="wrap blockspace storyPage">
      <PageBanner design="Black Sakura" label="OUR STORY">About Loomex</PageBanner>
      <section className="storyIntro">
        <h2>Two sides.<br />One story.</h2>
        <p className="max-w-md">
          Our graphic tees start with a small detail on the front. Turn the
          tee around and the same detail opens into a full illustration.
        </p>
      </section>
      <section className="grid md:grid-cols-2 gap-10 items-center border-t border-slate-200 pt-10">
        <Art item={[8, "Koi Current"]} />
        <div>
          <div className="label">
            <i /> Inside the print
          </div>
          <h2>Koi Current</h2>
          <p className="max-w-md mb-7">
            Two koi slip through a few lines of blue on the front. On the back,
            they circle each other in a rush of waves. Follow the red fish to
            see how the two prints connect.
          </p>
          <Link href="/shop" className="btn">
            Explore the shop <ArrowRight />
          </Link>
        </div>
      </section>
    </main>
  );
}
