/* ════════════════════════════════════════════
   radio.js — background lofi radio
   Plays Creative Commons lofi from Jamendo (https://developer.jamendo.com).
   If there is no client id or Jamendo is unreachable, the radio shows as
   offline and stays quiet.
   ════════════════════════════════════════════ */

// Get a free client id at https://devportal.jamendo.com and paste it here.
const JAMENDO_CLIENT_ID = '6148c9f6';

const Radio = (() => {
	const VOLUME = 0.05;                 // 5%
	const CACHE_KEY = 'jamendo:lofi:v1';
	const CACHE_TTL = 6 * 60 * 60 * 1000; // re-fetch the playlist every 6 hours
	const OFFLINE_TRACK = {
		name: 'Radio offline',
		artist: 'no signal right now',
		cover: null, url: null, license: null,
	};

	const audio = new Audio();
	audio.preload = 'none';
	audio.volume = 0;

	let tracks = [];
	let idx = 0;
	let mode = null;          // 'jamendo' | 'offline' (decided by prepare())
	let playing = false;
	let failures = 0;
	let fadeTimer;
	const listeners = [];

	const current = () => (mode === 'jamendo' ? tracks[idx] : mode === 'offline' ? OFFLINE_TRACK : null);
	const emit = () => {
		const s = { playing, mode, track: current() };
		listeners.forEach(fn => fn(s));
		updateMediaSession(s);
	};

	function shuffle(a) {
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	}

	async function fetchPlaylist() {
		if (!JAMENDO_CLIENT_ID) return [];
		let cached = null;
		try { cached = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { /* ignore */ }
		if (cached && Date.now() - cached.t < CACHE_TTL && cached.data.length) return cached.data;

		const params = new URLSearchParams({
			client_id: JAMENDO_CLIENT_ID,
			format: 'json',
			limit: '60',
			fuzzytags: 'lofi chillhop',
			audioformat: 'mp32',
			imagesize: '300',
			order: 'popularity_month',
			include: 'licenses',
		});
		try {
			const res = await fetch(`https://api.jamendo.com/v3.0/tracks/?${params}`);
			const json = await res.json();
			if (json.headers?.status !== 'success') throw new Error(json.headers?.error_message || 'Jamendo error');
			const data = json.results
				.filter(t => t.audio)
				.map(t => ({
					name: t.name,
					artist: t.artist_name,
					cover: t.album_image || t.image || null,
					audio: t.audio,
					url: t.shareurl || `https://www.jamendo.com/track/${t.id}`,
					license: t.license_ccurl || null,
				}));
			try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data })); } catch { /* ignore */ }
			return data;
		} catch (err) {
			if (cached?.data?.length) return cached.data; // stale beats nothing
			throw err;
		}
	}

	// Load the playlist up front, so start() can call audio.play() straight
	// from the visitor's click (some browsers, e.g. Safari, insist on that).
	let ready = null;
	function prepare() {
		ready ??= fetchPlaylist()
			.then(list => {
				tracks = shuffle(list.slice());
				mode = tracks.length ? 'jamendo' : 'offline';
			})
			.catch(() => { mode = 'offline'; })
			.then(() => {
				if (mode === 'jamendo') audio.src = tracks[0].audio;
				emit();
			});
		return ready;
	}

	function fadeTo(target, ms = 1500) {
		clearInterval(fadeTimer);
		const from = audio.volume, t0 = performance.now();
		fadeTimer = setInterval(() => {
			const p = Math.min(1, (performance.now() - t0) / ms);
			audio.volume = from + (target - from) * p;
			if (p === 1) clearInterval(fadeTimer);
		}, 50);
	}

	function playCurrent() {
		audio.play()
			.then(() => { failures = 0; fadeTo(VOLUME); emit(); })
			.catch(err => {
				if (err?.name === 'NotAllowedError') { playing = false; emit(); } // no user gesture yet
			});
	}

	function goOffline() {
		audio.pause();
		mode = 'offline';
		playing = false;
		emit();
	}

	async function start() {
		if (playing) return;
		playing = true;
		if (!mode) { emit(); await prepare(); if (!playing) return; }
		if (mode === 'jamendo') playCurrent(); // a blocked autoplay flips `playing` back off
		else playing = false;                  // offline: nothing to play
		emit();
	}

	function stop() {
		if (!playing) return;
		playing = false;
		fadeTo(0, 400);
		setTimeout(() => !playing && audio.pause(), 420);
		emit();
	}

	function next() {
		if (mode !== 'jamendo' || !tracks.length) return;
		idx = (idx + 1) % tracks.length;
		audio.src = tracks[idx].audio;
		audio.volume = playing ? VOLUME : 0;
		if (playing) playCurrent();
		emit();
	}

	audio.addEventListener('ended', next);
	audio.addEventListener('error', () => {
		if (mode !== 'jamendo' || !playing) return;
		// skip broken tracks; give up on Jamendo after a few in a row
		if (++failures >= 4) goOffline(); else next();
	});

	// pause while the tab is hidden, pick back up when it returns
	let pausedByHide = false;
	document.addEventListener('visibilitychange', () => {
		if (mode !== 'jamendo') return;
		if (document.hidden && playing) { audio.pause(); pausedByHide = true; }
		else if (!document.hidden && pausedByHide) { pausedByHide = false; if (playing) audio.play().catch(() => {}); }
	});

	// OS media controls / lock screen
	function updateMediaSession({ playing: p, track }) {
		if (!('mediaSession' in navigator) || !track) return;
		navigator.mediaSession.metadata = new MediaMetadata({
			title: track.name,
			artist: track.artist,
			album: 'AferilVT radio',
			artwork: track.cover ? [{ src: track.cover, sizes: '300x300', type: 'image/jpeg' }] : [],
		});
		navigator.mediaSession.playbackState = p ? 'playing' : 'paused';
	}
	if ('mediaSession' in navigator) {
		navigator.mediaSession.setActionHandler('play', () => start());
		navigator.mediaSession.setActionHandler('pause', () => stop());
		try { navigator.mediaSession.setActionHandler('nexttrack', () => next()); } catch { /* unsupported */ }
	}

	// called from a user gesture: make sure sound is actually coming out
	function unlock() {
		if (mode === 'jamendo') {
			if (audio.paused) { playing = true; playCurrent(); emit(); }
		} else if (!mode) start();
	}
	const audible = () => mode === 'jamendo' && !audio.paused;

	return {
		prepare, start, stop, next, unlock,
		get audible() { return audible(); },
		toggle: () => (playing ? stop() : start()),
		onChange: fn => { listeners.push(fn); fn({ playing, mode, track: current() }); },
		get playing() { return playing; },
	};
})();
