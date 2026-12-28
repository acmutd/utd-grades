import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { Message, MessagePage } from "./components/Message";
import { parseResultsQuery, parseSearchString, stringifySearch } from "./lib/resultsQuery";
import { Landing } from "./routes/Landing";

function Root() {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "/" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        document.getElementById("search-bar")?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
  return <Outlet />;
}

const rootRoute = createRootRoute({
  component: Root,
  notFoundComponent: () => (
    <MessagePage>
      <Message title="There's no page here">Try searching for a course or professor instead.</Message>
    </MessagePage>
  ),
});

const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Landing,
});

const resultsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/results",
  validateSearch: parseResultsQuery,
  component: lazyRouteComponent(() => import("./routes/Results"), "Results"),
});

// Without support for types, the router would do a transition for every change to the URL.
const canTransition = CSS.supports("selector(:active-view-transition-type(a))");

export const router = createRouter({
  routeTree: rootRoute.addChildren([landingRoute, resultsRoute]),
  basepath: import.meta.env.BASE_URL,
  parseSearch: parseSearchString,
  stringifySearch,
  scrollRestoration: true,
  defaultPreload: "intent",
  // Only between pages. Everything on the results page also changes the URL, and has animations of its own.
  defaultViewTransition: canTransition && {
    types: ({ fromLocation, pathChanged }) =>
      fromLocation && pathChanged && !matchMedia("(prefers-reduced-motion: reduce)").matches
        ? ["page"]
        : false,
  },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
