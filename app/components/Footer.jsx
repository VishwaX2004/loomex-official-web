import { FaFacebook, FaInstagram, FaTiktok, FaWhatsapp } from "react-icons/fa6";
import Link from "next/link";
import { ArrowUpRight, Mail, ArrowUp } from "lucide-react";
import styles from "./Footer.module.css";

const icons = {
  Facebook: FaFacebook,
  Instagram: FaInstagram,
  TikTok: FaTiktok,
};
const socials = [
  ["Facebook", "https://www.facebook.com/share/1BvoZiuMSn/?mibextid=wwXIfr"],
  [
    "Instagram",
    "https://www.instagram.com/loomex_apparel?evlk=a2d0aWwydWw2Z3Nn&utm_source=qr",
  ],
  ["TikTok", "https://www.tiktok.com/@loomex.apparel?_r=1&_t=ZS-9ChxUvdPq32"],
];
const email = "loomexapparel@gmail.com";
export function DirectLinks() {
  return (
    <div className={styles.direct}>
      <a
        href="https://wa.me/94702321986"
        target="_blank"
        rel="noopener noreferrer"
      >
        <FaWhatsapp size={21} aria-hidden="true" />
        <span>
          <small>WhatsApp</small>070 232 1986
        </span>
      </a>
      <a href={"mailto:" + email}>
        <Mail size={19} />
        <span>
          <small>Email</small>
          {email}
        </span>
      </a>
    </div>
  );
}
export function SocialLinks() {
  return (
    <div className={styles.socials}>
      {socials.map(([name, url]) => {
        const Icon = icons[name];
        return (
          <a
            key={name}
            aria-label={name}
            title={name}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon size={20} aria-hidden="true" />
            <span>{name}</span>
            <ArrowUpRight size={15} />
          </a>
        );
      })}
    </div>
  );
}
export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        <div className={styles.columns}>
          <div className={styles.identity}>
            <Link href="/" aria-label="Loomex Apparel home">
              <img
                src="/logo.png"
                width="128"
                height="128"
                alt="Loomex Apparel"
              />
            </Link>
            <p>Japanese-inspired graphic streetwear.</p>
          </div>
          <div>
            <h2>Explore</h2>
            {[
              ["/", "Home"],
              ["/shop", "Shop"],
              ["/#collections", "Collection"],
              ["/cart", "Cart"],
              ["/about", "About"],
              ["/contact", "Contact"],
            ].map(([url, name]) => (
              <Link key={url} href={url}>
                {name}
              </Link>
            ))}
          </div>
          <div>
            <h2>Follow us</h2>
            <SocialLinks />
          </div>
          <div className={styles.reach}>
            <h2>Get in touch</h2>
            <DirectLinks />
          </div>
        </div>
        <div className={styles.bottom}>
          <span>© Loomex Apparel</span>
          <a href="#top">
            Back to top <ArrowUp size={16} />
          </a>
        </div>
      </div>
    </footer>
  );
}
