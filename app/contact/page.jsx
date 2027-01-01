import ContactForm from "./ContactForm";
import { Art } from "../components/Home";
export const metadata = { title: "Contact | Loomex Apparel" };
export default function Contact() {
  return (
    <main className="wrap login grid md:grid-cols-2 items-center">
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
        <div className="hidden md:block mt-8">
          <Art item={[8, "Koi Current"]} />
        </div>
      </section>
      <ContactForm />
    </main>
  );
}
