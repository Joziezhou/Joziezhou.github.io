/* Move text by hand on the local preview. Loaded by grid.js, so visitors never get it.
   Each move is kept in localStorage['text-moves']: { d|m: { selector: { f, y, kind, text } } }
   f = share of (page width - one margin), so a block that sits on a grid line stays on it at any window width; y = rem. */
(function () {
	var KEY = 'text-moves', root = document.documentElement, moves = { d: {}, m: {} }, undo = [], editing = false, picked = [], drag = null;
	try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) moves = { d: s.d || {}, m: s.m || {} }; } catch (e) {}
	var sheet = document.createElement('style'), ui = document.createElement('style'), line = document.createElement('div'), nav = document.querySelector('#layout-grid nav');
	ui.textContent =
		'.moving-text [data-move] { outline: 1px dashed rgba(0, 0, 0, .55); outline-offset: 3px; cursor: move !important; user-select: none; -webkit-user-select: none; touch-action: none; }' +
		'.moving-text .project.dark [data-move] { outline-color: rgba(255, 255, 255, .7); }' +
		'.moving-text [data-move] * { cursor: move !important; }' +
		'.moving-text [data-move]:hover { outline: 1px solid #0078d8; }' +
		'.moving-text [data-move].picked { outline: 2px solid #0078d8; }' +
		'#move-line { position: fixed; z-index: 2002; background: #ff2a00; pointer-events: none; display: none; }' +
		'#layout-grid button[data-move-on][aria-pressed="true"] { background: #111; }' +
		'#layout-grid nav button[hidden] { display: none; }' +
		'#layout-grid nav span { align-self: center; padding: 6px 10px; border-radius: 99px; background: #111; color: #fff; font: 400 12px/1.2 sans-serif; }' +
		'#layout-grid nav span[hidden] { display: none; }';
	line.id = 'move-line';
	document.head.append(ui); document.body.append(sheet, line);
	function mode() { return root.classList.contains('mobile') ? 'm' : 'd'; }
	function css() {
		var out = '';
		['d', 'm'].forEach(function (k) {
			var pre = k === 'm' ? ':root.mobile ' : ':root:not(.mobile) ';
			Object.keys(moves[k]).forEach(function (sel) {
				var v = moves[k][sel], x = 'calc(' + v.f + ' * (100vw - 1rem * var(--mpo, 1)))', y = v.y + 'rem', q = pre + sel;
				out += v.kind === 'inline' ? q + ' { position: relative; left: ' + x + '; top: ' + y + '; }\n' : q + ' { translate: ' + x + ' ' + y + '; }\n';
				/* once the title row sticks to the window its texts go back to their own places in the row, so they never overlap */
				if (v.bar) out += pre + sel.replace(/( > :nth-child\(\d+\)){4}/, function (m) { return m + '.stuck'; }) + ' { translate: none; }\n';
			});
		});
		return out;
	}
	function apply() {
		sheet.textContent = css();
		try { localStorage.setItem(KEY, JSON.stringify(moves)); } catch (e) {}
	}
	function path(el) {
		var p = [], page = el.closest('.page');
		for (; el !== page; el = el.parentElement) p.unshift(':nth-child(' + ([].indexOf.call(el.parentElement.children, el) + 1) + ')');
		return '#' + page.id + ' > ' + p.join(' > ');
	}
	var MEDIA = 'media-item, img, video, canvas, marquee-set, gallery-grid';
	function unit(t) {
		var e = t.parentElement, c = e.closest('.statement, .facts dl > div, .sec, h1, figcaption'), last;
		if (c) return c;
		while (getComputedStyle(e).display === 'inline') { last = e; e = e.parentElement; }
		var big = [].some.call(e.querySelectorAll(MEDIA), function (m) { return m.offsetHeight > 160; });
		return big ? last || null : e;
	}
	function mark() {
		document.querySelectorAll('[data-move]').forEach(function (e) { e.removeAttribute('data-move'); });
		if (!editing) return;
		var scope = document.querySelector('.overlay:not(.closing)') || document.body, w = document.createTreeWalker(scope, 4), n;
		while ((n = w.nextNode())) {
			var p = n.parentElement;
			if (!n.data.trim() || !p.closest('.page[id]') || p.closest('[data-close], script, style, marquee-set, .filter, .guide, .works-filtered, [data-move]') || !p.getClientRects().length) continue;
			var u = unit(n); if (u && !u.classList.contains('page-content') && u.tagName !== 'BODYCOPY') u.setAttribute('data-move', '');
		}
	}
	function textBox(el) {
		var r = document.createRange(), a = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 }; r.selectNodeContents(el);
		[].forEach.call(r.getClientRects(), function (q) { if (q.width && q.height) { a.l = Math.min(a.l, q.left); a.r = Math.max(a.r, q.right); a.t = Math.min(a.t, q.top); a.b = Math.max(a.b, q.bottom); } });
		return a;
	}
	function rem() { return parseFloat(getComputedStyle(root).fontSize); }
	function span() { var c = document.querySelector('.page'), m = parseFloat(getComputedStyle(c).getPropertyValue('--mpo')) || 1; return innerWidth - rem() * m; }
	function get(sel) { return moves[mode()][sel] || { f: 0, y: 0 }; }
	function put(el, sel, f, y) {
		var k = mode();
		if (Math.abs(f) < 1e-5 && Math.abs(y) < 1e-3) delete moves[k][sel];
		else moves[k][sel] = { f: +f.toFixed(6), y: +y.toFixed(4), kind: getComputedStyle(el).display === 'inline' ? 'inline' : 'block', bar: !!el.closest('.project-bar'), text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) };
	}
	function remember() { undo.push(JSON.stringify(moves)); if (undo.length > 100) undo.shift(); }
	function lines() {
		var L = [], R = [];
		document.querySelectorAll('#layout-grid .cols:not([hidden]) i').forEach(function (i) { var q = i.getBoundingClientRect(); L.push(q.left); R.push(q.right); });
		return { L: L, R: R };
	}
	function near(v, list, reach) { var best = null; list.forEach(function (t) { var d = t - v; if (Math.abs(d) <= reach && (best === null || Math.abs(d) < Math.abs(best))) best = d; }); return best; }
	function guide(o) {
		if (!o) { line.style.display = 'none'; return; }
		line.style.cssText = 'display:block;' + ('x' in o ? 'top:0;bottom:0;width:2px;left:' + (o.x - 1) + 'px' : 'left:0;right:0;height:2px;top:' + (o.y - 1) + 'px');
	}
	function pick(list) {
		picked.forEach(function (e) { e.classList.remove('picked'); });
		picked = list; picked.forEach(function (e) { e.classList.add('picked'); });
	}

	addEventListener('pointerdown', function (e) {
		if (!editing || e.button) return;
		var el = e.target.closest('[data-move]'); if (!el) { if (!e.target.closest('#layout-grid')) pick([]); return; }
		e.preventDefault(); e.stopPropagation();
		if (e.shiftKey) { pick(picked.indexOf(el) < 0 ? picked.concat(el) : picked.filter(function (p) { return p !== el; })); if (picked.indexOf(el) < 0) return; }
		else if (picked.indexOf(el) < 0) pick([el]);
		var others = [];
		document.querySelectorAll('[data-move]').forEach(function (o) { if (picked.indexOf(o) < 0) { var b = textBox(o); if (b.b > 0 && b.t < innerHeight) others.push(b.t); } });
		drag = { x: e.clientX, y: e.clientY, box: textBox(el), lines: lines(), tops: others, moved: false,
			items: picked.map(function (p) { var sel = path(p), g = get(sel); return { el: p, sel: sel, f: g.f, y: g.y }; }) };
		try { el.setPointerCapture(e.pointerId); } catch (_) {}
	}, true);
	addEventListener('pointermove', function (e) {
		if (!drag) return;
		var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
		if (!drag.moved) { if (Math.abs(dx) + Math.abs(dy) < 4) return; drag.moved = true; remember(); }
		var show = null;
		if (!e.altKey) {
			var a = near(drag.box.l + dx, drag.lines.L, 9), b = near(drag.box.r + dx, drag.lines.R, 9), left = a !== null && (b === null || Math.abs(a) <= Math.abs(b));
			if (left) { dx += a; show = { x: drag.box.l + dx }; } else if (b !== null) { dx += b; show = { x: drag.box.r + dx }; }
			if (Math.abs(dy) < 7) dy = 0;
			else { var t = near(drag.box.t + dy, drag.tops, 6); if (t !== null) { dy += t; if (!show) show = { y: drag.box.t + dy }; } }
		}
		guide(show);
		var W = span(), R = rem();
		drag.items.forEach(function (i) { put(i.el, i.sel, i.f + dx / W, i.y + dy / R); });
		apply();
	}, true);
	function drop() { if (drag) { drag = null; guide(null); label(); } }
	addEventListener('pointerup', drop, true); addEventListener('pointercancel', drop, true);
	addEventListener('click', function (e) { if (editing && e.target.closest('[data-move]')) { e.preventDefault(); e.stopPropagation(); } }, true);
	addEventListener('dragstart', function (e) { if (editing) e.preventDefault(); }, true);
	addEventListener('dblclick', function (e) {
		var el = editing && e.target.closest('[data-move]'); if (!el) return;
		e.preventDefault(); e.stopPropagation(); remember(); put(el, path(el), 0, 0); apply(); label();
	}, true);
	addEventListener('keydown', function (e) {
		if (/^(input|textarea|select)$/i.test(e.target.tagName)) return;
		if (editing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); back(); return; }
		if (e.metaKey || e.ctrlKey) return;
		if (e.key.toLowerCase() === 't') { toggle(); return; }
		var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		if (!editing || !d || !picked.length) return;
		e.preventDefault(); e.stopPropagation(); if (!e.repeat) remember();
		var n = e.shiftKey ? 10 : 1;
		picked.forEach(function (p) { var sel = path(p), g = get(sel); put(p, sel, g.f + d[0] * n / span(), g.y + d[1] * n / rem()); });
		apply(); label();
	}, true);
	function back() { if (undo.length) { moves = JSON.parse(undo.pop()); apply(); label(); } }

	var on = button('移动文字', function () { toggle(); }), un = button('撤销', back), all = button('这页还原', function () {
		var scope = document.querySelector('.overlay:not(.closing)') || document.querySelector('.pages') || document.body;
		remember(); [].forEach.call(document.querySelectorAll('.page[id]'), function (p) {
			if (scope.contains(p)) Object.keys(moves[mode()]).forEach(function (s) { if (s.indexOf('#' + p.id + ' ') === 0) delete moves[mode()][s]; });
		}); apply(); label();
	}), tip = document.createElement('span');
	on.setAttribute('data-move-on', ''); tip.textContent = '拖动文字 · 双击还原 · 按住 Option 不吸附'; nav.append(tip);
	function button(t, f) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', f); nav.append(b); return b; }
	function label() { un.disabled = !undo.length; un.style.opacity = undo.length ? 1 : .5; }
	function toggle() {
		editing = !editing; root.classList.toggle('moving-text', editing); on.setAttribute('aria-pressed', editing);
		un.hidden = all.hidden = tip.hidden = !editing; pick([]); mark(); label();
	}
	un.hidden = all.hidden = tip.hidden = true;
	new MutationObserver(function () { if (editing && !drag) { pick([]); mark(); } }).observe(document.body, { childList: true });
	addEventListener('resize', function () { if (editing) mark(); });
	apply();
})();
