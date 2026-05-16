import './popup.css';
import {
  enableSite,
  getActiveTabSiteKey,
  getDisabledSites,
  sortDisabledSitesForDisplay,
} from './storage';

const listEl = document.getElementById('list') as HTMLUListElement;
const emptyEl = document.getElementById('empty') as HTMLParagraphElement;

async function render(): Promise<void> {
  const [sites, currentSite] = await Promise.all([
    getDisabledSites(),
    getActiveTabSiteKey(),
  ]);
  const ordered = sortDisabledSitesForDisplay(sites, currentSite);
  listEl.innerHTML = '';

  if (ordered.length === 0) {
    emptyEl.classList.remove('hidden');
    listEl.classList.add('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  listEl.classList.remove('hidden');

  for (const site of ordered) {
    const isCurrent = site === currentSite;
    const li = document.createElement('li');
    li.className = isCurrent ? 'site-item site-item-current' : 'site-item';

    const name = document.createElement('span');
    name.className = 'site-name';
    name.textContent = isCurrent ? `${site} (this tab)` : site;
    name.title = site;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-remove';
    btn.textContent = 'Re-enable';
    btn.addEventListener('click', async () => {
      await enableSite(site);
      await render();
    });

    li.append(name, btn);
    listEl.appendChild(li);
  }
}

render();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.disabledSites) {
    void render();
  }
});
