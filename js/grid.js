/* Layout guides drawn over every page: 3 columns (blue) and 2 columns (magenta), same margins and gutter.
   Keys: 3 and 2 switch each grid, G switches both. Only loaded on this computer (see the end of site.js). */
(function () {
	var KEY = 'layout-grid', on = { 3: true, 2: true }, box = document.createElement('div');
	box.id = 'layout-grid';
	box.innerHTML = '<style>' +
		'#layout-grid .cols { position: fixed; inset: 0; z-index: 2000; pointer-events: none; display: grid; gap: calc(1rem * var(--mpo, 1)); padding: 0 calc(1rem * var(--mpo, 1)); box-sizing: border-box; }' +
		'#layout-grid .cols[hidden] { display: none; }' +
		'#layout-grid .c3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }' +
		'#layout-grid .c2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }' +
		'#layout-grid .c3 i { background: rgba(0, 160, 255, .12); box-shadow: inset 1px 0 rgba(0, 140, 255, .8), inset -1px 0 rgba(0, 140, 255, .8); }' +
		'#layout-grid .c2 i { background: rgba(255, 0, 200, .06); box-shadow: inset 1px 0 rgba(255, 0, 200, .8), inset -1px 0 rgba(255, 0, 200, .8); }' +
		'#layout-grid nav { position: fixed; left: 12px; bottom: 12px; z-index: 2001; display: flex; gap: 6px; }' +
		'#layout-grid button { margin: 0; padding: 7px 11px; border: 0; border-radius: 99px; background: #777; color: #fff; font: 500 12px/1 sans-serif; cursor: pointer; }' +
		'#layout-grid button[data-n="3"][aria-pressed="true"] { background: #0078d8; }' +
		'#layout-grid button[data-n="2"][aria-pressed="true"] { background: #d000a4; }' +
		'</style><div class="cols c3"><i></i><i></i><i></i></div><div class="cols c2"><i></i><i></i></div>' +
		'<nav><button type="button" data-n="3">3 columns</button><button type="button" data-n="2">2 columns</button></nav>';
	function show() {
		[3, 2].forEach(function (n) {
			box.querySelector('.c' + n).hidden = !on[n];
			box.querySelector('button[data-n="' + n + '"]').setAttribute('aria-pressed', on[n]);
		});
		try { localStorage.setItem(KEY, JSON.stringify(on)); } catch (e) {}
	}
	try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') on = { 3: !!s[3], 2: !!s[2] }; } catch (e) {}
	show(); document.body.appendChild(box);
	box.addEventListener('click', function (e) { var n = e.target.getAttribute('data-n'); if (n) { on[n] = !on[n]; show(); } });
	document.body.appendChild(Object.assign(document.createElement('script'), { src: 'js/move.js' }));
	addEventListener('keydown', function (e) {
		if (e.metaKey || e.ctrlKey || e.altKey || /^(input|textarea|select)$/i.test(e.target.tagName)) return;
		var k = e.key.toLowerCase();
		if (k === '3' || k === '2') on[k] = !on[k];
		else if (k === 'g') { var v = !(on[3] || on[2]); on = { 3: v, 2: v }; }
		else return;
		show();
	});
})();
