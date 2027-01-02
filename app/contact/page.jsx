import ContactForm from "./ContactForm";
import { DirectLinks, SocialLinks } from "../components/Footer";
import styles from "../components/Footer.module.css";
export const metadata = { title: "Contact | Loomex Apparel" };
export default function Contact() {
  return (
    <main className={"wrap " + styles.contact}>
      <section>
        <div className="label">
          <i />
          Loomex Apparel
        </div>
        <h1 className="aboutTitle">Get in touch</h1>
        <p>Ask about a design, sizing or your order.</p>
        <DirectLinks />
        <SocialLinks />
      </section>
      <div className={styles.formBox}>
        <h2>Send a message</h2>
        <ContactForm />
      </div>
    </main>
  );
}
