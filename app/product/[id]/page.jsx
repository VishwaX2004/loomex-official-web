"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { ArrowLeft, Maximize2, Shirt, X } from "lucide-react";
import Thumbnail from "../../components/Thumbnail";
import { Buy } from "../../components/Cart";
import { SaveButton } from "../../components/Saved";
import { api, recentGallery } from "../../components/api";
import { isProductImage } from "../../productImages";
import styles from "./product.module.css";

const notes = {
  "High Tide":
    "A navy wave rises beneath a red sun on the back. A smaller wave echoes the print on the front.",
  "Black Sakura":
    "Pale blossoms cross a red sun on the back, with a single flowering branch on the front.",
  "Koi Current":
    "Two koi circle through blue currents across the back. A pair of smaller fish appears on the front.",
  "Black Kitsune Mask":
    "A fox mask framed by red maple leaves fills the back, with a matching mask on the front.",
  "Midnight Blade":
    "A red and black portrait on the back pairs with a blade and maple leaves on the front.",
  "Azure Phantom":
    "Electric blue flames frame a masked figure on the back. Blue shards accent the front.",
  "Crimson Lily":
    "Scarlet lilies and a sweeping ink circle stand out against white, with a single bloom on the front.",
  "Crimson Bloom":
    "A black and red portrait spans the back. A slender red flower marks the front.",
  "After Dusk":
    "A red torii gate and moon frame a mountain landscape. A smaller gate appears on the front.",
  "Golden Silence":
    "A masked figure and gold leaves fill the back, with a gold lightning motif on the front.",
};
function Gallery({ p }) {
  const images = p.imageUrls.filter(isProductImage);
  const [index, select] = useState(0),
    [failed, fail] = useState(false);
  const [thumb, setThumb] = useState(p.thumbnail);
  const modal = useRef(null),
    src = images[index] || images[0];
  return (
    <div className={styles.gallery}>
      <button
        className={styles.zoom}
        disabled={!src || failed}
        aria-label={"Enlarge " + p.name}
        onClick={() => modal.current.showModal()}
      >
        {src && !failed ? (
          <>
            {thumb && index === 0 && <img className={styles.preview} src={thumb} alt="" />}
            <Thumbnail loading="eager" fetchPriority="high" key={src}
              src={src}
              onLoad={e => {
                if (!thumb) e.currentTarget.classList.add("loaded");
                setThumb(null);
              }}
              className="overviewImage"
              sizes="(max-width:760px) 90vw, 48vw"
              alt={p.name}
              onError={() => fail(true)}
            />
            <Maximize2 size={20} />
          </>
        ) : (
          <Shirt aria-label="Image unavailable" />
        )}
      </button>
      {images.length > 1 && (
        <div className={styles.choices}>
          {images.map((url, i) => (
            <button
              key={i}
              aria-pressed={index === i}
              onClick={() => {
                fail(false);
                select(i);
              }}
              aria-label={"Image " + (i + 1)}
            >
              <Thumbnail sizes="88px" loading="lazy" src={url} alt="" />
            </button>
          ))}
        </div>
      )}
      <dialog
        className="pieceDialog"
        ref={modal}
        aria-label={p.name}
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current.close();
        }}
      >
        <div>
          <button
            type="button"
            aria-label="Close preview"
            onClick={() => modal.current.close()}
          >
            <X />
          </button>
          {src && <img loading="lazy" src={src} alt={p.name} />}
        </div>
      </dialog>
    </div>
  );
}
export default function Product() {
  const { id } = useParams();
  return <Overview key={id} id={id} />;
}
function Overview({ id }) {
  const [preview, previewGallery] = useState(null);
  const [p, set] = useState(null),
    [error, fail] = useState(""),
    [tick, retry] = useState(0);
  useLayoutEffect(() => {
    previewGallery(recentGallery(id));
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    api("/products/" + encodeURIComponent(id), null, ctrl.signal)
      .then(set)
      .catch((err) => {
        if (!ctrl.signal.aborted) fail(err.message);
      });
    return () => ctrl.abort();
  }, [id, tick]);
  const gallery = p || (!error && preview);
  const description =
    p && (p.description || notes[p.name.replace(/ Tee$/, "")]);
  return (
    <main className={"wrap " + styles.page}>
      <Link href="/shop" className={styles.back}>
        <ArrowLeft size={17} />
        Shop
      </Link>
      {!gallery ? (
        <div className="empty" role="status">
          {error || "Loading design…"}
          {error && (
            <button
              className="under"
              onClick={() => {
                fail("");
                retry(tick + 1);
              }}
            >
              Try again
            </button>
          )}
        </div>
      ) : (
        <div className={styles.layout}>
          <Gallery key={gallery.imageUrls[0]} p={gallery} />
          {p ? (<>
          <title>{p.name + " | Loomex Apparel"}</title>
          <section className={styles.details}>
            <SaveButton product={p} />
            <div className="label">
              {[p.productId,p.category, p.badge, p.preview ? "Preview" : null]
                .filter(Boolean)
                .join(" · ")}
            </div>
            <h1>{p.name}</h1>
            {description && <p>{description}</p>}
            <Buy p={p} detail />
            <details className={styles.info}>
              <summary>Fit, fabric & care</summary>
              {[
                ["Fit", p.fit],
                ["Fabric", p.fabric],
                ["Measurements", p.sizeGuide],
                ["Care", p.care],
              ].map(([k, v]) => (
                <p key={k}>
                  <b>{k}</b> ? {v || "Not yet provided"}
                </p>
              ))}
              <Link href="/contact">Ask about this design</Link>
            </details>
          </section>
          </>) : <div role="status">Loading details?</div>}
        </div>
      )}
    </main>
  );
}
