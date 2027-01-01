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
      <body id="top">
        <Shell>{children}</Shell>
        <Footer />
      </body>
    </html>
  );
}
