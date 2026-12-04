/* Old Road preview — on-page edit mode (preview only; remove before launch)

   For going through the site on a call. It does nothing for normal visitors.
   Open any page with ?edit once to switch it on for this browser (?edit=0 to switch it off).

   When on, a small bar appears bottom-left:
     Edit text  — click any heading, paragraph, button, menu link or offer and type.
                  Enter finishes, Esc cancels. The same wording elsewhere updates too.
     Highlight  — click any photo, icon, text or box to ring it, then type an optional note.
                  Click it again to remove the ring.
     + Note     — jot a note for anything that isn't text (in edit mode, click a photo to note it).
     Changes    — list of everything changed, with Undo, Copy and Reset.

   Edits are kept in this browser only (localStorage), so they survive reloads and moving
   between pages, but nobody else sees them and the real files are untouched. Use Copy to
   get the list, then apply it to the HTML / data/offers.js. */
(function () {
  "use strict";

  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { return null; }
  }
  var q = new URLSearchParams(location.search);
  if (q.has("edit")) store("orp-edit", q.get("edit") === "0" ? null : "1");
  if (store("orp-edit") !== "1") return;

  var SEL = "h1,h2,h3,p,address,figcaption,.btn,.main-nav a,.footer-nav a,.head-link,.cat-more";
  var KEY = "orp-edits";
  var PAGE = /paint\.html$/.test(location.pathname) ? "Paint page"
    : /offers\.html$/.test(location.pathname) ? "Offers page" : /wallpaper\.html$/.test(location.pathname) ? "Wallpaper page"
    : /supplies\.html$/.test(location.pathname) ? "Supplies page" : "Homepage";

  function norm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function shown(el) { return norm(el.innerText) || norm(el.textContent); }

  var data;
  try { data = JSON.parse(store(KEY) || "{}") || {}; } catch (e) { data = {}; }
  data.text = data.text || {};
  data.notes = data.notes || [];
  data.marks = data.marks || [];

  /* Buttons and "more" links carry an icon or arrow: edit only the words, so it can't be deleted. */
  function textOnly(el) {
    var icon = el.querySelector(":scope > svg, :scope > [aria-hidden]");
    if (!icon) return el;
    var span = document.createElement("span");
    var words = Array.prototype.filter.call(el.childNodes, function (n) {
      if (n.nodeType === 3) return !!norm(n.textContent);
      return n.nodeType === 1 && n !== icon;
    });
    if (!words.length) return el;
    el.insertBefore(span, words[0]);
    words.forEach(function (n) { span.appendChild(n); });
    if (!span.children.length) span.textContent = norm(span.textContent);
    if (icon.tagName.toLowerCase() !== "svg") span.insertAdjacentText("afterend", " ");
    return span;
  }

  /* Everything editable, keyed by its tag and original wording so the same line
     (menu links, the contact block, an offer on both pages) stays in step everywhere. */
  var items = [];
  Array.prototype.forEach.call(document.querySelectorAll(SEL), function (el) {
    if (el.classList.contains("skip") || el.classList.contains("offer-empty")) return;
    if (el.parentElement && el.parentElement.closest(SEL)) return;
    if (el.classList.contains("btn-phone")) return;
    var t = norm(el.textContent);
    if (!t) return;
    var tag = el.tagName.toLowerCase();
    el = textOnly(el);
    t = norm(el.textContent);
    items.push({ el: el, tag: tag, key: tag + "|" + t, origHTML: el.innerHTML, origText: t, origShown: shown(el) });
  });

  var editing = false;

  function apply() {
    items.forEach(function (it) {
      var e = data.text[it.key];
      var html = e ? e.html : it.origHTML;
      if (document.activeElement !== it.el && it.el.innerHTML !== html) it.el.innerHTML = html;
      it.el.classList.toggle("orp-changed", !!e);
    });
  }

  function save() {
    store(KEY, JSON.stringify(data));
    apply();
    showMarks();
    refresh();
  }

  function commit(it) {
    var now = norm(it.el.textContent);
    if (now === it.origText) {
      delete data.text[it.key];
    } else {
      if (!now) it.el.innerHTML = "";
      data.text[it.key] = { tag: it.tag, was: it.origShown, now: now ? shown(it.el) : "", html: it.el.innerHTML, page: PAGE };
    }
    save();
  }

  items.forEach(function (it) {
    var before = "";
    it.el.addEventListener("focus", function () { before = it.el.innerHTML; });
    it.el.addEventListener("blur", function () { if (editing) commit(it); });
    it.el.addEventListener("keydown", function (e) {
      if (!editing) return;
      if (e.key === "Enter") { e.preventDefault(); it.el.blur(); }
      else if (e.key === "Escape") { e.preventDefault(); it.el.innerHTML = before; it.el.blur(); }
    });
    it.el.addEventListener("paste", function (e) {
      if (!editing) return;
      e.preventDefault();
      var text = (e.clipboardData || window.clipboardData).getData("text");
      document.execCommand("insertText", false, norm(text));
    });
  });

  function setEditing(on) {
    if (on && marking) setMarking(false);
    editing = on;
    document.documentElement.classList.toggle("orp-editing", on);
    items.forEach(function (it) {
      if (on) { it.el.setAttribute("contenteditable", "true"); it.el.setAttribute("spellcheck", "true"); }
      else { it.el.removeAttribute("contenteditable"); it.el.removeAttribute("spellcheck"); }
    });
    refresh();
  }

  function addNote(about) {
    var note = window.prompt(about ? "Note for " + about + ":" : "Note for the " + PAGE.toLowerCase() + ":");
    if (!norm(note)) return;
    data.notes.push({ page: PAGE, about: about || "", note: norm(note) });
    save();
  }

  /* ---------- Highlight ---------- */
  var marking = false;

  function pathOf(n) {
    var parts = [];
    while (n && n !== document.body) {
      var i = 1, s = n;
      while ((s = s.previousElementSibling)) if (s.tagName === n.tagName) i++;
      parts.unshift(n.tagName.toLowerCase() + ":nth-of-type(" + i + ")");
      n = n.parentElement;
    }
    return "body>" + parts.join(">");
  }

  var BOXES = "div,section,article,figure,header,footer,nav,ul,ol";

  function describe(n) {
    var tag = n.tagName.toLowerCase();
    if (tag === "img") return "photo " + (n.getAttribute("src") || "").split("?")[0].split("/").pop();
    var near = n.closest("a,button,li,article,section");
    var words = shown(n) || (near ? shown(near) : "");
    if (words.length > 60) words = words.slice(0, 60) + "…";
    return (tag === "svg" ? "icon by " : n.matches(BOXES) ? "box starting " : "text ") + '"' + words + '"';
  }

  /* The thing under the pointer: a photo, icon or line of text, otherwise the box clicked in.
     The big top photo sits behind the heading block, so look through to it. */
  function pick(e) {
    var hit = e.target.closest("img,svg," + SEL + ",li,small");
    if (hit) return hit;
    var under = document.elementsFromPoint(e.clientX, e.clientY).filter(function (n) { return n.tagName === "IMG"; });
    return under[0] || e.target.closest(BOXES);
  }

  function showMarks() {
    Array.prototype.forEach.call(document.querySelectorAll(".orp-mark"), function (n) { n.classList.remove("orp-mark"); });
    data.marks.forEach(function (m) {
      if (m.page !== PAGE) return;
      var n = document.querySelector(m.path);
      if (n) n.classList.add("orp-mark");
    });
  }

  var card = null, hovered = null;

  function indexOfMark(path) {
    for (var i = 0; i < data.marks.length; i++) if (data.marks[i].page === PAGE && data.marks[i].path === path) return i;
    return -1;
  }

  function closeCard() { if (card) { card.remove(); card = null; } }

  /* A small panel (no browser pop-ups, which can be silently blocked) for the ringed item. */
  function openCard(n) {
    closeCard();
    var mark = data.marks[indexOfMark(pathOf(n))];
    if (!mark) return;
    card = el("div", "orp-panel");
    card.appendChild(el("h4", null, "Highlighted " + mark.about));
    var input = el("input"); input.type = "text"; input.value = mark.note; input.placeholder = "Add a note (optional)";
    input.addEventListener("input", function () { mark.note = norm(input.value); store(KEY, JSON.stringify(data)); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { closeCard(); refresh(); } });
    card.appendChild(input);
    var actions = el("div", "orp-actions");
    function button(label, fn) { var x = el("button", null, label); x.type = "button"; x.addEventListener("click", fn); actions.appendChild(x); }
    var up = n.parentElement && n.parentElement.closest(BOXES);
    if (up) button("Bigger box", function () {
      var i = indexOfMark(pathOf(n)), note = data.marks[i].note;
      data.marks.splice(i, 1);
      var j = indexOfMark(pathOf(up));
      if (j < 0) data.marks.push({ page: PAGE, path: pathOf(up), about: describe(up), note: note });
      save(); openCard(up);
    });
    button("Remove", function () { data.marks.splice(indexOfMark(pathOf(n)), 1); closeCard(); save(); });
    button("OK", function () { closeCard(); refresh(); });
    card.appendChild(actions);
    panel.hidden = true;
    bar.insertBefore(card, row);
  }

  function toggleMark(n) {
    var path = pathOf(n);
    var at = indexOfMark(path);
    if (at >= 0) { data.marks.splice(at, 1); closeCard(); save(); return; }
    data.marks.push({ page: PAGE, path: path, about: describe(n), note: "" });
    save();
    openCard(n);
  }

  function hover(n) {
    if (hovered) hovered.classList.remove("orp-hover");
    hovered = n;
    if (n) n.classList.add("orp-hover");
  }

  window.addEventListener("mousemove", function (e) {
    if (!marking) return;
    hover(!e.target.closest || e.target.closest(".orp-bar") ? null : pick(e));
  }, true);

  function setMarking(on) {
    if (on && editing) setEditing(false);
    marking = on;
    if (!on) { hover(null); closeCard(); }
    document.documentElement.classList.toggle("orp-marking", on);
    refresh();
  }

  window.addEventListener("click", function (e) {
    if (!marking || !e.target.closest || e.target.closest(".orp-bar")) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var n = pick(e);
    if (n) toggleMark(n);
  }, true);

  /* While editing: links don't navigate (so their wording can be clicked), photos take a note. */
  window.addEventListener("click", function (e) {
    if (!editing) return;
    var t = e.target && e.target.closest ? e.target : null;
    if (!t || t.closest(".orp-bar")) return;
    if (t.tagName === "IMG") {
      e.preventDefault(); e.stopPropagation();
      var src = (t.getAttribute("src") || "").split("?")[0].split("/").pop();
      addNote("photo " + src);
      return;
    }
    if (t.closest("a")) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ---------- Export ---------- */
  function exportText() {
    var out = ["OLD ROAD PREVIEW — EDITS FROM CALL (" + new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) + ")", ""];
    var keys = Object.keys(data.text);
    out.push("TEXT CHANGES (" + keys.length + ")");
    keys.forEach(function (k, i) {
      var e = data.text[k];
      out.push((i + 1) + ". [" + e.page + "] <" + e.tag + ">");
      out.push("   was: " + e.was);
      out.push("   now: " + (e.now || "(removed)"));
    });
    out.push("", "HIGHLIGHTS (" + data.marks.length + ")");
    data.marks.forEach(function (m, i) {
      out.push((i + 1) + ". [" + m.page + "] " + m.about + (m.note ? " — " + m.note : ""));
    });
    out.push("", "NOTES (" + data.notes.length + ")");
    data.notes.forEach(function (n, i) {
      out.push((i + 1) + ". [" + n.page + "]" + (n.about ? " " + n.about + ":" : "") + " " + n.note);
    });
    return out.join("\n");
  }

  function copy(text, btn) {
    function done() { var old = btn.textContent; btn.textContent = "Copied"; setTimeout(function () { btn.textContent = old; }, 1500); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { window.prompt("Copy this:", text); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  /* ---------- Bar ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var style = el("style");
  style.textContent =
    ".orp-bar{position:fixed;left:12px;bottom:12px;z-index:2147483000;font:600 14px/1.2 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#fff;max-width:calc(100vw - 24px)}" +
    ".orp-row{display:flex;gap:6px;flex-wrap:wrap;background:#111c;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);background:rgba(17,24,39,.92);padding:6px;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.3)}" +
    ".orp-bar button{font:inherit;color:#fff;background:rgba(255,255,255,.14);border:0;border-radius:8px;padding:9px 12px;cursor:pointer}" +
    ".orp-bar button:hover{background:rgba(255,255,255,.26)}" +
    ".orp-bar button.orp-on{background:#f5b400;color:#111}" +
    ".orp-panel{background:#fff;color:#111;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.3);padding:12px;margin-bottom:8px;width:min(440px,calc(100vw - 24px));max-height:60vh;overflow:auto;font-weight:400}" +
    ".orp-panel h4{margin:0 0 8px;font:700 14px/1.2 inherit;font-family:inherit}" +
    ".orp-panel ol{margin:0 0 10px;padding:0;list-style:none}" +
    ".orp-panel li{border-top:1px solid #e5e7eb;padding:8px 0;display:flex;gap:8px;align-items:flex-start}" +
    ".orp-panel li div{flex:1;min-width:0;overflow-wrap:anywhere}" +
    ".orp-panel small{display:block;color:#6b7280;font-size:12px;margin-bottom:2px}" +
    ".orp-panel s{color:#9ca3af}" +
    ".orp-panel .orp-empty{color:#6b7280;margin:0 0 10px}" +
    ".orp-panel button{color:#111;background:#eef0f3;padding:6px 10px;font-size:13px}" +
    ".orp-panel button:hover{background:#dfe3e8}" +
    ".orp-panel .orp-actions{display:flex;gap:6px;flex-wrap:wrap}" +
    ".orp-editing [contenteditable]{outline:1px dashed rgba(245,180,0,.9);outline-offset:3px;cursor:text;min-width:1em}" +
    ".orp-editing [contenteditable]:hover{outline-style:solid}" +
    ".orp-editing [contenteditable]:focus{outline:2px solid #f5b400;background:rgba(245,180,0,.12)}" +
    ".orp-editing [contenteditable].orp-changed{outline-color:#16a34a}" +
    ".orp-editing [contenteditable]:empty::before{content:'(removed — click to type)';opacity:.6;font-style:italic}" +
    ".orp-editing img{cursor:copy}" +
    ".orp-mark{outline:4px solid #e6007e!important;outline-offset:2px;border-radius:4px}" +
    "img.orp-mark,div.orp-mark,section.orp-mark,article.orp-mark,figure.orp-mark,header.orp-mark,footer.orp-mark,nav.orp-mark{outline-offset:-4px}" +
    ".orp-hover:not(.orp-mark){outline:3px dashed #e6007e!important;outline-offset:-3px}" +
    ".orp-panel input{box-sizing:border-box;width:100%;font:inherit;font-size:16px;padding:8px;margin:0 0 8px;border:1px solid #cbd0d8;border-radius:8px}" +
    ".orp-marking body *{cursor:crosshair!important}" +
    "@media print{.orp-bar{display:none}}";
  document.head.appendChild(style);

  var bar = el("div", "orp-bar");
  var panel = el("div", "orp-panel");
  panel.hidden = true;
  var row = el("div", "orp-row");
  var bMark = el("button"), bEdit = el("button"), bNote = el("button", null, "+ Note"), bChanges = el("button");
  bMark.type = bEdit.type = bNote.type = bChanges.type = "button";
  row.appendChild(bEdit); row.appendChild(bMark); row.appendChild(bNote); row.appendChild(bChanges);
  bar.appendChild(panel); bar.appendChild(row);
  document.body.appendChild(bar);

  bEdit.addEventListener("click", function () { setEditing(!editing); });
  bMark.addEventListener("click", function () { setMarking(!marking); });
  bNote.addEventListener("click", function () { addNote(""); });
  bChanges.addEventListener("click", function () { closeCard(); panel.hidden = !panel.hidden; refresh(); });

  function refresh() {
    var keys = Object.keys(data.text), count = keys.length + data.notes.length + data.marks.length;
    bMark.textContent = marking ? "✓ Done" : "◎ Highlight";
    bMark.classList.toggle("orp-on", marking);
    bEdit.textContent = editing ? "✓ Done" : "✎ Edit text";
    bEdit.classList.toggle("orp-on", editing);
    bChanges.textContent = "Changes (" + count + ")";
    if (panel.hidden) return;

    panel.textContent = "";
    panel.appendChild(el("h4", null, "Changes on this browser"));
    if (!count) panel.appendChild(el("p", "orp-empty", "Nothing changed yet. Press Edit text, then click any wording on the page."));
    var list = el("ol");
    keys.forEach(function (k) {
      var e = data.text[k], li = el("li"), d = el("div");
      d.appendChild(el("small", null, e.page));
      d.appendChild(el("s", null, e.was));
      d.appendChild(el("div", null, e.now || "(removed)"));
      var undo = el("button", null, "Undo"); undo.type = "button";
      undo.addEventListener("click", function () { delete data.text[k]; save(); });
      li.appendChild(d); li.appendChild(undo); list.appendChild(li);
    });
    data.marks.forEach(function (m, i) {
      var li = el("li"), d = el("div");
      d.appendChild(el("small", null, m.page + " · highlight"));
      d.appendChild(el("div", null, m.about + (m.note ? " — " + m.note : "")));
      var del = el("button", null, "Delete"); del.type = "button";
      del.addEventListener("click", function () { data.marks.splice(i, 1); save(); });
      li.appendChild(d); li.appendChild(del); list.appendChild(li);
    });
    data.notes.forEach(function (n, i) {
      var li = el("li"), d = el("div");
      d.appendChild(el("small", null, n.page + " · note" + (n.about ? " · " + n.about : "")));
      d.appendChild(el("div", null, n.note));
      var del = el("button", null, "Delete"); del.type = "button";
      del.addEventListener("click", function () { data.notes.splice(i, 1); save(); });
      li.appendChild(d); li.appendChild(del); list.appendChild(li);
    });
    if (count) panel.appendChild(list);

    var actions = el("div", "orp-actions");
    var bCopy = el("button", null, "Copy all"); bCopy.type = "button";
    bCopy.addEventListener("click", function () { copy(exportText(), bCopy); });
    var bReset = el("button", null, "Reset all"); bReset.type = "button";
    bReset.addEventListener("click", function () {
      if (!window.confirm("Throw away every change and note, on all pages?")) return;
      data.text = {}; data.notes = []; data.marks = []; save();
    });
    var bClose = el("button", null, "Close"); bClose.type = "button";
    bClose.addEventListener("click", function () { panel.hidden = true; });
    actions.appendChild(bCopy); actions.appendChild(bReset); actions.appendChild(bClose);
    panel.appendChild(actions);
  }

  apply();
  showMarks();
  refresh();
})();
