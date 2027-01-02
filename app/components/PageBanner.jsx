import styles from "../shop/shop.module.css";
import { productImage, responsiveSet } from "../productImages";

export default function PageBanner({ design, label, children }) {
  const src = productImage(design);
  return (
    <div className={styles.banner + " pageBanner"}>
      <img src={src} srcSet={responsiveSet(src)} sizes="(max-width: 700px) 125vw, 80vw" alt="" />
      <small>LOOMEX / {label}</small>
      <h1>{children}</h1>
    </div>
  );
}
