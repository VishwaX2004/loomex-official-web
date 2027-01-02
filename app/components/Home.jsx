"use client";
import { useReducedMotion } from "./useReducedMotion";
import { useRef, useState, useEffect } from "react";

import { ShopTools, filterProducts } from "../shop/ShopTools";
import { Buy } from "./Cart";
import Thumbnail from "./Thumbnail";
import Studio from "./Studio";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowLeft,
  Pause,
  Play,
  ArrowUpRight,
  Shirt,
  ScanLine,
  Feather,
  PenTool,
  Maximize2,
  X,
} from "lucide-react";
import { SaveButton, useSaved } from "./Saved";
import Link from "next/link";
import { api, rememberThumbnail } from "./api";
import {
  isProductImage,
  productImage,
  responsiveSet,
} from "../productImages.js";
const looks = [
  [0, "After Dusk"],
  [6, "High Tide"],
  [7, "Black Sakura"],
  [8, "Koi Current"],
  [1, "Azure Phantom"],
];
export function Art({ title }) {
  return (
    <img
      src={productImage(title)}
      srcSet={responsiveSet(productImage(title))}
      sizes="(max-width: 800px) 100vw, 56vw"
      width="1536"
      height="1024"
      alt={title + " tee mockup, front and back"}
    />
  );
}
function Hero() {
  const [[i, direction], set] = useState([0, 1]);
  const reduced = useReducedMotion();
  const [override, setOverride] = useState(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const playing = override ?? (mounted && !reduced);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => step(1), 5000);
    return () => window.clearTimeout(timer);
  }, [i, playing]);
  useEffect(() => {
    if (!playing || navigator.connection?.saveData) return;
    if (i === looks.length - 1) return;
    const next = new Image();
    next.fetchPriority = "low";
    const url = productImage(looks[(i + 1) % looks.length][1]);
    next.sizes = "(max-width:900px) 85vw, 49vw";
    next.srcset = responsiveSet(url);
    next.src = url;
  }, [i, playing]);
  function step(delta) {
    set(([current]) => [
      (current + delta + looks.length) % looks.length,
      delta,
    ]);
  }
  return (
    <section className="wrap hero">
      <div className="heroCopy">
        <div className="label">
          <i /> Graphic streetwear
        </div>
        <h1>
          <span>Quiet front.</span>
          <br />
          <span>Loud back.</span>
        </h1>
        <p>
          Clean lines up front. Japanese-inspired artwork on the back. Graphic
          tees that tell a story as you walk away.
        </p>
        <div className="actions flex flex-wrap items-center gap-6">
          <a className="btn" href="/#featured">
            Explore featured <ArrowRight />
          </a>
          <a className="under" href="/shop">
            Collection <ArrowUpRight />
          </a>
        </div>
      </div>
      <figure aria-label="Graphic tee showcase" aria-roledescription="carousel">
        <Studio
          title={looks[i][1]}
          index={i}
          direction={direction}
          step={step}
        />
        <figcaption className="flex items-center gap-3">
          <span className="label" aria-live={playing ? "off" : "polite"}>
            0{i + 1} / {String(looks.length).padStart(2, "0")} &nbsp;{" "}
            {looks[i][1]}
          </span>
          <span className="track">
            <b style={{ width: ((i + 1) * 100) / looks.length + "%" }} />
          </span>
          <button
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            onClick={() => setOverride(!playing)}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button aria-label="Previous design" onClick={() => step(-1)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next design" onClick={() => step(1)}>
            <ArrowRight />
          </button>
        </figcaption>
      </figure>
    </section>
  );
}
const gridClass =
  "grid grid-cols-1 min-[560px]:grid-cols-2 lg:grid-cols-3 gap-5 mt-9";
function LoadingPieces() {
  return (
    <div role="status" className={gridClass}>
      <span className="sr-only">Loading pieces...</span>
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden="true" className="piecePlaceholder">
          <div className="photo">
            <Shirt size={42} strokeWidth={1} />
          </div>
          <div />
          <div />
        </div>
      ))}
    </div>
  );
}

