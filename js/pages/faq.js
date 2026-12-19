/*
  pages/faq.js — FAQ (/faq/): "at a glance" key facts, then every question grouped by topic with the
  answer always visible (no accordions, so people, search engines and AI assistants read the same text).
  Questions and answers live in data/copy.js (copy.faq); tools/build-pages.js turns the same data into
  FAQPage structured data, llms.txt and llms-full.txt.
  Depends on: utils.js, ui.js, data/copy.js.
*/
(function (K) {
  K.pages = K.pages || {};

  K.pages.faq = {
    render: function () {
      var c = K.copy.faq;
      var n = 0;
      var facts = c.facts.map(function (f) {
        return '<div class="faq-fact"><dt class="label">' + K.esc(f.k) + '</dt><dd>' + K.esc(f.v) + "</dd></div>";
      }).join("");

      var groups = c.groups.map(function (g, gi) {
        var items = g.items.map(function (it) {
          n += 1;
          var id = "faq-q-" + n;
          return '<li class="faq-item" aria-labelledby="' + id + '">' +
            '<span class="label faq-item__n">' + K.pad(n) + "</span>" +
            '<div class="faq-item__body">' +
            '<h3 class="h3 faq-item__q" id="' + id + '" data-anim="lines">' + K.esc(it.q) + "</h3>" +
            '<p class="body faq-item__a" data-anim="fade">' + K.esc(it.a) + "</p>" +
            "</div></li>";
        }).join("");
        return '<section class="section section--tight faq-group" aria-labelledby="faq-g-' + gi + '">' + K.ui.rule() +
          '<div class="container grid">' +
          '<h2 class="label faq-group__title" id="faq-g-' + gi + '">' + K.pad(gi + 1) + " — " + K.esc(g.title) + "</h2>" +
          '<ol class="faq-list">' + items + "</ol>" +
          "</div></section>";
      }).join("");

      return '<section class="page-hero section" aria-labelledby="faq-h1">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h1 class="display page-hero__title c-1-12" id="faq-h1" data-anim="lines" data-manual>' + K.brk(c.title) + "</h1>" +
        '<p class="lead c-6-12 mt-m" data-anim="fade">' + K.esc(c.lead) + "</p>" +
        '<div class="c-1-12 mt-xl"><h2 class="label">Krasis at a glance</h2>' +
        '<dl class="faq-facts mt-s" data-anim="stagger">' + facts + "</dl></div>" +
        "</div></section>" +
        groups +
        '<section class="section"><div class="container grid">' +
        '<p class="h2 c-1-9" data-anim="lines">Still have a question?</p>' +
        '<div class="c-1-9 mt-m" data-anim="fade">' + K.ui.ctaPair() + "</div>" +
        "</div></section>";
    },
    mount: function () {},
    intro: function (root) { K.reveal.play(K.$(".page-hero__title", root)); }
  };
})(window.KRASIS);
