#!/usr/bin/env node
/*
  tools/build-pages.js — generates one real HTML page per address so search engines can index every page.

  From index.html (the template) and the site's own data (config.js, data/seo.js, data/copy.js,
  data/projects.js) it writes:
    - index.html            title/description/canonical + readable home text (updated in place)
    - about/index.html, services/index.html, … one per page, same shell, own meta + text
    - 404.html              GitHub Pages' not-found page (same shell, noindex)
    - sitemap.xml           every page address, with today's date as lastmod
    - llms.txt              short plain-text guide to Krasis for AI assistants (llmstxt.org format)
    - llms-full.txt         the whole site's copy and every FAQ answer as one Markdown file

  Every page also gets its own structured data (JSON-LD) between the PAGE-LD:START/END markers in <head>:
  WebPage + breadcrumbs everywhere, plus FAQPage (/faq/), Service list (/services/), HowTo (/process/),
  OfferCatalog with plans and add-ons (/pricing/), the project list (/work/), AboutPage and ContactPage.

  The readable text sits inside <main id="view"> between the SEO:START/END markers. Browsers with
  JavaScript replace it with the animated view on load; crawlers and no-JS visitors read it as is.

  Run after changing any copy, project, title or description:   node tools/build-pages.js
  Depends on: Node.js (no packages).
*/
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => {
  fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, f), s);
};

// ---------- Load the site's data files exactly as the browser does ----------
const sandbox = { window: {} };
vm.createContext(sandbox);
["js/config.js", "js/data/seo.js", "js/data/copy.js", "js/data/projects.js", "js/data/reviews.js", "js/book/data.js", "js/pages/founder.js"].forEach((f) => vm.runInContext(read(f), sandbox, { filename: f }));
const K = sandbox.window.KRASIS;
const QUOTE = sandbox.window.QUOTE; // the quote builder's packages and add-ons (book/data.js)
const { seo, copy, projects, config } = K;
const reviews = (K.reviews && K.reviews.items || []).filter((r) => r.quote && K.projectBySlug(r.slug));
const SITE = config.siteUrl.replace(/\/$/, "");

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const txt = (v) => (v && typeof v === "object" ? v.text : v);
const p = (s) => `<p>${esc(s)}</p>`;
const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
const href = (route) => "/" + (route ? route + "/" : "");

// ---------- Readable text for each page (all taken from the live site's copy) ----------
const services = () => copy.intro.services.map((s) => `<h3>${esc(s.title)}</h3>${p(s.text.charAt(0).toUpperCase() + s.text.slice(1) + ".")}`).join("");
const steps = () => copy.process.steps.map((s) => `<h3>${esc(s.n + " " + s.title)}</h3>${p(s.text)}`).join("");
const brands = () => list(projects.map((x) => `${x.fullName} (${x.category}): ${txt(x.type)}`));
const plans = () => copy.pricing.plans.map((pl) =>
  `<h3>${esc(pl.name)}: ₹${pl.price.toLocaleString("en-IN")}/-*</h3>${list(pl.features.concat(pl.extras))}${pl.note ? p(pl.note) : ""}`
).join("") + p(copy.pricing.footnote);
// Reviews are shown as plain text only. No Review or AggregateRating markup: Google treats reviews a business
// publishes about itself as self-serving and doesn't show stars for them, so the markup would only add risk.
const reviewsText = () => reviews.length ? `<h2>${esc(K.reviews.title)}</h2>` + p(K.reviews.lead) +
  reviews.map((r) => `<blockquote>${p(r.quote)}<p>${esc(txt(K.projectBySlug(r.slug).fullName))}, rated ${r.rating} out of 5</p></blockquote>`).join("") : "";
const faqItems = () => copy.faq.groups.reduce((all, g) => all.concat(g.items), []);
const faq = () =>
  `<h2>Krasis at a glance</h2><dl>${copy.faq.facts.map((f) => `<dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd>`).join("")}</dl>` +
  copy.faq.groups.map((g) => `<h2>${esc(g.title)}</h2>` + g.items.map((it) => `<h3>${esc(it.q)}</h3>${p(it.a)}`).join("")).join("");
