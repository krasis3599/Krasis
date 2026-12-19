/*
  pages/pune.js — Web design in Pune (/web-design-pune/): for people searching for a website company
  in Pune. Who we build for, what a website costs, why a studio, and short Pune questions.
  Copy lives in data/copy.js (copy.pune); tools/build-pages.js turns the questions into FAQPage data.
  Depends on: utils.js, ui.js, data/copy.js, data/projects.js.
*/
(function (K) {
  K.pages = K.pages || {};

  K.pages.pune = {
    render: function () {
      var c = K.copy.pune;
      var who = c.who.map(function (w, i) {
        return '<li class="faq-item"><span class="label faq-item__n">' + K.pad(i + 1) + "</span>" +
          '<div class="faq-item__body"><h3 class="h3 faq-item__q" data-anim="lines">' + K.esc(w.t) + "</h3>" +
          '<p class="body faq-item__a" data-anim="fade">' + K.esc(w.d) + "</p></div></li>";
      }).join("");
      var qs = c.faq.map(function (it, i) {
        return '<li class="faq-item"><span class="label faq-item__n">' + K.pad(i + 1) + "</span>" +
          '<div class="faq-item__body"><h3 class="h3 faq-item__q" data-anim="lines">' + K.esc(it.q) + "</h3>" +
          '<p class="body faq-item__a" data-anim="fade">' + K.esc(it.a) + "</p></div></li>";
      }).join("");

      return '<section class="page-hero section" aria-labelledby="pune-h1">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h1 class="display page-hero__title c-1-12" id="pune-h1" data-anim="lines" data-manual>' + K.brk(c.title) + "</h1>" +
        '<p class="lead c-6-12 mt-m" data-anim="fade">' + K.esc(c.lead) + "</p>" +
        '<div class="c-6-12 mt-l" data-anim="fade">' + K.ui.ctaPair() + "</div>" +
        "</div></section>" +

        '<section class="section section--tight faq-group" aria-labelledby="pune-who">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h2 class="label faq-group__title" id="pune-who">01 — ' + K.esc(c.whoTitle) + "</h2>" +
        '<ol class="faq-list">' + who + "</ol></div></section>" +

        '<section class="section section--tight faq-group" aria-labelledby="pune-cost">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h2 class="label faq-group__title" id="pune-cost">02 — ' + K.esc(c.costTitle) + "</h2>" +
        '<div class="faq-list"><p class="lead pune-cost" data-anim="fade">' + K.esc(c.cost) + "</p>" +
        '<div class="mt-m" data-anim="fade">' + K.ui.btn("See pricing", K.link("pricing"), { cls: "btn--ghost" }) + "</div></div>" +
        "</div></section>" +

        '<section class="section section--tight faq-group" aria-labelledby="pune-why">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h2 class="label faq-group__title" id="pune-why">03 — ' + K.esc(c.whyTitle) + "</h2>" +
        '<ul class="practice faq-list" data-anim="stagger">' + c.why.map(function (t) {
          return "<li>" + K.ui.star() + "<span>" + K.esc(t) + "</span></li>";
        }).join("") + "</ul></div></section>" +

        '<section class="section section--tight faq-group" aria-labelledby="pune-q">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h2 class="label faq-group__title" id="pune-q">04 — Questions from Pune</h2>' +
        '<ol class="faq-list">' + qs + "</ol></div></section>" +

        '<section class="section"><div class="container grid">' +
        '<p class="h2 c-1-9" data-anim="lines">Let\'s build your Pune website.</p>' +
        '<div class="c-1-9 mt-m" data-anim="fade">' + K.ui.ctaPair() + "</div>" +
        "</div></section>";
    },
    mount: function () {},
    intro: function (root) { K.reveal.play(K.$(".page-hero__title", root)); }
  };
})(window.KRASIS);
