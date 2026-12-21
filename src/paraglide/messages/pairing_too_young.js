/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ year: NonNullable<unknown> }} Pairing_Too_YoungInputs */



/**
* | output |
* | --- |
* | "Still young: it opens from {year}." |
*
* @param {Pairing_Too_YoungInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const pairing_too_young = /** @type {((inputs: Pairing_Too_YoungInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pairing_Too_YoungInputs, { locale?: "fr" | "en" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ (`Still young: it opens from ${i?.year}.`)
	return /** @type {LocalizedString} */ (`Encore jeune : il s'ouvre à partir de ${i?.year}.`)
});