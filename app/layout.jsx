import Footer from "./components/Footer";
import Shell from "./components/Shell";
import "./globals.css";
export const metadata = {
  title: "Loomex Apparel | Graphic Streetwear",
  icons: { icon: "/logo.png" },
};
export default function Layout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://nrxysqtqnvufgrjrxyer.supabase.co" />
        {/* Disable native position restoration before the browser lays out the home page. */}
        <script dangerouslySetInnerHTML={{ __html: `
          if ((location.pathname === "/" || location.pathname.startsWith("/product/")) && performance.getEntriesByType("navigation")[0]?.type === "reload") {
            const previous = history.scrollRestoration;
            history.scrollRestoration = "manual";
            if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
            window.addEventListener("pageshow", () => {
              requestAnimationFrame(() => {
                window.scrollTo({ top: 0, left: 0, behavior: "instant" });
                history.scrollRestoration = previous;
              });
            }, { once: true });
          }
        ` }} />
      </head>
      {/* Extensions add per-session attributes to body before hydration. */}
      <body id="top" suppressHydrationWarning>
        <Shell>{children}</Shell>
        <Footer />
      </body>
    </html>
  );
}