function Card({ p, index, priority }) {
  const dialog = useRef(null);
  const [bad, setBad] = useState(false);
  const [open, setOpen] = useState(false);
  const src = p.imageUrls?.[0];
  const available = isProductImage(src) && !bad;
  const badge = p.badge || (p.preview ? "Preview" : "");
  return (
    <Reveal as={motion.article} index={index} className="piece">
      <SaveButton product={p} />
      {badge && <span className="pieceBadge">{badge}</span>}
      <div className="cardMedia">
        <Link
          className="pieceView"
          href={"/product/" + p._id}
          aria-label={"View " + p.name}
        >
          {available ? (
            <>
              <Thumbnail className="pieceImage"
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority && index === 0 ? "high" : "auto"}
                onLoad={({ currentTarget }) => {
                  currentTarget.classList.add("loaded");
                  rememberThumbnail(p._id, currentTarget.currentSrc);
                }}
                src={src}
                sizes="(max-width:559px) 89vw, (max-width:1023px) 44vw, (max-width:1450px) 26vw, 370px"
                alt={p.name}
                onError={() => setBad(true)}
              />
            </>
          ) : (
            <Shirt size={40} />
          )}
        </Link>
        {available && (
          <button
            className="expandPiece"
            aria-haspopup="dialog"
            aria-label={"Enlarge " + p.name}
            onClick={() => {
              setOpen(true);
              dialog.current.showModal();
            }}
          >
            <Maximize2 size={17} />
          </button>
        )}
      </div>
      <div className="pieceInfo">
        <p>{[p.category, p.productId].filter(Boolean).join(" / ")}</p>
        <h3>
          <Link href={"/product/" + p._id}>{p.name}</Link>
        </h3>
        <Buy p={p} />
      </div>
      <dialog
        ref={dialog}
        className="pieceDialog"
        aria-label={p.name}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <button
            aria-label="Close preview"
            onClick={() => dialog.current.close()}
          >
            <X size={21} />
          </button>
          {open && (
            <img
              src={src}
              alt={p.name}
              onError={(e) => {
                e.currentTarget.hidden = true;
                e.currentTarget.nextElementSibling.hidden = false;
              }}
            />
          )}
          <p hidden>Preview unavailable</p>
          <h3>{p.name}</h3>
        </div>
      </dialog>
    </Reveal>
  );
}
export function Featured({ mode = "home" }) {
  const { ids } = useSaved(),
    saved = mode === "saved",
    home = mode === "home";
  const [filters, setFilters] = useState({});
  const [items, show] = useState(),
    [error, fail] = useState(""),
    [tick, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    api((home ? "/products/featured" : "/products") + (tick ? "?refresh=" + Date.now() : ""), null, ctrl.signal)
      .then(show)
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [tick, home]);
  useEffect(() => {
    if (!window.BroadcastChannel) return;
    const channel = new BroadcastChannel("loomex-catalog");
    channel.onmessage = () => {
      fail("");
      retry((t) => t + 1);
    };
    return () => channel.close();
  }, []);
  const visible = saved
    ? items?.filter((p) => ids.includes(p._id))
    : home
      ? items
      : filterProducts(items, filters);
  return (
    <section
      className={mode === "shop" ? "wrap collectionEntry pt-6 pb-16" : "wrap blockspace"}
      id="featured"
    >
      {home ? (
        <>
          <div className="label">
            <i /> The edit
          </div>
          <h2>Featured pieces</h2>
          <p>
            {items?.some((p) => p.preview)
              ? "Design previews · Pricing and availability to be announced."
              : "A closer look at our latest selections."}
          </p>
        </>
      ) : saved ? (
        <>
          <div className="label">
            <i /> Loomex Apparel
          </div>
          <h1 className="aboutTitle">Saved designs</h1>
          <p>Your picks are saved in this browser.</p>
        </>
      ) : (
        <ShopTools
          items={items}
          count={visible?.length}
          filters={filters}
          change={setFilters}
        />
      )}
      {!items && !error ? (
        <LoadingPieces />
      ) : items?.length && !visible.length ? (
        <div className="empty">
          <h3>{saved ? "No saved designs yet" : "No matching designs"}</h3>
          {saved ? (
            <Link className="btn" href="/shop">
              Explore the shop <ArrowRight />
            </Link>
          ) : (
            <button className="under" onClick={() => setFilters({})}>
              Reset search and filters
            </button>
          )}
        </div>
      ) : visible?.length ? (
        <div className={gridClass + (mode === "shop" ? " collectionResults" : "")}>
          {visible.map((p, index) => (
            <Card priority={!home && index < 3} index={index} key={p._id} p={p} />
          ))}
        </div>
      ) : (
        <div className="empty" role="status">
          <Shirt size={36} strokeWidth={1.3} />
          {error ? (
            <>
              {error}
              <button
                className="under"
                onClick={() => {
                  fail("");
                  retry(tick + 1);
                }}
              >
                Try again
              </button>
            </>
          ) : (
            <>
              <h3>Products coming soon</h3>
              <a className="under" href="/shop">
                Preview collection <ArrowRight />
              </a>
            </>
          )}
        </div>
      )}
    </section>
  );
}
function Reveal({ children, as: Element = motion.div, index = 0, className }) {
  const reduced = useReducedMotion();
  const card = className === "piece";
  const visible = { opacity: 1, y: 0, scale: 1 };
  return (
    <Element
      className={className}
      initial={reduced ? false : { opacity: 0.6, y: card ? 22 : 10, scale: card ? 0.94 : 1 }}
      animate={reduced ? visible : undefined}
      whileInView={visible}
      viewport={{ once: true, amount: card ? 0.06 : 0 }}
      transition={{
        duration: reduced ? 0 : 0.62,
        delay: reduced || !card ? 0 : (index % 3) * 0.045,
        ease: [0.22, 0.72, 0.25, 1],
        ...(card && !reduced && {
          scale: { duration: 0.62, delay: (index % 3) * 0.045, ease: [0.24, 1.35, 0.42, 1] },
        }),
      }}
    >
      {children}
    </Element>
  );
}
export default function Home() {
  return (
    <>
      <main>
        <Hero />
        <div className="intro">
          <div className="wrap flex flex-wrap items-center justify-between gap-5">
            <span className="label">
              Loomex Apparel &nbsp; / &nbsp; Design notes
            </span>
            <p>
              We pair the simplicity of an everyday tee with the drama of a
              full-scale illustration.
            </p>
          </div>
        </div>
        <Featured />
        <Reveal>
          <section className="wrap values grid md:grid-cols-3 gap-8">
            {[
              [
                ScanLine,
                "Modern design",
                "Simple silhouettes give the artwork room to breathe.",
              ],
              [
                Feather,
                "Everyday comfort",
                "We design with easy movement and daily wear in mind.",
              ],
              [
                PenTool,
                "Attention to detail",
                "A small front motif echoes the larger story on the back.",
              ],
            ].map(([Icon, title, copy]) => (
              <div key={title}>
                <Icon />
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            ))}
          </section>
        </Reveal>
        <section className="end">
          <div className="wrap flex flex-wrap gap-6 items-center justify-between">
            <h2>Find your print.</h2>
            <a className="btn" href="/#featured">
              Explore featured <ArrowRight />
            </a>
          </div>
        </section>
      </main>
    </>
  );
}