const contact = () =>
  `<p>Email: <a href="mailto:${esc(config.email)}">${esc(config.email)}</a><br>` +
  `Instagram: <a href="https://www.instagram.com/${esc(config.instagram)}">@${esc(config.instagram)}</a><br>` +
  `Location: ${esc(config.location)}</p>`;

function founderBody(i) {
  const f = copy.about.founders[i], partner = copy.about.founders[1 - i];
  const c = K.founderCopy(f, partner);
  return `<h1>${esc(f.name)}, ${esc(f.role)} of Krasis</h1>` + p(c.label) + p(c.lead) + `<h2>${esc(c.studioTitle)}</h2>` + c.studio.map(p).join("") + p(c.direct) +
    `<p><a href="${href(partner.path)}">Meet ${esc(partner.name)}</a> · <a href="${href("about")}">Read the Krasis story</a></p>`;
}
const BODY = {
  home: () =>
    `<h1>Get your website the right way: the Krasis way</h1>` +
    p(seo.home.description) +
    `<h2>${esc(copy.problem.title)}</h2>` + copy.problem.body.map(p).join("") + p(copy.problem.final) +
    `<h2>That's where Krasis comes in.</h2>` + p(copy.intro.body) + `<h3>${esc(copy.intro.listLabel)}</h3>` + services() + p(copy.intro.closing) +
    `<h2>Vision</h2>` + p(copy.vision) + `<h2>Mission</h2>` + p(copy.mission) +
    `<h2>${esc(copy.work.title)}</h2>` + p(copy.work.subtitle) + brands() +
    reviewsText() +
    `<h2>${esc(copy.process.title)}</h2>` + steps() +
    `<h2>${esc(copy.included.title)}</h2>` + p(copy.included.intro) + list(copy.included.items) +
    `<h2>${esc(copy.pricing.title)}</h2>` + plans() +
    `<h2>${esc(copy.why.title)}</h2>` + p(copy.why.opening) + copy.why.contrasts.map(p).join("") + p(copy.why.pivot) + list(copy.why.principles) +
    `<h2>${esc(copy.cta.title)}</h2>` + contact(),
  work: () => `<h1>Work</h1>` + p(copy.work.subtitle) + brands(),
  services: () => `<h1>Services</h1>` + p(copy.intro.body) + services() + p("Tools we build with: GSAP, WebGL, Figma, modern web standards."),
  process: () => `<h1>${esc(copy.process.title)}</h1>` + steps(),
  pricing: () => `<h1>${esc(copy.pricing.title)}</h1>` + plans(),
  about: () => `<h1>About Krasis and its founders</h1><h2>${esc(copy.about.title)}</h2>` + p(copy.about.lead) + `<h2>${esc(copy.about.storyLabel)}</h2>` + copy.about.story.map(p).join("") + p(copy.about.closing) +
    `<h2>${esc(copy.about.foundersLabel)}</h2>` + `<ul>${copy.about.founders.map((f) => `<li><a href="${href(f.path)}">${esc(f.name)}</a>, ${esc(f.role)}</li>`).join("")}</ul>` + p(copy.about.foundersNote) +
    `<h2>Vision</h2>` + p(copy.vision) + `<h2>Mission</h2>` + p(copy.mission),
  faq: () => `<h1>${esc(copy.faq.title)}</h1>` + p(copy.faq.lead) + faq(),
  founderArrth: () => founderBody(0),
  founderDhruv: () => founderBody(1),
  pune: () => `<h1>${esc(copy.pune.title)}</h1>` + p(copy.pune.lead) +
    `<h2>${esc(copy.pune.whoTitle)}</h2>` + copy.pune.who.map((w) => `<h3>${esc(w.t)}</h3>${p(w.d)}`).join("") +
    `<h2>${esc(copy.pune.costTitle)}</h2>` + p(copy.pune.cost) +
    `<h2>${esc(copy.pune.whyTitle)}</h2>` + list(copy.pune.why) +
    `<h2>Questions from Pune</h2>` + copy.pune.faq.map((it) => `<h3>${esc(it.q)}</h3>${p(it.a)}`).join("") + contact(),
  contact: () => `<h1>${esc(copy.cta.title)}</h1>` + contact() + p(config.replyLine + "."),
  notfound: () => `<h1>404</h1>` + p(copy.notFound)
};

