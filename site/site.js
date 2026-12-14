// Points the main download button at the visitor's computer and marks its card.
(function () {
  const ua = navigator.userAgent, p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Mac/.test(p));
  const os = mobile ? 'web' : /Win/i.test(p + ua) ? 'windows' : /Mac/i.test(p + ua) ? 'mac' : /Linux|X11|CrOS/i.test(p + ua) ? 'linux' : '';
  if (!os) return;
  const card = document.querySelector('.card[data-os="' + os + '"]');
  if (card) card.classList.add('mine');
  const main = document.querySelector('#cta .btn.primary'), note = document.getElementById('ctaNote');
  const base = 'https://github.com/ShakedBraimok/cucbile/releases/latest/download/';
  if (os === 'windows') { main.href = base + 'Cubicle-windows-x64-setup.exe'; main.textContent = 'Download for Windows'; }
  if (os === 'linux') { main.href = base + 'Cubicle-linux-x86_64.AppImage'; main.textContent = 'Download for Linux'; note.innerHTML = 'AppImage for any distribution. <a href="#download">.deb, .rpm and ARM</a>'; }
  if (os === 'mac') { main.href = '#download'; main.textContent = 'Download for Mac'; note.textContent = 'Apple silicon and Intel versions below.'; }
  if (os === 'web') { main.href = 'app/'; main.textContent = 'Open Cubicle'; note.textContent = 'On a phone, Cubicle runs in your browser. The desktop app is for macOS, Windows and Linux.'; main.nextElementSibling.remove(); }
})();
