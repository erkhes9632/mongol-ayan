// Төгсгөл: гэрчилгээ (нэр, PNG, хуваалцах), «Шинээр эхлэх».
import { stations } from '../content.js';
import { done, found, resetProgress, loadName, saveName } from '../store.js';
import * as sfx from '../audio.js';
import { UI, SHAGAI } from '../icons.js';
import { drawCert, ensureCertAssets } from '../cert.js';
import { tr, fmt, isEN } from '../i18n.js';
import { SITE_URL } from '../site.js';
import { $, download } from './dom.js';
import { ui, confetti } from './effects.js';
import { openOverlay, closeOverlay, confirmButton } from './overlays.js';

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
    openOverlay('cert');
    sfx.playReward();
    confetti(80);
    $('cert-preview').classList.add('skeleton');
    await ensureCertAssets();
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
    const url = isEN ? `${SITE_URL}en/` : SITE_URL;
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
  app.reset = () => {
    resetProgress();
    app.view.syncStars(found);
    app.goTo(0);
  };
  confirmButton($('cert-reset'), tr('ui.startOver'), tr('ui.allShagaiWillBeErased'), () => {
    closeOverlay('cert', false);
    app.reset();
  });
}
