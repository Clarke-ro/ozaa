import i18n from './index';
import enOwner from './locales/en.owner.json';

// The owner app's English, added on top of the shared copy when the owner app loads. It is kept
// out of src/i18n/index.ts so guests at a table don't download it (e2e/js-budget.spec.ts): about
// 27 KB gzipped. `deep` merges blocks that both files share, such as ownerMenu.
i18n.addResourceBundle('en', 'translation', enOwner, true, true);

export default i18n;
