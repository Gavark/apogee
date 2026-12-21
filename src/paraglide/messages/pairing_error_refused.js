/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Pairing_Error_RefusedInputs */



/**
* | output |
* | --- |
* | "The AI declined to answer: try rephrasing." |
*
* @param {Pairing_Error_RefusedInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const pairing_error_refused = /** @type {((inputs?: Pairing_Error_RefusedInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pairing_Error_RefusedInputs, { locale?: "fr" | "en" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ ("The AI declined to answer: try rephrasing.")
	return /** @type {LocalizedString} */ ("L'IA n'a pas voulu répondre : reformulez votre demande.")
});