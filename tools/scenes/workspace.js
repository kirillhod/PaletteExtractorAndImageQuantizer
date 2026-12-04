// @ts-check
/**
 * Browser scene for the README workspace capture.
 *
 * The capture tool serves the source at `/tmp/capture-source.png`; this script sets the
 * documented workspace state and returns it so the tool can fail loudly on a wrong frame.
 */
(async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const out = {};

  const localeToggle = document.getElementById('locale-toggle');
  for (let i = 0; i < 3 && document.documentElement.dataset.locale !== 'en'; i++) {
    localeToggle.click();
    await wait(100);
  }
  const themeToggle = document.getElementById('theme-toggle');
  for (let i = 0; i < 4 && document.documentElement.dataset.theme !== 'dark'; i++) {
    themeToggle.click();
    await wait(100);
  }

  const response = await fetch(`/tmp/capture-source.png?v=${Date.now()}`);
  if (!response.ok) throw new Error(`capture source missing: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const file = new File([bytes], 'hydrangea.png', { type: 'image/png' });
  const transfer = new DataTransfer();
  transfer.items.add(file);
  document.dispatchEvent(
    new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }),
  );
  await wait(200);
  const replaceDialog = document.getElementById('replace-image-dialog');
  if (replaceDialog?.open) {
    document.getElementById('replace-image-confirm')?.click();
    await wait(300);
  }
  for (let i = 0; i < 200; i++) {
    if (!document.getElementById('export-indexed')?.disabled) break;
    await wait(100);
  }

  const setSelect = (id, value) => {
    const node = document.getElementById(id);
    node.value = value;
    node.dispatchEvent(new Event('change', { bubbles: true }));
  };
  setSelect('method', 'wu');
  const colors = document.getElementById('colors');
  colors.value = '24';
  colors.dispatchEvent(new Event('input', { bubbles: true }));
  colors.dispatchEvent(new Event('change', { bubbles: true }));
  document.getElementById('colors-number').value = '24';
  document.getElementById('colors-number').dispatchEvent(new Event('change', { bubbles: true }));
  setSelect('space', 'oklab');
  await wait(600);
  setSelect('palette-sort', 'hue');
  await wait(700);

  const edit = document.getElementById('palette-edit');
  if (edit?.getAttribute('aria-pressed') !== 'true') edit?.click();
  await wait(100);
  const swatches = document.querySelectorAll('.peiq-swatch');
  swatches[7]?.click();
  await wait(500);

  out.status = document.getElementById('statusbar').innerText;
  out.palette = [...document.querySelectorAll('.peiq-swatch')].map((node) =>
    node.style.getPropertyValue('--swatch'),
  );
  out.count = document.getElementById('palette-count')?.textContent ?? '';
  out.theme = document.documentElement.dataset.theme;
  out.locale = document.documentElement.dataset.locale;
  return out;
})()
