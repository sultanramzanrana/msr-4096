// MSR 4096 — project category filters (progressive enhancement).
(function () {
  var grid = document.getElementById("project-grid");
  if (!grid) return;
  var buttons = document.querySelectorAll(".filter[data-filter]");
  var count = document.getElementById("project-count");
  var cards = grid.querySelectorAll(".card[data-cat]");
  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var f = btn.getAttribute("data-filter");
      buttons.forEach(function (b) { b.classList.toggle("is-on", b === btn); });
      var shown = 0;
      cards.forEach(function (card) {
        var show = f === "all" || card.getAttribute("data-cat") === f;
        card.hidden = !show;
        if (show) shown += 1;
      });
      if (count) count.textContent = "Showing " + shown + " of " + cards.length;
    });
  });
})();
