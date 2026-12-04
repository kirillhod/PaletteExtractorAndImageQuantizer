// @ts-check
/**
 * Browser scene for the README map/dither capture. It runs after the workspace scene
 * has loaded the source, and returns the palette state so the tool can verify it.
 */
(async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const setSelect = (id, value) => {
    const node = document.getElementById(id);
    node.value = value;
    node.dispatchEvent(new Event('change', { bubbles: true }));
  };
  document.getElementById('mode-map')?.click();
  await wait(300);
  setSelect('palette-select', 'gameboy-dmg');
  setSelect('dither-method', 'floyd-steinberg');
  const ditherSection = document.querySelectorAll('.peiq-rail-section')[1];
  if (ditherSection instanceof HTMLDetailsElement) ditherSection.open = true;
  const strength = document.getElementById('dither-strength');
  if (strength) {
    strength.value = '80';
    strength.dispatchEvent(new Event('input', { bubbles: true }));
    strength.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const serpentine = document.getElementById('dither-serpentine');
  if (serpentine) serpentine.checked = true;
  const edge = document.getElementById('edge-stop');
  if (edge) {
    edge.value = '50';
    edge.dispatchEvent(new Event('input', { bubbles: true }));
  }
  setSelect('transparent-index', '-1');
  setSelect('palette-sort', 'source');
  const edit = document.getElementById('palette-edit');
  if (edit?.getAttribute('aria-pressed') === 'true') edit.click();
  await wait(900);
  return {
    status: document.getElementById('statusbar').innerText,
    count: document.getElementById('palette-status')?.textContent ?? '',
    dither: document.getElementById('dither-method')?.value,
    theme: document.documentElement.dataset.theme,
    locale: document.documentElement.dataset.locale,
  };
})()
