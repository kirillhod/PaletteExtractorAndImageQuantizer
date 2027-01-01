// @ts-check
/**
 * Browser scene for the README workspace capture.
 *
 * The capture tool serves the source at `/tmp/capture-source.png`; this script sets the
 * documented workspace state and returns it so the tool can fail loudly on a wrong frame.
 */
(async () => {
  const waitFor = async (predicate, label, timeout = 15000) => {
    const deadline = Date.now() + timeout;
    for (;;) {
      const value = await predicate();
      if (value) return value;
      if (Date.now() > deadline) throw new Error(`workspace scene timed out: ${label}`);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  };
  const frames = () =>
    new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
    );
  const element = (id) => {
    const node = document.getElementById(id);
    if (!node) throw new Error(`workspace scene missing #${id}`);
    return node;
  };
  const setSelect = (id, value) => {
    const node = element(id);
    node.value = value;
    node.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const frame = element('canvas-frame');
  const preview = async (trigger, label) => {
    let sawBusy = false;
    trigger();
    await waitFor(() => {
      const busy = frame.getAttribute('aria-busy') === 'true';
      if (busy) sawBusy = true;
      return sawBusy && !busy;
    }, label);
    await frames();
  };
  const out = {};

  const localeToggle = element('locale-toggle');
  for (let i = 0; i < 3 && document.documentElement.dataset.locale !== 'en'; i++) {
    localeToggle.click();
  }
  const themeToggle = element('theme-toggle');
  for (let i = 0; i < 4 && document.documentElement.dataset.theme !== 'dark'; i++) {
    themeToggle.click();
  }
  await waitFor(
    () =>
      document.documentElement.dataset.locale === 'en' &&
      document.documentElement.dataset.theme === 'dark',
    'locale and theme',
    2000,
  );

  const response = await fetch(`/tmp/capture-source.png?v=${Date.now()}`);
  if (!response.ok) throw new Error(`capture source missing: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const file = new File([bytes], 'hydrangea.png', { type: 'image/png' });
  const transfer = new DataTransfer();
  transfer.items.add(file);
  document.dispatchEvent(
    new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }),
  );

  let replaceConfirmed = false;
  await waitFor(() => {
    const replaceDialog = document.getElementById('replace-image-dialog');
    if (replaceDialog?.open) {
      if (!replaceConfirmed) {
        replaceConfirmed = true;
        document.getElementById('replace-image-confirm')?.click();
      }
      return false;
    }
    const workspace = document.getElementById('workspace');
    return Boolean(
      workspace &&
        !workspace.hidden &&
        !element('export-indexed').disabled &&
        document.querySelectorAll('#palette-strip .peiq-swatch').length >= 2,
    );
  }, 'source image preview');

  await preview(() => {
    setSelect('method', 'wu');
    const colors = element('colors');
    colors.value = '24';
    colors.dispatchEvent(new Event('input', { bubbles: true }));
    colors.dispatchEvent(new Event('change', { bubbles: true }));
    const colorsNumber = element('colors-number');
    colorsNumber.value = '24';
    colorsNumber.dispatchEvent(new Event('change', { bubbles: true }));
    setSelect('space', 'oklab');
  }, 'workspace extraction');
  await waitFor(
    () => (element('palette-count')?.textContent ?? '').includes('24'),
    '24-color palette',
  );

  await preview(() => setSelect('palette-sort', 'hue'), 'hue sort preview');

  const edit = element('palette-edit');
  if (edit.getAttribute('aria-pressed') !== 'true') edit.click();
  await waitFor(() => edit.getAttribute('aria-pressed') === 'true', 'edit mode');
  const swatches = document.querySelectorAll('#palette-strip .peiq-swatch');
  if (swatches.length < 8) {
    throw new Error(`workspace scene expected 8 swatches, got ${swatches.length}`);
  }
  swatches[7].click();
  await waitFor(
    () =>
      document.querySelectorAll('#palette-strip .peiq-swatch.is-selected').length === 1 &&
      (element('palette-hex')?.value ?? '').length > 0,
    'swatch selection',
  );
  await frames();

  out.status = element('statusbar').innerText;
  out.palette = [...document.querySelectorAll('.peiq-swatch')].map((node) =>
    node.style.getPropertyValue('--swatch'),
  );
  out.count = document.getElementById('palette-count')?.textContent ?? '';
  out.theme = document.documentElement.dataset.theme;
  out.locale = document.documentElement.dataset.locale;
  return out;
})();
