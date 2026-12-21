/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Pairing_Error_DefaultInputs */



/**
* | output |
* | --- |
* | "No suggestion possible right now, try again later." |
*
* @param {Pairing_Error_DefaultInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const pairing_error_default = /** @type {((inputs?: Pairing_Error_DefaultInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pairing_Error_DefaultInputs, { locale?: "fr" | "en" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ ("No suggestion possible right now, try again later.")
	return /** @type {LocalizedString} */ ("Proposition impossible pour l'instant, réessayez plus tard.")
});