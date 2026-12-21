/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Pairing_Menu_LabelInputs */



/**
* | output |
* | --- |
* | "Dish, menu or occasion" |
*
* @param {Pairing_Menu_LabelInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const pairing_menu_label = /** @type {((inputs?: Pairing_Menu_LabelInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pairing_Menu_LabelInputs, { locale?: "fr" | "en" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ ("Dish, menu or occasion")
	return /** @type {LocalizedString} */ ("Plat, menu ou occasion")
});