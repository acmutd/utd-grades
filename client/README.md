# UTD Grades Client

A React app built with [Vite](https://vite.dev), [TanStack Router](https://tanstack.com/router),
[Tailwind CSS](https://tailwindcss.com), [Radix](https://www.radix-ui.com), [Motion](https://motion.dev) and [Recharts](https://recharts.github.io).

- `src/routes`: the pages
- `src/components`: everything on them. `ui` has the generic controls, `charts` the charts
- `src/lib`: search, grouping and statistics, with no UI
- `src/styles.css`: fonts and the light and dark color themes

Note: You probably don't need to develop directly in this subproject unless you know what you're doing (i.e., you don't
need to run `npm install` or `npm run dev` in this directory). See the [project-level readme](../README.md) for
instructions.

If you really want to anyway, make sure that the database is created first (see [db](../db/README.md)).
