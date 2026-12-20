/*
  data/reviews.js — client reviews shown on Home (section 06, "Five brands. Five stars.").
  Depends on: config.js (window.KRASIS), data/projects.js (logo, category and name come from there by slug).

  To add, edit or remove a review:
  - slug:   the client's slug in data/projects.js (its logo, name and category are reused from there)
  - rating: whole stars out of 5, exactly as the client gave it
  - quote:  the client's own words, copied exactly. Never write or polish a review for a client.
  Order here is the order on the page. The section hides itself when this list is empty.
  After editing, run `node tools/build-pages.js` so the crawler copy stays in step.
*/
(function (K) {
  K.reviews = {
    label: "Client reviews",
    title: "Five brands. Five stars.",
    lead: "In their own words.",
    items: [
      {
        slug: "1bhk",
        rating: 5,
        quote: "Working with Krasis was a great experience. They understood the vision for our brand and translated it into a clean, modern website. The overall design and attention to detail made the process enjoyable. Really happy with the result!"
      },
      {
        slug: "2bhk",
        rating: 5,
        quote: "Krasis did an excellent job bringing our website to life. The design feels professional, the layout is easy to navigate, and the final result reflects our brand well. Communication throughout the process was smooth. Highly recommended!"
      },
      {
        slug: "ballr",
        rating: 5,
        quote: "Great experience working with the Krasis team! They delivered a website with a modern look and a strong visual identity. We appreciated the effort put into the design and the overall experience. Definitely a studio worth considering."
      },
      {
        slug: "home-decor",
        rating: 5,
        quote: "Krasis understood the importance of creating a website that showcases our brand effectively. The result was elegant, visually appealing and professionally presented. We are very pleased with the outcome and would happily recommend their services."
      },
      {
        slug: "luminae",
        rating: 5,
        quote: "A smooth and satisfying experience from start to finish. Krasis brought a fresh perspective to our website and created something that feels polished and thoughtfully designed. Their work made a positive impression on us. Five stars!"
      }
    ]
  };
})(window.KRASIS);
