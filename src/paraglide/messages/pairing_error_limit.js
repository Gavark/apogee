/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Pairing_Error_LimitInputs */



/**
* | output |
* | --- |
* | "Today's AI limit has been reached." |
*
* @param {Pairing_Error_LimitInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const pairing_error_limit = /** @type {((inputs?: Pairing_Error_LimitInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pairing_Error_LimitInputs, { locale?: "fr" | "en" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ ("Today's AI limit has been reached.")
	return /** @type {LocalizedString} */ ("Limite IA du jour atteinte.")
});