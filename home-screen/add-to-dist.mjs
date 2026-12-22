// Gives the web test version a proper iPhone/Android Home Screen icon and name.
// Run after `expo export --platform web`, before index.html is copied to 404.html:
//   node home-screen/add-to-dist.mjs <dist folder> <base path> <app name> <background color>
// It copies the icons and the web app manifest from this folder into the build,
// and adds the matching tags to the build's index.html. App screens are not touched.
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [dist, base, name, color] = process.argv.slice(2);
if (!dist || base === undefined || !name || !color) throw new Error("usage: add-to-dist.mjs <dist> <base path> <name> <color>");
const here = dirname(fileURLToPath(import.meta.url));
const root = base.replace(/\/$/, "") + "/";

for (const file of ["apple-touch-icon.png", "icon-512.png"]) copyFileSync(join(here, file), join(dist, file));
writeFileSync(join(dist, "manifest.webmanifest"), JSON.stringify({
  name, short_name: name, start_url: root, scope: root, display: "standalone",
  background_color: color, theme_color: color,
  icons: [
    { src: root + "apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    { src: root + "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  ],
}, null, 2));

const tags = [
  `<link rel="apple-touch-icon" href="${root}apple-touch-icon.png"/>`,
  `<link rel="manifest" href="${root}manifest.webmanifest"/>`,
  `<meta name="apple-mobile-web-app-title" content="${name}"/>`,
  `<meta name="apple-mobile-web-app-capable" content="yes"/>`,
  `<meta name="mobile-web-app-capable" content="yes"/>`,
  `<meta name="apple-mobile-web-app-status-bar-style" content="default"/>`,
  `<meta name="theme-color" content="${color}"/>`,
].join("");
const page = join(dist, "index.html");
const html = readFileSync(page, "utf8");
if (!html.includes("</head>")) throw new Error("index.html has no </head>");
if (!html.includes('rel="apple-touch-icon"')) writeFileSync(page, html.replace("</head>", tags + "</head>"));
console.log("Home screen icon and name added for " + name);
