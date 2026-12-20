/*
  pages/founder.js — one page per co-founder (/arrth-shelke/, /dhruv-shelke/), so a search for either name
  lands on them as co-founders of Krasis. Large type only, no photos. Facts come from the site's own copy
  (copy.about, projects); nothing here is written about a founder that the site doesn't already say.
  Depends on: utils.js, ui.js, squares.js, data/copy.js, data/projects.js.
*/
(function (K) {
  K.pages = K.pages || {};

  function nameHtml(name) {
    var parts = String(name).split(" ");
    var last = parts.length > 1 ? parts.pop() : "";
    return K.esc(parts.join(" ")) + (last ? ' <em class="serif">' + K.esc(last) + "</em>" : "");
  }
  function clients() {
    var names = K.projects.map(function (p) { return p.fullName; });
    return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
  }

  // Copy for a founder's page, built from facts already on the site
  K.founderCopy = function (f, partner) {
    var first = f.name.split(" ")[0];
    return {
      label: f.role + " of Krasis",
      lead: f.name + " is a co-founder of Krasis, a boutique web design and development studio in Pune, India. " +
        first + " started Krasis with " + partner.name + ": two teenagers with a goal to change websites forever.",
      studioTitle: "The studio " + first + " co-founded",
      studio: [
        K.copy.about.story[1],
        "Krasis has designed and built websites for " + clients() + "."
      ],
      direct: "When you work with Krasis, you work with " + first + " and " + partner.name.split(" ")[0] + " directly. No account managers, no middlemen."
    };
  };

  function page(index) {
    return {
      render: function () {
        var list = K.copy.about.founders;
        var f = list[index], partner = list[1 - index];
        var c = K.founderCopy(f, partner);
        return '<section class="page-hero section about-hero founder-hero" aria-labelledby="founder-h1">' +
          K.ui.rule() +
          '<div class="about__squares" aria-hidden="true"></div>' +
          '<div class="container grid">' +
          '<p class="label c-1-5" data-anim="fade">' + K.esc(c.label) + "</p>" +
          '<h1 class="display page-hero__title founder-hero__title c-1-12 mt-s" id="founder-h1" data-anim="lines" data-manual data-label="' + K.esc(f.name + ", " + f.role + " of Krasis") + '">' + nameHtml(f.name) + "</h1>" +
          '<p class="lead c-5-11 mt-l" data-anim="fade">' + K.esc(c.lead) + "</p>" +
          "</div></section>" +

          '<section class="section" aria-labelledby="founder-studio">' + K.ui.rule() +
          '<div class="container grid">' +
          '<h2 class="h2 c-1-9" id="founder-studio" data-anim="lines">' + K.esc(c.studioTitle) + "</h2>" +
          '<div class="c-6-12 mt-m about-story__body">' +
          c.studio.map(function (t) { return '<p class="body" data-anim="fade">' + K.esc(t) + "</p>"; }).join("") +
          "</div>" +
          '<p class="h3 c-2-10 mt-xl" data-anim="lines">' + K.esc(c.direct) + "</p>" +
          '<div class="c-2-10 mt-l founder-links" data-anim="fade">' +
          K.ui.btn("Meet " + partner.name, K.link(partner.path), { cls: "btn--ghost" }) +
          K.ui.btn("Read the Krasis story", K.link("about"), { cls: "btn--ghost" }) +
          K.ui.btn("See the work", K.link("work"), { cls: "btn--ghost" }) +
          "</div>" +
          "</div></section>";
      },
      mount: function (root) {
        var s = K.squares.mount(K.$(".about__squares", root), { count: 26, cx: 0.84, cy: 0.3, spread: 0.3 });
        K.onLeave(s.destroy);
      },
      intro: function (root) { K.reveal.play(K.$(".page-hero__title", root)); }
    };
  }

  K.pages.founderArrth = page(0);
  K.pages.founderDhruv = page(1);
})(window.KRASIS);
