/**
 * Web entry point for translations. The catalogues live in packages/shared/src/i18n.ts so the mobile app
 * uses the same strings. `DictKey` and `translate` keep their previous names for existing components.
 */
export { messages as dict, translate, translateText, LOCALES, type MessageKey as DictKey, type Locale } from "@ysb/shared";
