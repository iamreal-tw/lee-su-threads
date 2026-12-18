export const markerKeys = ['iamrealMarkChanges', 'iamrealMarkAge'];

// Each tab owns its view. Changes received during the initial read take
// precedence over that snapshot, including a key removed in another tab.
export function watchSettings(storage, keys, apply) {
  const values = {};
  let dispose;
  function update() {
    dispose?.();
    dispose = apply(values);
  }
  storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !keys.some(key => changes[key])) return;
    for (const key of keys) {
      if (changes[key]) values[key] = changes[key].newValue;
    }
    if (keys.every(key => key in values)) update();
  });
  storage.local.get(keys).then(saved => {
    if (keys.every(key => key in values)) return;
    for (const key of keys) {
      if (!(key in values)) values[key] = saved[key];
    }
    update();
  });
}

export function watchSetting(storage, apply) {
  watchSettings(storage, ['iamreal'], ({ iamreal }) => apply(iamreal));
}
