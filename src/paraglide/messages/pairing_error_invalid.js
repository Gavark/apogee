/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Pairing_Error_InvalidInputs */



/**
* | output |
* | --- |
* | "Unusable answer: try again or rephrase." |
*
* @param {Pairing_Error_InvalidInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const pairing_error_invalid = /** @type {((inputs?: Pairing_Error_InvalidInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pairing_Error_InvalidInputs, { locale?: "fr" | "en" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ ("Unusable answer: try again or rephrase.")
	return /** @type {LocalizedString} */ ("Réponse inexploitable : réessayez ou reformulez.")
});