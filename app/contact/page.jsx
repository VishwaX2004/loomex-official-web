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
        <p>
          Have a question about a print? Include the design name in your
          message.
        </p>
        <DirectLinks />
        <SocialLinks />
      </section>
      <div className={styles.formBox}>
        <ContactForm />
      </div>
    </main>
  );
}
