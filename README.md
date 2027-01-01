# UTD Grades

![Build and Test](https://github.com/acmutd/utd-grades/actions/workflows/test.yml/badge.svg)

UTD Grades is an application for viewing grade distributions at UT Dallas.

## Components

This monorepo consists of two sub-projects.

- The [`client`](./client/README.md) project contains the application itself, built with React, Vite and Tailwind CSS.
- The [`db`](./db/README.md) project contains everything related to the SQLite database that powers the app.

There is also a `raw_data` folder that contains all currently received grade data in CSV format.

Each component as a dedicated readme, and the [architecture](./ARCHITECTURE.md) document describes how everything fits
together.

## Development

> **Please use Node v24** (see [`.nvmrc`](./.nvmrc)).  
> Install and switch between multiple node versions with [nvm](https://nvm.sh).

We make use of [NPM workspaces](https://docs.npmjs.com/cli/v8/using-npm/workspaces) to simplify development in the
monorepo. To get started developing locally, simply clone this repository run the following commands...

1. `npm install` - install dependencies
2. `npm run dev` - create the SQLite database from the raw data and then launch the Vite development server

## Deploying

[utdgrades.com](https://www.utdgrades.com) is hosted on Vercel, which deploys the `master` branch automatically and makes a
preview site for every pull request. Its settings are in [`vercel.json`](./vercel.json).

The project builds to a completely static web bundle, making it deployable pretty much anywhere. Simply run
`npm run build`, and deploy the resulting `client/out` directory wherever you want.

The one exception is [link previews](./ARCHITECTURE.md#link-previews), which only work on Vercel. The site works without them.

### Testing deployment locally

After running `npm run build`, run `npm run preview --workspace=client`.

The app has two pages, `/` and `/results`, but only one HTML file. Whatever hosts it has to serve `index.html` for paths
that don't match a file, or links straight to a results page won't work. [`vercel.json`](./vercel.json) does this with a
rewrite.

## Uploading New Data

Just add the data in CSV format to the `raw_data` directory (be sure to remove any lines before the header) and
rebuild/redeploy.

### Professor ratings

After adding a semester, run `npm run refreshRatings` to get everyone's current ratings and tags from Rate My Professors. It
updates `raw_data/matched_professor_data.json`, or stops without changing it if something looks wrong. It only reads the
`enhanced_grades` files, since the others don't have professors' IDs.

At the end it lists new matches, and ones that need a person to check. To correct one, find the professor in the file by
their `instructor_id`, change `rmp_id` to the number at the end of the right Rate My Professors link, or to `null` if they
don't have a profile, and run it again. Corrections are kept from then on.

### Semester recap

The homepage has a recap of the latest fall or spring with grades, which updates when you add a new one. To make pictures of
it for Instagram and LinkedIn, run `npm run recapPosts`. They're saved in `recap-posts`.
