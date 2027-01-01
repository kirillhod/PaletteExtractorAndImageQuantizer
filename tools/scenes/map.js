// @ts-check
/**
 * Browser scene for the README map/dither capture. It runs after the workspace scene
 * has loaded the source, and returns the palette state so the tool can verify it.
 */
(async () => {
  const waitFor = async (predicate, label, timeout = 15000) => {
    const deadline = Date.now() + timeout;
    for (;;) {
      const value = await predicate();
      if (value) return value;
      if (Date.now() > deadline) throw new Error(`map scene timed out: ${label}`);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  };
  const frames = () =>
    new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
    );
  const element = (id) => {
    const node = document.getElementById(id);
    if (!node) throw new Error(`map scene missing #${id}`);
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

  await preview(() => element('mode-map').click(), 'map mode preview');
  await waitFor(
    () => element('mode-map').getAttribute('aria-selected') === 'true',
    'map mode selected',
  );

  await preview(
    () => setSelect('palette-select', 'gameboy-dmg'),
    'Game Boy palette preview',
  );
  await waitFor(
    () =>
      (element('palette-status')?.textContent ?? '').includes('Game Boy DMG') &&
      document.querySelectorAll('#palette-strip .peiq-swatch').length === 4,
    'Game Boy palette',
  );

  await preview(() => {
    setSelect('dither-method', 'floyd-steinberg');
    const ditherSection = document.querySelectorAll('.peiq-rail-section')[1];
    if (ditherSection instanceof HTMLDetailsElement) ditherSection.open = true;
    const strength = element('dither-strength');
    strength.value = '80';
    strength.dispatchEvent(new Event('input', { bubbles: true }));
    strength.dispatchEvent(new Event('change', { bubbles: true }));
    const serpentine = element('dither-serpentine');
    serpentine.checked = true;
    serpentine.dispatchEvent(new Event('change', { bubbles: true }));
    const edge = element('edge-stop');
    edge.value = '50';
    edge.dispatchEvent(new Event('input', { bubbles: true }));
    setSelect('transparent-index', '-1');
  }, 'dither preview');

  await preview(() => setSelect('palette-sort', 'source'), 'source sort preview');

  const edit = element('palette-edit');
  if (edit.getAttribute('aria-pressed') === 'true') edit.click();
  await waitFor(() => edit.getAttribute('aria-pressed') === 'false', 'edit mode off');

  await waitFor(
    () =>
      element('dither-method').value === 'floyd-steinberg' &&
      element('palette-sort').value === 'source' &&
      (element('palette-status').textContent ?? '').includes('Game Boy DMG') &&
      !element('export-indexed').disabled &&
      frame.getAttribute('aria-busy') !== 'true',
    'map scene state',
  );
  await frames();

  return {
    status: element('statusbar').innerText,
    count: element('palette-status')?.textContent ?? '',
    dither: element('dither-method')?.value,
    theme: document.documentElement.dataset.theme,
    locale: document.documentElement.dataset.locale,
  };
})();
