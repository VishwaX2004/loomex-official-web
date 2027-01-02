import { useState } from "react";
import { X } from "lucide-react";
export default function Photos({
  urls,
  onChange,
  uploading,
  setUploading,
  busy,
}) {
  const [error, fail] = useState("");
  const locked = busy || !!uploading;
  async function upload(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    fail("");
    if (!files.length) return;
    if (files.length + urls.length > 12)
      return fail("Choose up to 12 photos per product.");
    if (files.some((f) => f.size > 8 * 1024 * 1024))
      return fail("Each image must be 8 MB or smaller.");
    const next = [...urls];
    try {
      for (const [index, file] of files.entries()) {
        setUploading("Uploading " + (index + 1) + " of " + files.length);
        const res = await fetch("/api/admin/images", {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
            "X-Loomex": "1",
          },
          body: file,
        });
        const result = await res.json();
        if (!res.ok || !result.data)
          throw Error(result.error || "Upload failed.");
        next.push(result.data);
        onChange([...next]);
      }
    } catch (err) {
      fail(err.message + " Re-select any photos still missing.");
    } finally {
      setUploading(false);
    }
  }
  return (
    <div className="gallery">
      <label>
        Product photos ({urls.length}/12)
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={locked}
          onChange={upload}
        />
      </label>
      <p>
        JPG, PNG or WebP up to 8 MB each. Selected images upload immediately to
        public storage.
      </p>
      {uploading && <p role="status">{uploading}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="photos">
        {urls.map((url, i) => (
          <figure key={url + i}>
            <img alt={"Product photo " + (i + 1)} src={url} />
            <button
              type="button"
              className="danger"
              disabled={locked}
              aria-label={"Remove photo " + (i + 1)}
              onClick={() => onChange(urls.filter((_, j) => i !== j))}
            >
              <X size={16} />
            </button>
            <button
              type="button"
              disabled={locked || i === 0}
              onClick={() => onChange([url, ...urls.filter((_, j) => i !== j)])}
            >
              {i ? "Make cover" : "Cover photo"}
            </button>
          </figure>
        ))}
      </div>
    </div>
  );
}
