import type { MetadataRoute } from "next";

/** La web es privada: ningún buscador debe rastrearla. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
