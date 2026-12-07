/* ════════════════════════════════════════════
   AferilVT — app.js (vanilla, no build step)
   ════════════════════════════════════════════ */

// ─── Config ──────────────────────────────────
const GH_USER = 'AferilVT';

const CHANNELS = [
	{ id: '139658056', name: 'Golden Hour',   accent: '#ffb04f' },
	{ id: '106037150', name: 'Cosmic Idol',   accent: '#ff4fd8' },
	{ id: '121616316', name: 'Shooting Star', accent: '#6ab8ff' },
	{ id: '127282046', name: 'Hanabi Night',  accent: '#ff7eb6' },
	{ id: '131024549', name: 'Summer Rerun',  accent: '#4ff0ff' },
	{ id: '139853805', name: 'Last Train',    accent: '#ffe28a' },
];

// First entry is the featured project; the rest are listed in order.
const PROJECTS = [
	{ repo: 'neuro-karaoke-wrapper', fallback: 'A desktop wrapper for neurokaraoke.com' },
	{ repo: 'OsuTeams-Scraper', fallback: '' },
];
// After the curated list, also show up to this many other recently-updated (non-fork) repos.
const MORE_REPOS = 4;
const HIDE_REPOS = [GH_USER, 'portfolio'];


// ─── Helpers ─────────────────────────────────
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const imgSrc = (id, thumb) => `pixivimg/web/${id}${thumb ? '-thumb' : ''}.webp`;
const pixivUrl = id => `https://www.pixiv.net/artworks/${id}`;

// ─── Static noise ────────────────────────────
const tv = $('#tv');
const staticCanvas = $('#static');
const sctx = staticCanvas.getContext('2d');
staticCanvas.width = 192;
staticCanvas.height = 108;
const noise = sctx.createImageData(192, 108);
const noiseBuf = new Uint32Array(noise.data.buffer);
let staticOn = false;

function drawStatic() {
	if (!staticOn) return;
	for (let i = 0; i < noiseBuf.length; i++) {
		const v = (Math.random() * 255) | 0;
		noiseBuf[i] = 0xff000000 | (v << 16) | (v << 8) | v;
	}
	sctx.putImageData(noise, 0, 0);
	requestAnimationFrame(drawStatic);
}
function setStatic(on) {
	if (on === staticOn) return;
	staticOn = on;
	tv.classList.toggle('is-tuning', on);
	if (on) drawStatic();
}

// ─── Channels ────────────────────────────────
const imgs = [$('#tv-a'), $('#tv-b')];
let front = 0;
let current = -1;
let tuneToken = 0;

const guide = $('#guide');
guide.innerHTML = CHANNELS.map((c, i) => `
	<button class="guide__ch" style="background-image:url('${imgSrc(c.id, true)}')"
		data-ch="${i}" aria-label="Channel ${i + 1}: ${esc(c.name)}">
		<span>${String(i + 1).padStart(2, '0')}</span>
	</button>`).join('');

$('#credits').insertAdjacentHTML('beforeend', ' ' + CHANNELS.map(c =>
	`<a href="${pixivUrl(c.id)}" target="_blank" rel="noopener">#${c.id}</a>`).join(' · '));

async function tune(i, { instant = false } = {}) {
	i = (i + CHANNELS.length) % CHANNELS.length;
	if (i === current) return;
	current = i;
	const token = ++tuneToken;
	const ch = CHANNELS[i];

	// OSD + accent update immediately, like a real TV
	$('#ch-num').textContent = String(i + 1).padStart(2, '0');
	$('#ch-name').textContent = ch.name;
	const credit = $('#ch-credit');
	credit.href = pixivUrl(ch.id);
	credit.textContent = `art · pixiv #${ch.id} ↗`;
	document.documentElement.style.setProperty('--ch', ch.accent);
	$('#backdrop').style.backgroundImage = `url('${imgSrc(ch.id)}')`;
	$$('.js-chnum').forEach(el => (el.textContent = String(i + 1).padStart(2, '0')));
	$$('.js-chname').forEach(el => (el.textContent = ch.name));
	$$('.guide__ch').forEach((b, n) => b.setAttribute('aria-current', n === i));
	$(`.guide__ch[data-ch="${i}"]`).scrollIntoView({ block: 'nearest', inline: 'nearest' });

	const back = imgs[1 - front];
	back.src = imgSrc(ch.id);
	const fx = !instant && !reducedMotion;
	if (fx) setStatic(true);
	await Promise.all([back.decode().catch(() => {}), sleep(fx ? 320 : 0)]);
	if (token !== tuneToken) return; // a newer tune() superseded this one

	imgs[front].classList.remove('is-on');
	back.classList.add('is-on');
	front = 1 - front;
	if (fx) setTimeout(() => token === tuneToken && setStatic(false), 110);

	// Warm the cache for the neighbours
	const idle = window.requestIdleCallback || (fn => setTimeout(fn, 600));
	idle(() => [i + 1, i - 1].forEach(n => {
		new Image().src = imgSrc(CHANNELS[(n + CHANNELS.length) % CHANNELS.length].id);
	}));
}