const founderLinks = () => { const n = (copy.about.founders || []).map((f) => `<a href="${href(f.path)}">${esc(f.name)}</a>`); return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n[n.length - 1] : (n[0] || ""); };
const founderNames = () => { const n = (copy.about.founders || []).map((f) => f.name); return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n[n.length - 1] : (n[0] || ""); };
const navLinks = () =>
  `<nav aria-label="Site pages"><ul>${copy.nav.map((n) => `<li><a href="${href(n.route)}">${esc(n.label)}</a></li>`).join("")}` +
  `<li><a href="${href(seo.pune.path)}">Web design in Pune</a></li></ul></nav>`;

// ---------- Per-page structured data (JSON-LD) ----------
const STUDIO = { "@id": SITE + "/#studio" };
const WEBSITE = { "@id": SITE + "/#website" };
const pageUrl = (page) => SITE + href(seo[page].path);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function webPage(page, type, extra) {
  const s = seo[page], url = pageUrl(page);
  const node = Object.assign({
    "@type": type || "WebPage",
    "@id": url + "#webpage",
    url, name: s.title, description: s.description,
    isPartOf: WEBSITE, about: STUDIO, inLanguage: "en-IN",
    primaryImageOfPage: { "@type": "ImageObject", url: SITE + "/assets/og/og-card.png" }
  }, extra || {});
  if (page !== "home") node.breadcrumb = { "@id": url + "#breadcrumb" };
  return node;
}
function crumbs(page, label) {
  const url = pageUrl(page);
  return {
    "@type": "BreadcrumbList", "@id": url + "#breadcrumb",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: label, item: url }
    ]
  };
}
const offer = (name, price, description, url) => ({
  "@type": "Offer", name, price: String(price), priceCurrency: "INR", description,
  url: url || SITE + "/pricing/", seller: STUDIO, availability: "https://schema.org/InStock",
  itemOffered: { "@type": "Service", name, provider: STUDIO }
});

