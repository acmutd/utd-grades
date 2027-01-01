const ID = "UA-128111650-1";

/** Google Analytics, in production builds only. */
export function startAnalytics() {
  if (!import.meta.env.PROD || location.hostname === "localhost") return;
  const w = window as unknown as { dataLayer: unknown[] };
  w.dataLayer = w.dataLayer || [];
  // gtag.js only understands `arguments` objects, not arrays.
  const gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  } as (...args: unknown[]) => void;
  gtag("js", new Date());
  gtag("config", ID);

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(script);
}