$('#ch-prev').addEventListener('click', () => tune(current - 1));
$('#ch-next').addEventListener('click', () => tune(current + 1));
guide.addEventListener('click', e => {
	const b = e.target.closest('[data-ch]');
	if (b) tune(+b.dataset.ch);
});

tune(Math.floor(Math.random() * CHANNELS.length), { instant: true });

// ─── Keyboard: channel surfing + easter egg ──
let typed = '';
let yameroTimer;
addEventListener('keydown', e => {
	if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, [contenteditable]')) return;

	if (e.key === 'ArrowRight') tune(current + 1);
	else if (e.key === 'ArrowLeft') tune(current - 1);
	else if (/^[1-9]$/.test(e.key) && +e.key <= CHANNELS.length) tune(+e.key - 1);

	if (e.key.length === 1) {
		typed = (typed + e.key.toLowerCase()).slice(-6);
		if (typed === 'yamero') {
			typed = '';
			document.body.classList.add('yamero');
			clearTimeout(yameroTimer);
			yameroTimer = setTimeout(() => document.body.classList.remove('yamero'), reducedMotion ? 1500 : 6000);
		}
	}
});

// ─── Clock ───────────────────────────────────
const clock = $('#clock');
const tick = () => {
	clock.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false });
};
tick();
setInterval(tick, 1000);
$('#year').textContent = new Date().getFullYear();

// ─── Scroll reveals ──────────────────────────
const revealer = new IntersectionObserver(entries => {
	entries.forEach(en => {
		if (!en.isIntersecting) return;
		en.target.classList.add('in');
		revealer.unobserve(en.target);
	});
}, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
const observeReveals = root => $$('.reveal:not(.in)', root).forEach(el => revealer.observe(el));
observeReveals(document);

// ─── GitHub: program listings + downloads ────
const fmt = n => Number(n).toLocaleString('en-US');
const hhmm = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const SLOT = 30 * 60 * 1000; // each "program" is a 30-minute slot

function slotStart() {
	const now = Date.now();
	return now - (now % SLOT);
}

function countUp(el, target) {
	if (reducedMotion) { el.textContent = fmt(target); return; }
	const io = new IntersectionObserver(([en]) => {
		if (!en.isIntersecting) return;
		io.disconnect();
		const t0 = performance.now(), dur = 1400;
		const step = now => {
			const p = Math.min(1, (now - t0) / dur);
			el.textContent = fmt(Math.round(target * (1 - Math.pow(2, -10 * p))));
			if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(target);
		};
		requestAnimationFrame(step);
	}, { threshold: 0.4 });
	io.observe(el);
}

// GitHub allows 60 unauthenticated requests/hour per IP, so responses are cached in
// localStorage: fresh for 15 min, and reused (stale) whenever GitHub refuses or is down.
const GH_TTL = 15 * 60 * 1000;
async function gh(path, pick = x => x) {
	const key = `gh:${path}`;
	let cached = null;
	try { cached = JSON.parse(localStorage.getItem(key)); } catch { /* ignore */ }
	if (cached && Date.now() - cached.t < GH_TTL) return cached.data;
	try {
		const res = await fetch(`https://api.github.com/${path}`, { headers: { Accept: 'application/vnd.github+json' } });
		if (!res.ok) throw new Error(`GitHub ${res.status}`);
		const data = pick(await res.json());
		try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), data })); } catch { /* storage full/blocked */ }
		return data;
	} catch (err) {
		if (cached) return cached.data;
		throw err;
	}
}
const pickRepos = repos => repos.map(r => ({
	name: r.name, html_url: r.html_url, description: r.description, language: r.language,
	stargazers_count: r.stargazers_count, forks_count: r.forks_count, pushed_at: r.pushed_at,
	fork: r.fork, archived: r.archived,
}));
const pickReleases = rels => rels.map(r => ({
	tag_name: r.tag_name, assets: r.assets.map(a => ({ download_count: a.download_count })),
}));

