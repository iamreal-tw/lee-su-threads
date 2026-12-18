// Each tab owns its view. Tear it down before applying a new version, even
// when the previous tab setup is still waiting for its initial storage read.
export function watchSetting(storage, apply) {
  let changed = false;
  let dispose;
  storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.iamreal) return;
    changed = true;
    dispose?.();
    dispose = apply(changes.iamreal.newValue);
  });
  storage.local.get('iamreal').then(({ iamreal }) => {
    if (!changed) dispose = apply(iamreal);
  });
}
