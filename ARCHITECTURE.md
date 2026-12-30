# Architecture

This document explains the high-level structure of the project as well as the reasoning behind some architectural
decisions.

## No backend

First, it is important to point out that this app _has no backend_, apart from [link previews](#link-previews). The entire thing builds to a completely static web
bundle. This is made possible by utilizing [SQLite](https://www.sqlite.org) and [sql.js](https://sql.js.org). The
[raw data](./raw_data) is [bundled](./db/src/import/index.ts) into a single SQLite database file
([schema](./db/db_schema.sql)) which is pushed to the browser. This means that all data queries are done completely in
the browser!

This approach has a number of advantages:

  1. Hosting is free! We can use GitHub Pages to host the app completely for free.
  2. Simplifies hosting and deployment. Deploying a static website is very easy.
  3. Fewer moving parts. There's no need to worry about data conversion between the frontend and backend, for example.
  4. Speed. sql.js is _very_ fast, making searches nearly instant.

...and disadvantages:

  1. _Much_ larger bundle size. We gain about 2.5mb by bundling sql.js and a grades database with about 5 years of data.
     This puts the total bundle size at aorund 5mb (before compression). This is _not_ insignificant and we have to be
     concious about adding more data.
  2. Inherently limits the scope of the project since we have to be careful abot how much data we add.

## Link previews

Pasting a link to a course or professor in a chat shows its title, GPA and grade chart. If the link has a comparison,
semester, professor or section open, it's about that instead. The [graph](./client/src/linkPreview/charts.tsx) is the
same as on the page, with the same options. Links to a subject or core classes list the most popular
courses. The apps that make these previews don't run JavaScript, so they can't get any of that from
a static page.

[`vercel.json`](./vercel.json) recognizes them by their user agent and sends them to a [function](./api/page.mjs), which
returns the usual page with [different tags](./client/src/linkPreview/describe.ts). One of the tags links to
[another function](./api/og.mjs) that [draws the picture](./client/src/linkPreview/Card.tsx). Both use the same database
and [search](./client/src/lib/resolveSearch.ts) as the site. Everyone else gets the static page, so if the functions
break, only the previews do.

Everything else, like the landing page, uses the tags in [`index.html`](./client/index.html), and a picture with the logo.
The address of that picture is written out there, so it has to change if the site's domain does.

These only work on Vercel. To support another app, add its user agent to `vercel.json`.

## Monorepo

The project is organized as a monorepo containing the `client` and `db` subprojects. This separation is not strictly
necessary, but keeping all database-related code in one place helps when making database-related changes.

We make use of [NPM workspaces](https://docs.npmjs.com/cli/v8/using-npm/workspaces) to simplify development in the
monorepo. Take a look at the scripts in the root [`package.json`](./package.json) to get an idea of how that works.

- `db` is packaged as `@utd-grades/db`
- `client` is packaged as `@utd-grades/client` and depends on `@utd-grades/db`

## The flow of a search

1. The app [starts downloading](./client/src/lib/db.ts) the database as soon as it opens, while the visitor types.
2. The [search box](./client/src/components/SearchBox.tsx) suggests courses and professors from an
   [index](./client/src/lib/suggest.ts) built from the database.
3. Searching goes to `/results?search=...`. Everything about what's on screen (sorting, filters, what's selected or being
   compared) is [kept in the URL](./client/src/lib/resultsQuery.ts), so any view can be shared as a link.
4. [`resolveSearch`](./client/src/lib/resolveSearch.ts) works out whether the search means one course, one professor, or
   several of either.
5. For one course, its sections are [grouped by professor](./client/src/lib/people.ts). For one professor, they're grouped
   by course. Both use the [same view](./client/src/components/GroupsView.tsx). Anything else is a list to pick from.
   Classes listed under several subjects, like CS 2305 and CE 2305, are [combined](./db/src/import/sharedClasses.ts) when
   the database is built, so each listing has the grades of the whole class. Professors are
   [ranked](./client/src/lib/rank.ts) by the priorities the student picks. Chart settings and priorities are remembered in
   the browser, not in the URL.