function rowHTML(p, repo, i, start) {
	const url = repo?.html_url || `https://github.com/${GH_USER}/${p.repo}`;
	const desc = repo?.description || p.fallback || 'No description — just vibes.';
	const meta = repo ? `${repo.language ? esc(repo.language) + ' · ' : ''}★ ${repo.stargazers_count}` : '';
	const now = i === 0;
	const time = hhmm(new Date(start + i * SLOT));
	const label = now ? 'NOW' : i === 1 ? 'NEXT' : 'LATER';

	let extra = '';
	if (now) {
		const updated = repo ? new Date(repo.pushed_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '';
		const chips = repo ? [`⑂ ${repo.forks_count}`, `updated ${updated}`] : [];
		extra = `
			<span class="epg__feat">
				<ul class="chips">${chips.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
				<span class="dl">
					<output class="counter" id="total-downloads">—</output>
					<small id="feature-release">total downloads</small>
				</span>
			</span>
			<span class="epg__progress" aria-hidden="true"><i id="now-progress"></i></span>`;
	}

	return `
		<li class="epg__row${now ? ' is-now' : ''}">
			<a href="${esc(url)}" target="_blank" rel="noopener">
				<span class="epg__time"><b>${time}</b><small>${label}</small></span>
				<span class="epg__prog">
					<span class="epg__name">${esc(p.repo)}</span>
					<span class="epg__desc">${esc(desc)}</span>
				</span>
				<span class="epg__meta">${meta}</span>
				${extra}
			</a>
		</li>`;
}

async function loadProjects() {
	let byName = {};
	let extras = [];
	try {
		const repos = await gh(`users/${GH_USER}/repos?per_page=100&sort=pushed`, pickRepos);
		byName = Object.fromEntries(repos.map(r => [r.name, r]));
		const skip = new Set([...PROJECTS.map(p => p.repo), ...HIDE_REPOS].map(n => n.toLowerCase()));
		extras = repos
			.filter(r => !r.fork && !r.archived && !skip.has(r.name.toLowerCase()))
			.slice(0, MORE_REPOS)
			.map(r => ({ repo: r.name, fallback: '' }));
	} catch { /* render with fallbacks */ }

	const start = slotStart();
	$('#projects').innerHTML = [...PROJECTS, ...extras].map((p, i) => rowHTML(p, byName[p.repo], i, start)).join('');
	updateProgress();
}

function updateProgress() {
	const bar = $('#now-progress');
	if (bar) bar.style.setProperty('--p', ((Date.now() % SLOT) / SLOT).toFixed(4));
}

async function loadDownloads() {
	const [featured] = PROJECTS;
	const out = $('#total-downloads');
	if (!out) return;
	try {
		const releases = await gh(`repos/${GH_USER}/${featured.repo}/releases?per_page=100`, pickReleases);
		const total = releases.reduce((sum, r) => sum + r.assets.reduce((s, a) => s + a.download_count, 0), 0);
		countUp(out, total);
		if (releases[0]) $('#feature-release').textContent = `downloads · ${releases.length} releases · latest ${releases[0].tag_name}`;
	} catch {
		out.closest('.dl').hidden = true; // no data and nothing cached: just hide the box
	}
}

$('#guide-date').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
loadProjects().then(loadDownloads);
setInterval(updateProgress, 15 * 1000);
// Re-render when the half-hour slot rolls over so NOW / NEXT stay honest
setTimeout(function roll() {
	loadProjects().then(loadDownloads);
	setTimeout(roll, SLOT);
}, SLOT - (Date.now() % SLOT) + 500);

// ─── Twitch live status (via DecAPI, no token needed) ───
const TWITCH_USER = 'aferil_';

async function checkLive() {
	const pill = $('#live');
	try {
		const res = await fetch(`https://decapi.me/twitch/uptime/${TWITCH_USER}`, { cache: 'no-store' });
		const text = (await res.text()).trim();
		// Live → "1 hour, 12 minutes, 3 seconds"; offline → "aferil_ is offline"; errors are other text
		const live = res.ok && /\d+\s+(second|minute|hour|day)/i.test(text) && !/offline/i.test(text);
		pill.dataset.state = live ? 'live' : 'offline';
		$('#live-text').textContent = live ? 'LIVE NOW' : 'OFFLINE';
		$('#live-up').textContent = live
			? text.replace(/(\d+)\s+(day|hour|minute)s?/gi, (_, n, u) => n + u[0].toLowerCase()).replace(/,?\s*\d+\s+seconds?/i, '').replace(/,\s*/g, ' ')
			: '';
		pill.title = live ? `Live on twitch.tv/${TWITCH_USER} — come hang out` : `twitch.tv/${TWITCH_USER} (offline)`;
	} catch {
		pill.dataset.state = 'offline';
		$('#live-text').textContent = 'TWITCH';
		$('#live-up').textContent = '';
	}
}
checkLive();
setInterval(checkLive, 2 * 60 * 1000);

// ─── Background music: radio.js (Jamendo) ───
// Tries to start as soon as the page opens. Browsers usually block sound until the visitor
// interacts, so if that fails it starts on their first click/tap/key instead (unless they
// turned it off before). The HUD pill and the turntable buttons toggle it; the choice is remembered.
const np = $('#np');
const lofiBtn = $('#lofi');
let musicStarted = false;

Radio.onChange(({ playing, mode, track }) => {
	lofiBtn.setAttribute('aria-pressed', playing);
	$('#lofi-text').textContent = playing ? 'LOFI ON' : 'LOFI OFF';
	np.classList.toggle('is-playing', playing);
	$('#np-play').setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
	$('#np-next').hidden = mode !== 'jamendo';
	if (playing && Radio.audible) musicStarted = true;
	$('#np-status').textContent = mode === 'offline' ? 'Off air' : playing ? 'Now listening' : musicStarted ? 'Paused' : 'Click anywhere to listen';

	if (!track) return;
	$('#track-title').textContent = track.name;
	const artist = $('#track-artist');
	artist.textContent = track.artist;
	if (track.url) { artist.href = track.url; artist.title = 'Listen on Jamendo'; }
	else { artist.removeAttribute('href'); artist.removeAttribute('title'); }

	const lic = $('#np-license');
	lic.hidden = !track.license;
	if (track.license) lic.href = track.license;

	$('#track-art').style.backgroundImage = track.cover
		? `url('${track.cover.replace(/'/g, '%27')}')`
		: '';
});
Radio.prepare();

function toggleMusic() {
	const on = !Radio.playing;
	Radio.toggle();
	localStorage.setItem('lofi', on ? 'on' : 'off');
}
lofiBtn.addEventListener('click', toggleMusic);
$('#np-play').addEventListener('click', toggleMusic);
$('#np-next').addEventListener('click', () => Radio.next());

const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown'];
function musicOnFirstGesture(e) {
	if (Radio.audible) return stopListening();
	if (e.target.closest?.('#lofi, #np-play, #np-next')) return stopListening(); // those buttons handle themselves
	if (localStorage.getItem('lofi') === 'off') return stopListening();
	Radio.unlock();
	// keep listening until sound really starts (some events don't count as activation on touch)
	setTimeout(() => Radio.audible && stopListening(), 400);
}
function stopListening() {
	GESTURES.forEach(ev => removeEventListener(ev, musicOnFirstGesture, true));
}
GESTURES.forEach(ev => addEventListener(ev, musicOnFirstGesture, true));

// try right away (works when the browser allows autoplay, e.g. returning visitors)
if (localStorage.getItem('lofi') !== 'off') Radio.start();
