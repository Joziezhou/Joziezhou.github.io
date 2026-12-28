// Rotating halftone-dot background that follows the mouse and the scroll position (WebGL).
window.halftone = function (canvas) {
	'use strict';
	var o = JSON.parse(canvas.dataset.options), gl = canvas.getContext('webgl', { alpha: false, antialias: false });
	if (!gl) return;
	var fs = [
		'precision highp float;',
		'uniform vec2 stage, tex, shift, move; uniform vec4 cover; uniform float cAngle, kAngle, freq, gain, cOn, mOn, kOn; uniform vec3 tint;',
		'uniform sampler2D small, large;',
		'const vec2 C = vec2(0.89148, -0.03496), M = vec2(-0.45742, -0.18334); const float UCR = 0.95;',
		'vec3 pic(sampler2D s, vec2 t) { return texture2D(s, clamp((t * tex - cover.xy) / cover.zw, 0.0, 1.0)).rgb; }',
		'float dots(vec2 p, float a, float f, float size) { p = f * mat2(cos(a), sin(a), -sin(a), cos(a)) * p; float w = freq * .0015; return smoothstep(-w, w, size - length(2.0 * fract(p) - 1.0)); }',
		'void main() {',
		'  vec2 px = vec2(gl_FragCoord.x, 0.0); px.y = gl_FragCoord.y; vec2 uv = px / stage; uv.y = 1.0 - uv.y; vec2 t = uv * stage / tex;',
		'  float asp = stage.x / stage.y; vec2 st = uv - 0.5; if (asp < 1.0) st.x *= asp; else st.y /= asp;',
		'  vec3 k3 = 1.0 - pic(small, t), c3 = 1.0 - pic(small, clamp(t + C * shift, vec2(.005), t)), m3 = 1.0 - pic(large, t + M * shift);',
		'  float ck = min(c3.x, min(c3.y, c3.z)) * UCR + .01, kk = min(k3.x, min(k3.y, k3.z)) - .01, mk = min(m3.x, min(m3.y, m3.z)) * UCR;',
		'  float c = dots(st + move * .8, cAngle, freq, sqrt(max(c3.x - ck, 0.0)) * gain) * cOn;',
		'  float k = dots(st + move, kAngle, freq * 1.05, sqrt(max(kk, 0.0)) * gain * (UCR + .01)) * kOn;',
		'  float m = (m3.y - mk) * mOn;',
		'  vec3 ink = 1.0 - mix(vec3(1.0), vec3(0.0, .686, .925), c) * (1.0 - k);',
		'  ink += 1.0 - mix(vec3(1.0), vec3(.917, .078, .54), m);',
		'  gl_FragColor = vec4((1.0 - clamp(ink, 0.0, 1.0)) * tint, 1.0);',
		'}'].join('\n');
	var prog = gl.createProgram();
	[[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
		var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h);
		if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h));
		gl.attachShader(prog, h);
	});
	gl.linkProgram(prog); gl.useProgram(prog);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
	gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
	var loc = {}; function u(n) { return loc[n] || (loc[n] = gl.getUniformLocation(prog, n)); }
	var W = 1, H = 1, scale = 1, img = 1, ready = 0;
	function load(src, unit, name) {
		var i = new Image();
		i.onload = function () {
			img = i.width / i.height;
			gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
			[gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); });
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
			gl.uniform1i(u(name), unit); ready++; size();
		};
		i.src = src;
	}
	load(window.HALFTONE_IMAGE_SMALL, 0, 'small'); load(window.HALFTONE_IMAGE, 1, 'large');
	function pow2(n) { return Math.pow(2, Math.ceil(Math.log2(n))); }
	function size() {
		var d = devicePixelRatio || 1; W = canvas.clientWidth; H = innerHeight; if (!W || !H) return;
		var px = W * H * d * d, max = 1920 * 1080 * 3; if (px > max) { var s = Math.sqrt(max / px); W = Math.ceil(W * s); H = Math.ceil(H * s); }
		scale = d; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); gl.viewport(0, 0, canvas.width, canvas.height);
		var t = [pow2(canvas.width) / d, pow2(canvas.height) / d];
		// picture covers the window
		var pw = W + 4, ph = H + 4, w, h; if (pw / ph < img) { h = ph; w = Math.ceil(ph * img); } else { w = pw; h = Math.ceil(pw / img); }
		gl.uniform2f(u('stage'), W * d, H * d); gl.uniform2f(u('tex'), t[0] * d, t[1] * d);
		gl.uniform4f(u('cover'), Math.ceil((pw - w) / 2 - 2) * d, Math.ceil((ph - h) / 2 - 2) * d, w * d, h * d);
	}
	var RAD = Math.PI / 180, n = 0, mouse = { x: 0, y: 0 }, pos = { x: -1, y: -1 }, scrollY10 = 0, eased = false;
	function ease() { pos.x += (mouse.x - pos.x) * .05; pos.y += (mouse.y - pos.y) * .05; }
	function onMove(e) { mouse.x = e.clientX - H; mouse.y = e.clientY - W; ease(); eased = true; }
	function onScroll() { if (scrollY) scrollY10 = scrollY * .1; }
	addEventListener('pointermove', onMove); addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', size);
	var hex = parseInt(o.color.slice(1), 16);
	gl.uniform3f(u('tint'), (hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);
	gl.uniform1f(u('freq'), (100 - o.dot_scale) * 1.9 + 10); gl.uniform1f(u('gain'), o.dot_gain / 100 + 1.01);
	gl.uniform1f(u('cOn'), o.c_opacity / 100); gl.uniform1f(u('mOn'), o.m_opacity / 100); gl.uniform1f(u('kOn'), o.k_opacity / 100);
	size();
	(function draw() {
		if (!canvas.isConnected) { removeEventListener('pointermove', onMove); removeEventListener('scroll', onScroll); removeEventListener('resize', size); return; }
		requestAnimationFrame(draw); n++;
		if (!eased) ease(); eased = false;
		if (ready < 2) return;
		var follow = o.dot_scale * .0015 + .01, iw = innerWidth, ih = innerHeight;
		var sx = 1.6 * (pos.y / H - .5) * H / ih - .4 * (pos.x / W - .5) * W / iw, sy = 1.6 * (pos.x / W - .5) * W / iw - .4 * (pos.y / H - .5) * H / ih;
		sx = Math.cos(sx * Math.PI); sy = Math.cos(sx) * sy;
		gl.uniform2f(u('move'), -pos.x * follow / W, scrollY10 * .0005 - pos.y * follow / H);
		gl.uniform2f(u('shift'), sx * .0045, sy * .0045);
		gl.uniform1f(u('cAngle'), (o.c_rotation - o.c_rot_speed * .016 * n) * RAD);
		gl.uniform1f(u('kAngle'), (o.k_rotation - o.k_rot_speed * .016 * n) * RAD);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	})();
};
