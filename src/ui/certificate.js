// Төгсгөл: гэрчилгээ (нэр, PNG, хуваалцах), «Шинээр эхлэх».
import { stations } from '../content.js';
import { done, found, acts, visited, saveDone, saveFound, saveActs, saveVisited, loadName, saveName } from '../store.js';
import * as sfx from '../audio.js';
import { UI, SHAGAI } from '../icons.js';
import { drawCert, ensureCertFonts } from '../cert.js';
import { tr, fmt, isEN } from '../i18n.js';
import { $, download } from './dom.js';
import { ui, confetti } from './effects.js';
import { openOverlay, closeOverlay } from './overlays.js';

export const certDate = () => {
  const d = new Date();
  return isEN
    ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : fmt('cert.date', { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() });
};

export function setupCertificate(app) {
  const certData = () => ({
    name: $('cert-name').value,
    shagai: done.size,
    found: found.size,
    total: app.view.totalItems,
    date: certDate(),
  });
  let certTimer;
  const redrawCert = () => {
    clearTimeout(certTimer);
    certTimer = setTimeout(() => drawCert($('cert-canvas'), certData()), 120);
  };
  app.showCert = async () => {
    $('cert-name').value = loadName();
    $('cert-stats').textContent =
      fmt('ui.nShagai', { n: done.size }) +
      (app.hasItems ? ' · ' + fmt('ui.aBDiscoveries', { a: found.size, b: app.view.totalItems }) : '') +
      ' · ' +
      tr('ui.n10Stations');
    $('fin-shagai').innerHTML = stations.map((_, i) => SHAGAI.replace('class="st-ic', `style="--i:${i}" class="st-ic`)).join('');
    $('cert-reset').classList.remove('confirm');
    $('cert-reset').textContent = tr('ui.startOver');
    openOverlay('cert');
    sfx.playReward();
    confetti(80);
    $('cert-preview').classList.add('skeleton');
    await ensureCertFonts();
    drawCert($('cert-canvas'), certData());
    $('cert-preview').classList.remove('skeleton');
    $('cert-name').focus({ preventScroll: true });
  };
  const certBlob = () =>
    new Promise((res) => {
      drawCert($('cert-canvas'), certData());
      $('cert-canvas').toBlob(res, 'image/png');
    });
  $('cert-png').onclick = async () => {
    const blob = await certBlob();
    download(blob, 'mongol-ayan-gerchilgee.png');
  };
  $('cert-share').onclick = async () => {
    const url = location.origin + location.pathname;
    const text = tr('ui.iTravelledAll10Stations');
    try {
      const file = new File([await certBlob()], 'mongol-ayan-gerchilgee.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: tr('ui.mongolAyan'), text });
      else if (navigator.share) await navigator.share({ title: tr('ui.mongolAyan'), text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        ui.toast('ui.copied', 'ui.linkCopiedSendItTo', UI.check);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') ui.toast('ui.couldNotShare', 'ui.downloadThePngAndSend', UI.warn);
    }
  };

  $('cert-name').oninput = (e) => {
    saveName(e.target.value);
    redrawCert();
  };
  $('cert-close').onclick = () => closeOverlay('cert');
  $('cert').addEventListener('click', (e) => {
    if (e.target.id === 'cert') closeOverlay('cert');
  });
  // Шинээр эхлэх: confirm() биш, хоёр дахь даралтаар баталгаажуулна
  $('cert-reset').onclick = (e) => {
    const b = e.currentTarget;
    if (!b.classList.contains('confirm')) {
      b.classList.add('confirm');
      b.textContent = tr('ui.allShagaiWillBeErased');
      return;
    }
    done.clear();
    saveDone();
    found.clear();
    saveFound();
    app.view.syncStars(found);
    acts.clear();
    saveActs();
    visited.clear();
    saveVisited();
    closeOverlay('cert');
    app.goTo(0);
  };
}
