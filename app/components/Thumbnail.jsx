import { getImageProps } from "next/image";
import { useState } from "react";

export default function Thumbnail({ src, sizes, alt, onError, ...rest }) {
  const [failed, setFailed] = useState("");
  if (
    failed === src ||
    !src.includes("/storage/v1/object/public/images/products/") ||
    src.includes("?")
  )
    return <img {...rest} alt={alt} src={src} onError={onError} />;
  const { props } = getImageProps({ src, alt, sizes, width: 960, height: 640 });
  return <img {...props} {...rest} onError={() => setFailed(src)} />;
}
