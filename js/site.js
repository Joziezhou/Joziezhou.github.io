(function () {
	'use strict';
	var root = document.documentElement;
	function each(scope, sel, fn) { Array.prototype.forEach.call(scope.querySelectorAll(sel), fn); }
	function isMobile() { return root.classList.contains('mobile'); }

	/* ---- header and footer push the page content ---- */
	function pins() {
		each(document, '.page.pinned', function (p) {
			if (p.offsetHeight) root.style.setProperty(p.classList.contains('pinned-top') ? '--pin-top' : '--pin-bottom', p.getBoundingClientRect().height + 'px');
		});
	}

	/* ---- justified galleries: pick the row breaks that fit best, then fill every row ---- */
	function justify(gal) {
		var items = gal._items || (gal._items = Array.prototype.slice.call(gal.querySelectorAll('media-item')));
		var width = gal.clientWidth, probe = document.createElement('div');
		if (!width) return;
		probe.style.cssText = 'position:absolute;width:var(--gutter)';
		gal.appendChild(probe);
		var gutter = probe.getBoundingClientRect().width; probe.remove();
		var pct = isMobile() ? gal.dataset.rowM : gal.dataset.row, target = Math.max(parseFloat(pct) / 100 * width, 10);
		var useEnds = !isMobile() || gal.dataset.rowM === gal.dataset.row;
		var it = items.map(function (e) { return { r: e.dataset.w / e.dataset.h, end: useEnds && e.hasAttribute('data-end') }; });
		for (var i = it.length - 1, fixed = false; i >= 0; i--) { if (it[i].end) fixed = true; it[i].fixed = fixed; }
		var cache = {};
		function rows(s) {
			if (cache[s]) return cache[s];
			var out = {}, total = 0, content = 0, count = 0, w = 0, prev, mid = null;
			function add(end, pen, tw, cw, force) { out[end] = { start: s, end: end, penalty: pen, width: tw, content: cw, force: force }; }
			for (var k = s; k < it.length; k++) {
				prev = w; w = it[k].r * target;
				if (k === s) { count = 1; total = content = w; } else { total += gutter + w; content += w; count++; }
				if (it[k].end) { add(k + 1, -9e9, total, content, true); break; }
				if (total > width) {
					if (it[k].fixed) continue;
					if (k > s) add(k, 0, total - gutter - w, content - w);
					add(k + 1, 0, total, content);
					break;
				}
				if (k === it.length - 1) { add(k + 1, .06, total, content); break; }
				if (count - 2 > 0 && !it[k].fixed) mid = { start: s, end: k - 1, penalty: .06, width: total - (gutter * 2 + w + prev), content: content - w - prev };
			}
			if (mid && !out[mid.end] && it.length < 15) out[mid.end] = mid;
			Object.keys(out).forEach(function (e) { out[e].cost = Math.pow(Math.abs(1 - out[e].width / width), 3) + out[e].penalty; });
			return cache[s] = out;
		}
		var best = { 0: { cost: 0 } };
		for (i = 0; i < it.length; i++) {
			if (!best[i]) continue;
			var o = rows(i);
			Object.keys(o).forEach(function (e) { var c = best[i].cost + o[e].cost; if (!best[e] || c < best[e].cost) best[e] = { cost: c, row: o[e] }; });
		}
		var path = [], at = it.length;
		while (at > 0 && best[at]) { path.unshift(best[at].row); at = best[at].row.start; }
		gal.textContent = '';
		var dp = devicePixelRatio > 1 ? 2 : 1;
		path.forEach(function (row) {
			var div = document.createElement('div'), h = 0; div.className = 'justify-row';
			for (var k = row.start; k < row.end; k++) {
				var iw = it[k].r * target / row.content * (width - (row.width - row.content));
				h = iw / it[k].r;
				items[k].style.width = Math.floor(iw * dp) / dp + 'px';
				div.appendChild(items[k]);
			}
			div.style.setProperty('--fp', Math.floor(h * dp) / dp + 'px');
			gal.appendChild(div);
		});
	}

	/* ---- marquee: endless scroll, can be dragged ---- */
	function marquee(set) {
		var box = set.querySelector('.marquee-contents'), inner = box.querySelector('marquee-inner');
		var clone = inner.cloneNode(true), speed = parseFloat(set.dataset.speed) / 10, friction = 1 - parseFloat(set.dataset.friction) / 100;
		var x = 0, last = 0, drag = null, inertia = 0, delta = 0, moved = false, loop = 1;
		clone.classList.add('clone'); clone.setAttribute('aria-hidden', 'true'); box.appendChild(clone);
		each(clone, 'a', function (a) { a.tabIndex = -1; });
		function measure() {
			var w = set.getBoundingClientRect().width; if (!w) return;
			set.style.setProperty('--rpw', w + 'px');
			var r = document.createRange(); r.selectNodeContents(inner);
			loop = Math.max(r.getBoundingClientRect().width, w);
			set.style.setProperty('--clone-left', loop + 'px');
		}
		new ResizeObserver(measure).observe(set); new ResizeObserver(measure).observe(inner); measure();
		(function tick(now) {
			if (!set.isConnected) return;
			var dt = last ? Math.min(now - last, 100) / 16.6667 : 1; last = now;
			var step = drag ? delta : speed * dt + (Math.abs(inertia) > .01 ? inertia : 0);
			delta = 0; if (!drag || !step) inertia *= friction;
			x = (x + step - loop) % loop;
			box.style.transform = 'translate(' + Math.floor(x * 4) / 4 + 'px,0)';
			requestAnimationFrame(tick);
		})(performance.now());
		set.addEventListener('dragstart', function (e) { e.preventDefault(); });
		set.addEventListener('pointerdown', function (e) { if (e.button === 2) return; drag = { x: e.clientX }; moved = false; inertia = delta = 0; });
		addEventListener('pointermove', function (e) {
			if (!drag) return;
			var d = e.clientX - drag.x; if (!moved && Math.abs(d) <= 3) return;
			moved = true; delta += d; inertia = d; drag.x = e.clientX;
		});
		function up() { drag = null; }
		addEventListener('pointerup', up); addEventListener('pointercancel', up);
		set.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
	}

	/* ---- pictures glide up into place as they scroll into view ---- */
	function ease(x) { /* cubic-bezier(.39, .575, .565, 1) */
		var lo = 0, hi = 1, t = x, i;
		for (i = 0; i < 24; i++) {
			var u = 1 - t, bx = 3 * u * u * t * .39 + 3 * u * t * t * .565 + t * t * t;
			if (bx < x) lo = t; else hi = t;
			t = (lo + hi) / 2;
		}
		return 3 * (1 - t) * (1 - t) * t * .575 + 3 * (1 - t) * t * t + t * t * t;
	}
	function base(p) { return p <= 0 ? 1 : p >= .3 ? 0 : 1 - ease(p / .3); }
	/* p: how far the picture has travelled through the window (0 below, 1 above).
	   rest: where it sits when the page is at its very top or bottom; there it must be exactly in place */
	function offset(p, rest) {
		if (rest == null) return base(p);
		var a = rest - .5, b = rest + .5;
		var keys = [[-1, 1], [0, 1], [.3, 0], [.7, 0], [1, 0], [2, 0]].filter(function (k) { return k[0] < a || k[0] > b; });
		keys.push([a, base(a), true], [rest, 0], [b, base(b)]);
		keys.sort(function (m, n) { return m[0] - n[0]; });
		for (var i = keys.length - 1; i > 0 && keys[i][0] > p; i--);
		var k = keys[i], n = keys[i + 1];
		if (!n) return k[1];
		var x = Math.max(0, (p - k[0]) / (n[0] - k[0]));
		return k[1] + (n[1] - k[1]) * (k[2] ? x : ease(x));
	}
	function glide() {
		var vh = innerHeight, out = [];
		function run(scope, top, height, shift) {
			var still = vh > height - 1;
			each(scope, 'media-item', function (m) {
				var r = m.getBoundingClientRect(); if (!r.height) return;
				var y = 0;
				if (!still) {
					var h = m.firstElementChild.offsetHeight, t = r.top + (r.height - h) / 2, v = vh + h;
					var p = Math.max(-.5, Math.min(1.5, (vh - t) / v)), at = t - shift + top;
					var s = 1 - (at + h) / v, e = (height - at) / v;
					y = offset(p, s >= .5 ? s : e <= .5 && e >= -.1 ? e : null) * vh * .1;
				}
				out.push([m, y]);
			});
		}
		each(document, '.content', function (c) { run(c, scrollY, root.scrollHeight, 0); });
		each(document, '.overlay', function (o) {
			var tr = getComputedStyle(o.querySelector('.page-content')).transform;
			run(o, o.scrollTop, o.scrollHeight, tr === 'none' ? 0 : new DOMMatrix(tr).f);
		});
		out.forEach(function (o) {
			var y = Math.abs(o[1]) < .01 ? '' : o[1].toFixed(2) + 'px';
			if (o[0]._y !== y) { o[0]._y = y; if (y) o[0].style.setProperty('--glide', y); else o[0].style.removeProperty('--glide'); }
		});
	}
	/* the title row shrinks once it reaches the top of the window; a margin keeps the page from jumping */
	var SHRINK = 220; /* px of scrolling over which the big title becomes the small one */
	function words(b) { /* one span per word / category, so each can glide to its place in the small row */
		if (b.querySelector('.w')) return;
		var h = b.querySelector('h1'), t = h.textContent.trim().split(/\s+/); h.textContent = '';
		t.forEach(function (x, i) { var w = document.createElement('span'); w.className = 'w'; w.textContent = x; if (i) h.append(' '); h.append(w); });
		each(b, 'column-unit:nth-child(2) > a', function (a) {
			var n = a.nextSibling, w = document.createElement('span'); w.className = 'w'; a.before(w); w.append(a);
			if (n && n.nodeType === 3 && /^,/.test(n.data)) { w.append(','); n.data = n.data.slice(1); }
		});
	}
	function unstick(b) {
		b.classList.remove('stuck', 'shrinking'); b.style.marginBottom = ''; b.querySelector('column-set').style.height = '';
		each(b, '.w, [data-close]', function (w) { w.style.transform = w.style.opacity = ''; });
	}
	function measure(o, b) { /* where everything is in the big row and in the small one */
		var y = o.scrollTop, set = b.querySelector('column-set'), next = b.nextElementSibling || b.parentNode.nextElementSibling || b, e = {};
		function below() { return next.getBoundingClientRect().top + o.scrollTop; }
		words(b); unstick(b);
		function boxes() { var r = set.getBoundingClientRect(); return [].map.call(b.querySelectorAll('.w, [data-close]'), function (w) { var q = w.getBoundingClientRect(); return { x: q.left - r.left, y: q.top - r.top, w: q.width }; }); }
		b.classList.add('shrinking');
		e.big = boxes(); e.h = set.getBoundingClientRect().height; var H = b.getBoundingClientRect().height, all = below();
		b.classList.add('stuck');
		e.small = boxes(); e.h2 = set.getBoundingClientRect().height; e.cut = H - b.getBoundingClientRect().height;
		b.style.marginBottom = e.cut + 'px'; e.extra = all - below();
		unstick(b); if (o.scrollTop !== y) o.scrollTop = y;
		return e;
	}
	function stick(again) {
		each(document, '.overlay', function (o) {
			var b = o.querySelector('.project-bar'); if (!b || !b.querySelector('h1')) return;
			var past = o.scrollTop > 0 ? -b.parentNode.closest('.page-content').getBoundingClientRect().top - 1 : 0, p = Math.max(0, Math.min(1, past / SHRINK));
			if (!p) { if (b.ends) { unstick(b); b.ends = null; b.at = 0; } return; }
			if (!b.ends || again === true) { b.ends = measure(o, b); b.at = 0; }
			if (p === b.at) return;
			var e = b.ends, set = b.querySelector('column-set'); b.at = p;
			b.classList.toggle('stuck', p === 1); b.classList.toggle('shrinking', p < 1);
			set.style.height = p < 1 ? e.h + (e.h2 - e.h) * p + 'px' : '';
			b.style.marginBottom = e.cut * p + e.extra + 'px'; /* the page below keeps its place */
			var A0 = e.big[0], B0 = e.small[0], end = B0.w / A0.w, k = 1 + (end - 1) * p;
			function part(from, to) { return Math.max(0, Math.min(1, (p - from) / (to - from))); }
			[].forEach.call(b.querySelectorAll('.w, [data-close]'), function (w, i) {
				var A = e.big[i], B = e.small[i], x, y, z = 1 + (B.w / A.w - 1) * p, seen = '';
				if (p === 1) { w.style.transform = w.style.opacity = ''; return; }
				if (w.closest('h1')) { /* keeps its line breaks while it shrinks; then the lower lines run out to the right of the first and join it */
					var run = part(.5, .82), up = part(.82, 1);
					z = k;
					x = A0.x + (A.x - A0.x) * k * (1 - run) + (B.x - B0.x) * k / end * run;
					y = A0.y + (B0.y - A0.y) * p + (A.y - A0.y) * k * (1 - up) + (B.y - B0.y) * k / end * up;
				} else if (w.dataset.close === undefined && Math.abs(B.x - A.x) > 40) { /* categories that sit under the title: fade there, come back in the small row */
					var out = A.y > e.h, gone = p < .5;
					x = gone ? A.x : B.x; y = gone ? A.y - (out ? past : (e.h - e.h2) * p) : B.y; z = 1;
					seen = gone ? Math.max(0, 1 - past / (out ? 45 : 60)) : part(.75, 1);
				} else { x = A.x + (B.x - A.x) * p; y = A.y + (B.y - A.y) * p; }
				w.style.opacity = seen;
				w.style.transform = 'translate(' + (x - A.x) + 'px, ' + (y - A.y) + 'px) scale(' + z + ')';
			});
		});
	}
	addEventListener('scroll', stick, { capture: true, passive: true });
	addEventListener('resize', function () { stick(true); });
	var queued = 0;
	function requestGlide() { if (!queued) queued = requestAnimationFrame(function () { queued = 0; glide(); if (document.querySelector('.overlay.opening')) requestGlide(); }); }
	addEventListener('scroll', requestGlide, { capture: true, passive: true });
	addEventListener('resize', requestGlide);
	var sized = new ResizeObserver(requestGlide);

	/* ---- videos ---- */
	var seen = new IntersectionObserver(function (es) {
		es.forEach(function (e) {
			if (e.isIntersecting) { e.target.muted = true; var p = e.target.play(); if (p) p.catch(function () {}); } else e.target.pause();
		});
	});

	/* covers: a still picture that plays while the mouse is on it (touch screens keep the still) */
	function hover(v) {
		var item = v.closest('media-item'), on = false;
		function start() { on = true; v.muted = true; var p = v.play(); if (p) p.catch(function () {}); }
		function stop() {
			on = false; item.classList.remove('playing'); v.pause();
			setTimeout(function () { if (!on && v.readyState) v.currentTime = 0; }, 300);
		}
		v.addEventListener('playing', function () { if (on) item.classList.add('playing'); });
		item.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') start(); });
		item.addEventListener('pointerleave', stop);
		item.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) start(); });
		item.addEventListener('focusout', stop);
	}

	/* paged guide: move the mouse along the dots, drag them (or the picture), or use the arrow keys */
	function guide(box) {
		var N = +box.dataset.pages, dots = box.querySelector('.guide-dots'), marks = dots.children, first = box.querySelector('.guide-page');
		var pages = [first], at = 0, want = 0;
		function page(n) {
			if (pages[n]) return pages[n];
			var m = first.cloneNode(), id = 'media/' + (box.dataset.src || 'GD') + (n < 9 ? '0' : '') + (n + 1);
			m.loading = 'eager'; m.fetchPriority = 'high'; m.sizes = first.sizes; m.srcset = id + '-1000.jpg 1000w, ' + id + '-2000.jpg 2000w'; m.src = id + '-1000.jpg';
			m.alt = (box.dataset.name || 'Exhibition guide') + ', page ' + (n + 1) + ' of ' + N;
			return pages[n] = m;
		}
		function go(n) {
			n = Math.max(0, Math.min(N - 1, n)); if (n === want) return;
			marks[want].className = ''; marks[n].className = 'cur'; want = n; dots.setAttribute('aria-valuenow', n + 1); box.querySelector('.guide-no').textContent = (n + 1) + ' / ' + N;
			var m = page(n);
			/* swap only once decoded, so fast dragging never flashes */
			m.decode().then(function () { if (want !== n) return; box.querySelector('.guide-page').replaceWith(m); at = n; }, function () { pages[n] = null; if (want === n) at = n; });
		}
		first.sizes = Math.round(box.clientWidth) + 'px';
		new IntersectionObserver(function (es, ob) {
			if (!es.some(function (e) { return e.isIntersecting; })) return;
			ob.disconnect();
			(function next(n) { if (n < N && box.isConnected) { var m = page(n); m.complete ? next(n + 1) : m.onload = m.onerror = function () { next(n + 1); }; } })(1);
		}, { rootMargin: box.dataset.auto ? '1500px' : '300px' }).observe(box);
		function nearest(x) {
			var a = marks[0].getBoundingClientRect(), b = marks[N - 1].getBoundingClientRect(), l = a.left + a.width / 2, r = b.left + b.width / 2;
			return Math.round((x - l) / (r - l) * (N - 1));
		}
		/* data-auto: turns by itself while on screen; pauses while someone hovers the dots, drags or uses the keys, then goes on from that page */
		var timer = 0, auto = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : +box.dataset.auto || 0, seen = false, held = false, over = false, drag = null;
		function play(wait) {
			clearTimeout(timer);
			if (auto && seen && !held) timer = setTimeout(function () {
				if (!box.isConnected) return;
				if (!document.hidden && at === want) go((want + 1) % N); /* waits for a page that is still loading */
				play(auto);
			}, wait);
		}
		function hold() { held = true; clearTimeout(timer); }
		function release(wait) { held = false; play(wait); }
		if (auto) new IntersectionObserver(function (es) {
			seen = es[es.length - 1].isIntersecting; play(300); /* first turn right away, so it is clear that it moves */
		}, { threshold: .35 }).observe(box);
		box.addEventListener('pointerdown', function (e) {
			if (e.button) return;
			hold();
			var onDots = dots.contains(e.target);
			drag = { x: e.clientX, from: want, dots: onDots }; box.setPointerCapture(e.pointerId); box.classList.add('dragging');
			if (onDots) go(nearest(e.clientX));
		});
		box.addEventListener('pointermove', function (e) {
			if (drag) { go(drag.dots ? nearest(e.clientX) : drag.from + Math.round((drag.x - e.clientX) / box.clientWidth * Math.min(16, N))); return; }
			if (e.pointerType !== 'mouse' || !dots.contains(e.target) || !(over || e.movementX || e.movementY)) return;
			over = true; hold(); go(nearest(e.clientX));
		});
		dots.addEventListener('pointerleave', function () { if (!drag && over) { over = false; release(500); } });
		['pointerup', 'pointercancel'].forEach(function (t) { box.addEventListener(t, function (e) {
			if (!drag) return;
			drag = null; box.classList.remove('dragging');
			over = e.pointerType === 'mouse' && dots.contains(document.elementFromPoint(e.clientX, e.clientY));
			if (!over) release(1500);
		}); });
		dots.addEventListener('keydown', function (e) {
			var k = { ArrowRight: want + 1, ArrowUp: want + 1, ArrowLeft: want - 1, ArrowDown: want - 1, Home: 0, End: N - 1 }[e.key];
			if (k !== undefined) { e.preventDefault(); hold(); go(k); if (!over) release(2500); }
		});
	}
	function setup(scope) {
		each(scope, '.guide', guide);
		each(scope, 'gallery-justify', justify);
		each(scope, 'marquee-set', marquee);
		each(scope, 'video[data-autoplay]', function (v) { seen.observe(v); });
		each(scope, 'video[data-hover]', hover);
		each(scope, '.page-content', function (p) { sized.observe(p); });
		requestGlide();
		each(scope, 'canvas.halftone', function (c) { if (window.halftone) window.halftone(c); });
	}

	/* ---- project pages slide up over the current page ---- */
	function current() { return document.querySelector('.overlay:not(.closing)'); }
	function close(o) {
		if (o.hasAttribute('data-direct') && !document.querySelector('.pages .page')) { location.href = 'index.html'; return; }
		o.classList.remove('opening'); o.classList.add('closing');
		setTimeout(function () { o.remove(); }, 500);
	}
	function open(href) {
		return fetch(href).then(function (r) { if (!r.ok) throw r; return r.text(); }).then(function (t) {
			var o = new DOMParser().parseFromString(t, 'text/html').querySelector('.overlay');
			if (!o) throw 0;
			var old = current(); if (old) close(old);
			o = document.importNode(o, true); document.body.appendChild(o);
			o.style.setProperty('--from', innerHeight - o.querySelector('.page-content').getBoundingClientRect().top + 'px');
			o.classList.add('opening'); setup(o); o.scrollTop = 0;
			setTimeout(function () { o.classList.remove('opening'); }, 500);
		});
	}
	var pages = /^(?!index\.|illustration\.|fine-art\.|design\.|brnad-strategy\.|brand-strategy\.|ds\.).+\.html$/;
	document.addEventListener('click', function (e) {
		if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
		var a = e.target.closest('a'), o = e.target.closest('.overlay');
		if (a) {
			var href = a.getAttribute('href') || '';
			if (a.hasAttribute('data-top')) { e.preventDefault(); (o || window).scrollTo({ top: 0, behavior: 'smooth' }); }
			else if (a.hasAttribute('data-close') && o) { e.preventDefault(); close(o); }
			else if (a.target !== '_blank' && pages.test(href) && location.protocol !== 'file:') {
				e.preventDefault(); open(href).catch(function () { location.href = href; });
			}
			return;
		}
		if (o && !e.target.closest('.page-content')) { close(o); return; }
		var v = e.target.closest('video');
		if (v && !v.controls && !v.hasAttribute('data-autoplay') && !v.hasAttribute('data-hover')) { if (v.paused) v.play(); else v.pause(); }
	});

	/* ---- home page: show one category (index.html#poster, #ui-design, ...) ---- */
	var works = document.body.classList.contains('home') && document.querySelector('.works');
	function filter(jump) {
		var key = location.hash.slice(1), found = false;
		key = { website: 'ui-design', book: 'publication', type: 'collection' }[key] || key; /* links from before the 8 categories */
		each(works, '.filter a', function (a) { if (a.hash.slice(1) === key) found = true; });
		if (!found) key = 'all';
		each(works, '.filter a', function (a) {
			var on = a.hash.slice(1) === key; a.classList.toggle('on', on);
			if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
		});
		works.querySelector('.works-all').hidden = key !== 'all';
		works.querySelector('.works-filtered').hidden = key === 'all';
		each(works, '.works-filtered media-item', function (m) { m.hidden = m.dataset.groups.split(' ').indexOf(key) < 0; });
		each(works, 'video[controls]', function (v) { if (!v.offsetWidth) v.pause(); }); /* a film that is now hidden */
		if (jump) scrollTo(0, works.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(works.querySelector('.filter')).top));
		requestGlide();
	}
	if (works) {
		addEventListener('hashchange', function () {
			var o = current(); if (o) close(o);
			filter(o || works.getBoundingClientRect().top < 0);
		});
		document.addEventListener('click', function (e) { /* a category inside an open project */
			var a = e.target.closest('.project-bar a[href^="index.html#"]');
			if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
			e.preventDefault();
			if (location.hash === a.hash) { close(a.closest('.overlay')); filter(true); } else location.hash = a.hash;
		}, true);
	}

	var frame;
	addEventListener('resize', function () { cancelAnimationFrame(frame); frame = requestAnimationFrame(function () { pins(); each(document, 'gallery-justify', justify); }); });
	each(document, '.overlay', function (o) { o.setAttribute('data-direct', ''); });
	pins(); setup(document);
	if (document.fonts) document.fonts.ready.then(pins);
	if (works) { filter(false); if (!works.querySelector('.works-filtered').hidden) addEventListener('load', function () { filter(true); }); }
})();

/* layout grid: a design guide, on this computer only */
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) document.body.appendChild(Object.assign(document.createElement('script'), { src: 'js/grid.js' }));