const LD = {
  home: () => [webPage("home")],
  work: () => [
    webPage("work", "CollectionPage", { mainEntity: { "@id": pageUrl("work") + "#projects" } }), crumbs("work", "Work"),
    {
      "@type": "ItemList", "@id": pageUrl("work") + "#projects", name: "Websites built by Krasis",
      itemListElement: projects.map((x, i) => ({
        "@type": "ListItem", position: i + 1,
        item: { "@type": "CreativeWork", name: txt(x.fullName) + " website", genre: x.category, description: txt(x.type) + " designed and built by Krasis", creator: STUDIO, dateCreated: txt(x.year), keywords: x.services.join(", ") }
      }))
    }
  ],
  services: () => [
    webPage("services", "WebPage", { mainEntity: { "@id": pageUrl("services") + "#services" } }), crumbs("services", "Services"),
    {
      "@type": "ItemList", "@id": pageUrl("services") + "#services", name: "Krasis services",
      itemListElement: copy.intro.services.map((x, i) => ({
        "@type": "ListItem", position: i + 1,
        item: { "@type": "Service", name: x.title, serviceType: x.title, description: cap(x.text) + ".", provider: STUDIO, areaServed: "Worldwide", url: pageUrl("services") }
      }))
    }
  ],
  process: () => [
    webPage("process", "WebPage", { mainEntity: { "@id": pageUrl("process") + "#howto" } }), crumbs("process", "Process"),
    {
      "@type": "HowTo", "@id": pageUrl("process") + "#howto", name: "How Krasis builds a website",
      description: "The six steps Krasis follows for every website, from the first conversation to launch and handover.",
      step: copy.process.steps.map((x, i) => ({ "@type": "HowToStep", position: i + 1, name: x.title, text: x.text, url: pageUrl("process") + "#pp-" + i }))
    }
  ],
  pricing: () => [
    webPage("pricing", "WebPage", { mainEntity: { "@id": pageUrl("pricing") + "#plans" } }), crumbs("pricing", "Pricing"),
    {
      "@type": "OfferCatalog", "@id": pageUrl("pricing") + "#plans", name: "Krasis website plans and add-ons",
      description: QUOTE.depositNote,
      itemListElement: QUOTE.packages.map((pk) => offer(pk.name + " website", pk.price, pk.tagline + " Includes: " + pk.features.concat(pk.extras).join("; ") + "."))
        .concat(QUOTE.categories.filter((c) => c.id !== "premium").map((c) => ({
          "@type": "OfferCatalog", name: c.name,
          itemListElement: c.items.map((it) => offer(it.name, it.price, it.desc + (it.unit ? " Price is " + it.unit + "." : ""), SITE + "/book/"))
        })))
    }
  ],
  about: () => [webPage("about", "AboutPage", { mainEntity: STUDIO, mentions: copy.about.founders.map((f) => ({ "@id": pageUrl(f.page) + "#person" })) }), crumbs("about", "About")],
  founderArrth: () => founderLd(0),
  founderDhruv: () => founderLd(1),
  faq: () => [
    webPage("faq", "FAQPage", {
      mainEntity: faqItems().map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } }))
    }),
    crumbs("faq", "FAQ")
  ],
  pune: () => [
    webPage("pune", "WebPage", { mainEntity: { "@id": pageUrl("pune") + "#service" } }), crumbs("pune", "Web design in Pune"),
    {
      "@type": "Service", "@id": pageUrl("pune") + "#service",
      name: "Website design and development in Pune", serviceType: "Website design and development",
      description: copy.pune.lead, provider: STUDIO, url: pageUrl("pune"),
      areaServed: [{ "@type": "City", name: "Pune" }, { "@type": "State", name: "Maharashtra" }],
      offers: QUOTE.packages.map((pk) => ({ "@type": "Offer", name: pk.name + " website", price: String(pk.price), priceCurrency: "INR", url: SITE + "/pricing/" }))
    },
    {
      "@type": "FAQPage", "@id": pageUrl("pune") + "#faq", isPartOf: { "@id": pageUrl("pune") + "#webpage" },
      mainEntity: copy.pune.faq.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } }))
    }
  ],
  contact: () => [webPage("contact", "ContactPage", { mainEntity: STUDIO }), crumbs("contact", "Contact")],
  notfound: () => null
};

// Founder pages: a ProfilePage about one Person who co-founded the studio
function founderLd(i) {
  const f = copy.about.founders[i], partner = copy.about.founders[1 - i];
  const url = pageUrl(f.page);
  return [
    webPage(f.page, "ProfilePage", { mainEntity: { "@id": url + "#person" }, about: { "@id": url + "#person" } }),
    {
      "@type": "Person", "@id": url + "#person", name: f.name, jobTitle: f.role, url,
      description: `${f.name} is a co-founder of Krasis, a web design studio in Pune, India, which ${f.name.split(" ")[0]} founded with ${partner.name}.`,
      worksFor: STUDIO, affiliation: STUDIO, colleague: { "@id": pageUrl(partner.page) + "#person" }
    },
    crumbs(f.page, f.name)
  ];
}

function pageLd(page) {
  const graph = LD[page] ? LD[page]() : null;
  const open = "<!-- PAGE-LD:START (generated by tools/build-pages.js: this page's own structured data) -->";
  if (!graph) return open + "\n  <!-- PAGE-LD:END -->";
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2).replace(/<\//g, "<\\/").replace(/\n/g, "\n  ");
  return open + `\n  <script type="application/ld+json">\n  ${json}\n  </script>\n  <!-- PAGE-LD:END -->`;
}

