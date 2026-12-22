'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const platforms = {
  mac: {
    name: 'Mac', format: 'Universal · .dmg',
    install: 'Open the .dmg file and drag Desk Buddy into Applications.',
  },
  windows: {
    name: 'Windows', format: 'x64 · .exe',
    install: 'Open the .exe file and follow the installation prompts.',
  },
  linux: {
    name: 'Linux', format: 'x64 · .deb · Ubuntu, Debian, Mint',
    install: 'Open the .deb file and choose Install. On other kinds of Linux, use the AppImage from All downloads.',
  },
};

function detectOS({ userAgent, platform, userAgentData, maxTouchPoints }) {
  const os = userAgentData?.platform || platform || '';
  // iPadOS can report MacIntel in desktop mode.
  if (userAgentData?.mobile || /Android|iPhone|iPad|iPod|CrOS/i.test(userAgent)
      || (/^Mac/i.test(os) && maxTouchPoints > 1)) return null;
  if (/^Win/i.test(os)) return 'windows';
  if (/^Mac/i.test(os)) return 'mac';
  if (/^Linux/i.test(os)) return 'linux';
  return null;
}

// Linux leads with the Debian package: it installs with a double-click. An AppImage has to be
// allowed to run by hand first, which stopped the first owner test (2026-12-21, Ubuntu).
const fileFor = key => key === 'linux' ? 'deb' : key === 'appimage' ? 'linux' : key;

const system = detectOS(navigator);
const release = window.deskBuddyRelease;
const primary = $('#primary');
let selected = system;

function setDownload(link, target) {
  const file = release?.files[target];
  if (!file) return;
  link.href = file.url;
  link.download = file.name;
}

function selectSystem(os) {
  selected = os;
  $('#install-copy').textContent = platforms[os].install;
  for (const row of $$('[data-system]')) row.open = row.dataset.system === os;
}

if (system) {
  selectSystem(system);
  primary.querySelector('span').textContent = 'Download for ' + platforms[system].name;
  primary.querySelector('.os').removeAttribute('hidden');
  primary.querySelector('.os use').setAttribute('href', '#' + system);
  primary.dataset.os = system;
  $('#platforms span').textContent = 'Also for';
  $('#platforms [data-os="' + system + '"]').hidden = true;
} else {
  primary.querySelector('span').textContent = 'Choose your computer';
  $('#platforms span').hidden = true;
}

// A published installer downloads directly. The preview and OS picker open the
// local dialog instead. Linux also has an AppImage in the picker.
for (const link of $$('[data-os]')) {
  const os = link.dataset.os;
  setDownload(link, fileFor(os));
  link.addEventListener('click', () => selectSystem(os));
}

function icon(id, className) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}

function showDownloads() {
  $('#release-status').textContent = release
    ? 'Desk Buddy ' + release.version + ' · Choose the installer for your computer.'
    : 'The installers aren’t published yet. When they’re ready, visit meetdeskbuddy.com on the computer you’ll pair with your display.';
  const choices = Object.keys(platforms);
  if (release) choices.push('appimage');
  const items = choices.map(key => {
    const os = key === 'appimage' ? 'linux' : key;
    const a = document.createElement('a');
    a.href = '#install';
    setDownload(a, fileFor(key));
    a.addEventListener('click', () => selectSystem(os));
    if (key === selected) a.classList.add('recommended');
    const label = document.createElement('small');
    label.textContent = release ? (key === 'appimage' ? 'x64 · .AppImage · other Linux' : platforms[os].format) : 'Setup guide';
    a.append(icon(os, 'os'), platforms[os].name, label, icon(release ? 'down' : 'arrow', 'stroke'));
    return a;
  });
  $('#files').replaceChildren(...items);
  $('#platform-info').hidden = !release;
  $('#platform-info').textContent = 'The installers are unsigned. You may see a warning the first time you open the app.';
}

if (release) {
  $('#all-files').hidden = false;
  $('#checksum-link').hidden = false;
  for (const { name, sha256 } of Object.values(release.files)) {
    const digest = document.createElement('code');
    digest.textContent = sha256;
    $('#checksums').append(name, digest);
  }
} else {
  $('#checksums').textContent = 'Checksums will appear here with the first release.';
}

// These links can be shared, opened directly from the desktop app, and revisited with Back.
const dialog = $('#details');
const sections = $$('[data-panel]');
const homeTitle = document.title;
function route() {
  const panel = sections.find(el => el.dataset.panel === location.hash.slice(1));
  if (!panel) {
    if (dialog.open) dialog.close();
    document.title = homeTitle;
    return;
  }
  for (const section of sections) section.hidden = section !== panel;
  if (panel.dataset.panel === 'downloads') showDownloads();
  $('#panel-title').textContent = panel.dataset.title;
  document.title = panel.dataset.title + ' — Desk Buddy';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('.close').focus({ preventScroll: true });
}
function closeDialog() {
  history.replaceState(null, '', location.href.split('#')[0]);
  route();
}
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeDialog();
});
$('.close').addEventListener('click', closeDialog);
dialog.addEventListener('click', event => {
  if (event.target === dialog) closeDialog();
});
window.addEventListener('hashchange', route);
route();

const views = [
  ['hero', $('#product').alt],
  ['front', 'Front view of Desk Buddy showing sample usage on the e-paper display.'],
  ['rear', 'Rear view of the angular enclosure, pivot stand and USB-C port.'],
];
const dots = $$('.views button');
let current = 0;
function showView(index) {
  current = (index + views.length) % views.length;
  const [name, description] = views[current];
  const product = $('#product');
  product.src = 'assets/' + name + '.webp';
  product.alt = description;
  dots.forEach((dot, i) => {
    if (i === current) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });
  $('#view-status').textContent = description;
}
dots.forEach((dot, i) => dot.addEventListener('click', () => showView(i)));
$('.previous').addEventListener('click', () => showView(current - 1));
$('.next').addEventListener('click', () => showView(current + 1));
$('.viewer').addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    showView(current + (e.key === 'ArrowRight' ? 1 : -1));
    if (dots.includes(e.target)) dots[current].focus();
  }
});
let swipe;
$('.stage').addEventListener('pointerdown', e => {
  if (e.isPrimary) swipe = { x: e.clientX, y: e.clientY };
});
$('.stage').addEventListener('pointercancel', () => { swipe = null; });
$('.stage').addEventListener('pointerup', e => {
  if (!e.isPrimary || !swipe) return;
  const dx = e.clientX - swipe.x;
  if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(e.clientY - swipe.y)) showView(current + (dx > 0 ? -1 : 1));
  swipe = null;
});
