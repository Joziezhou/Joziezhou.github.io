// Sets the base unit: every size on the site is in rem and scales with the window.
(function () {
	var root = document.documentElement;
	var portrait = matchMedia('(max-aspect-ratio: 4/5)');
	var landscape = matchMedia('(min-aspect-ratio: 2/3) and (max-height: 500px)');
	function size() {
		var mobile = portrait.matches || landscape.matches;
		var w = root.clientWidth, h = window.innerHeight;
		var stretch = h > w ? Math.min((h / w - 1) / 0.777777778, 1) : 0;
		var weight = (mobile && !portrait.matches ? 18 : 9) + 5 * stretch;
		var unit = Math.max(Math.min(w, h) * weight / 100, 20);
		root.classList.toggle('mobile', mobile);
		root.style.setProperty('--base-size', unit * 0.16 + 'px');
		root.style.setProperty('--viewport-height', h + 'px');
	}
	size();
	addEventListener('resize', size, { passive: true });
})();