// ---------- Template handling ----------
const template = read("index.html");

function setMeta(html, page) {
  const s = seo[page];
  const url = s.path === null ? SITE + "/" : SITE + href(s.path);
  const rep = (re, val) => {
    if (!re.test(html)) throw new Error("Template is missing " + re);
    html = html.replace(re, val);
  };
  rep(/<title>[\s\S]*?<\/title>/, `<title>${esc(s.title)}</title>`);
  rep(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(s.description)}">`);
  rep(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(s.title)}">`);
  rep(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(s.description)}">`);
  rep(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  rep(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(s.title)}">`);
  rep(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(s.description)}">`);
  rep(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  if (page === "notfound") {
    rep(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="noindex">`);
    html = html.replace(/\n  <link rel="canonical"[^>]*>/, "");
  }
  rep(/<!-- PAGE-LD:START[\s\S]*?<!-- PAGE-LD:END -->/, pageLd(page));
  return html;
}

function setBody(html, page) {
  const block = `<!-- SEO:START (generated by tools/build-pages.js; replaced by the live view once JavaScript runs) -->\n` +
    `    <div class="seo-text">${navLinks()}${BODY[page]()}<p>© 2026 Krasis. Founded by ${founderLinks()}. ${esc(config.location)}</p><p><a href="/legal/krasis-terms-and-conditions.pdf">Terms and conditions (PDF)</a> · <a href="/legal/krasis-privacy-policy.pdf">Privacy policy (PDF)</a></p></div>\n    <!-- SEO:END -->`;
  const re = /<!-- SEO:START[\s\S]*?<!-- SEO:END -->/;
  if (!re.test(html)) throw new Error("Template is missing the SEO:START/END markers");
  return html.replace(re, block);
}

// Asset paths: "./x" works at the root; one folder down needs "../x"; 404.html can be served at any depth.
const rebase = (html, prefix) => html.replace(/(href|src)="\.\/(?!\/)/g, `$1="${prefix}`);

// ---------- Write everything ----------
let built = [];
write("index.html", setBody(setMeta(template, "home"), "home"));
built.push("index.html");

Object.keys(seo).forEach((page) => {
  const s = seo[page];
  if (page === "home" || s.path === null || s.standalone) return;
  const out = rebase(setBody(setMeta(template, page), page), "../");
  write(`${s.path}/index.html`, out);
  built.push(`${s.path}/index.html`);
});

write("404.html", rebase(setBody(setMeta(template, "notfound"), "notfound"), "/"));
built.push("404.html");

const today = new Date().toISOString().slice(0, 10);
const urls = Object.values(seo).filter((s) => s.path !== null)
  .map((s) => `  <url><loc>${SITE}${href(s.path)}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${s.path ? "0.8" : "1.0"}</priority></url>`);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generated by tools/build-pages.js -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
built.push("sitemap.xml");

// ---------- llms.txt and llms-full.txt (plain Markdown for AI assistants; llmstxt.org) ----------
const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
const md = (t) => String(t).replace(/\s+/g, " ").trim();
const pagesList = Object.keys(seo).filter((k) => seo[k].path !== null)
  .map((k) => `- [${md(seo[k].title)}](${SITE}${href(seo[k].path)}): ${md(seo[k].description)}`).join("\n");
const factsList = copy.faq.facts.map((f) => `- ${f.k}: ${f.v}`).join("\n");
const addons = QUOTE.categories.filter((c) => c.id !== "premium")
  .map((c) => `### ${c.name}\n\n` + c.items.map((it) => `- ${it.name}: ${inr(it.price)}${it.unit ? " " + it.unit : ""}. ${md(it.desc)}`).join("\n")).join("\n\n");
const intro =
  `# Krasis\n\n> ${md(seo.home.description)}\n\n` +
  `Krasis (${SITE}), also called Krasis Web Design Studio, Pune, is a boutique web design and development studio based in Pune, Maharashtra, India. It is not connected to other companies named Krasis. ` +
  `It was founded by ${founderNames()}, who run it together as co-founders. ` +
  `It designs and hand-builds custom websites with cinematic, scroll-driven animation for restaurants, bars, retail brands, creative studios and growing businesses, and takes on projects from anywhere. ` +
  `Contact: ${config.email}. Instagram: @${config.instagram} (https://www.instagram.com/${config.instagram}).\n\n` +
  `## Key facts\n\n${factsList}\n- Clients include: ${projects.map((x) => txt(x.fullName)).join(", ")}\n\n`;

write("llms.txt", intro +
  `## Pages\n\n${pagesList}\n\n` +
  `## Pricing\n\n` + QUOTE.packages.map((pk) => `- ${pk.name}: ${inr(pk.price)}. ${md(pk.tagline)}`).join("\n") + `\n- ${md(QUOTE.depositNote)}\n\n` +
  `## Common questions\n\n` + faqItems().map((it) => `- ${it.q} ${md(it.a)}`).join("\n") + `\n\n` +
  `## Optional\n\n- [Full site text and every FAQ answer](${SITE}/llms-full.txt): everything on krasis.in as one Markdown file\n`);
built.push("llms.txt");

write("llms-full.txt", intro +
  `## About\n\n${md(copy.about.title)} ${md(copy.about.lead)}\n\n` + copy.about.story.map(md).join("\n\n") + `\n\n## Founders\n\nKrasis was founded by ${founderNames()}.\n\n` + copy.about.founders.map((f) => `- ${f.name}: ${f.role}, Krasis (${SITE}${href(f.path)})`).join("\n") + `\n\n${md(copy.about.foundersNote)}\n\n` +
  `## Services\n\n${md(copy.intro.body)}\n\n` + copy.intro.services.map((x) => `- ${x.title}: ${cap(x.text)}.`).join("\n") + `\n\n${md(copy.intro.closing)}\n\n` +
  `## Work\n\n` + projects.map((x) => `- ${txt(x.fullName)} (${x.category}, ${txt(x.year)}): ${txt(x.type)}. ${x.services.join(", ")}.`).join("\n") + `\n\n` +
  `## Process\n\n` + copy.process.steps.map((x) => `${Number(x.n)}. ${x.title}: ${x.text}`).join("\n") + `\n\n` +
  `## Pricing\n\n` + QUOTE.packages.map((pk) => `### ${pk.name}: ${inr(pk.price)}\n\n${md(pk.tagline)}\n\n` + pk.features.concat(pk.extras).map((f) => `- ${f}`).join("\n")).join("\n\n") +
  `\n\n${md(QUOTE.depositNote)}\n\n## Add-ons (build a quote at ${SITE}/book/)\n\n${addons}\n\n` +
  `## Why Krasis\n\n${md(copy.why.opening)}\n\n` + copy.why.contrasts.map(md).join("\n\n") + `\n\n${md(copy.why.pivot)}\n\n` + copy.why.principles.map((x) => `- ${x}`).join("\n") + `\n\n` +
  `## Vision\n\n${md(copy.vision)}\n\n## Mission\n\n${md(copy.mission)}\n\n` +
  (reviews.length ? `## Client reviews\n\n` + reviews.map((r) => `- ${txt(K.projectBySlug(r.slug).fullName)} (${r.rating} out of 5): "${md(r.quote)}"`).join("\n") + `\n\n` : "") +
  `## Frequently asked questions\n\n` + copy.faq.groups.map((g) => `### ${g.title}\n\n` + g.items.map((it) => `**${it.q}**\n\n${it.a}`).join("\n\n")).join("\n\n") + `\n\n` +
  `## Contact\n\n- Email: ${config.email}\n- Instagram: @${config.instagram}\n- Book: ${SITE}/book/\n- Location: ${config.location}\n`);
built.push("llms-full.txt");

console.log("Built:\n  " + built.join("\n  "));
