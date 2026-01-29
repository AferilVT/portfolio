const backgrounds = ['pixivimg/139658056_p0.jpg', 'pixivimg/131024549_p0.png', 'pixivimg/127282046_p0.png', 'pixivimg/121616316_p0.png', 'pixivimg/139853805_p0.jpg', 'pixivimg/106037150_p0.png'];
document.getElementById('bg').style.backgroundImage = `url('${backgrounds[Math.floor(Math.random() * backgrounds.length)]}')`;

// 🕒 Compact Live Clock
const updateClock = () => {
    const now = new Date();
    document.getElementById('clock').innerText = now.toLocaleTimeString('en-GB', { 
        hour12: false, 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit' 
    });
};

// 📈 Simplified Download Tracker
const fetchGlobalDownloads = async () => {
    const API = "https://api.github.com/repos/AferilVT/neuro-karaoke-wrapper/releases";
    try {
        const res = await fetch(API);
        const releases = await res.json();
        let total = 0;

        releases.forEach(r => {
            r.assets.forEach(a => {
                total += a.download_count;
            });
        });

        document.getElementById('total-downloads').innerText = total.toLocaleString();
    } catch (e) {
        document.getElementById('total-downloads').innerText = "OFFLINE";
    }
};

// Initialize
setInterval(updateClock, 1000);
updateClock();
fetchGlobalDownloads();
// Refresh stats every 5 minutes
setInterval(fetchGlobalDownloads, 5 * 60 * 1000);

const fetchProjects = async () => {
	const projectsEl = document.getElementById('projects');
	try {
		const res = await fetch('https://api.github.com/users/AferilVT/repos');
		const repos = await res.json();
		const target = ["neuro-karaoke-wrapper", "OsuTeams-Scraper"];
		const filtered = repos.filter(r => target.includes(r.name));

		projectsEl.innerHTML = filtered.map(repo => `
			<div class="project-card">
				<h3><a href="${repo.html_url}" target="_blank">${repo.name}</a></h3>
				<p class="project-desc">${repo.description || ''}</p>
				<div class="project-meta">
					<span>★ ${repo.stargazers_count} ⑂ ${repo.forks_count}</span>
					<span>${repo.language || ''}</span>
				</div>
			</div>
		`).join('');
	} catch (e) { projectsEl.innerHTML = 'Error loading projects'; }
};

const updateMusic = () => {
	const track = { title: "Internet Yamero", artist: "Aiobahn feat. KOTOKO", art: "https://static.wikia.nocookie.net/iowiro/images/2/2e/INTERNET_YAMERO.jpg" };
	document.getElementById('track-title').innerText = track.title;
	document.getElementById('track-artist').innerText = track.artist;
	document.getElementById('track-art').style.backgroundImage = `url('${track.art}')`;
};

fetchProjects();
updateMusic();