/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Pairing_Out_Of_StockInputs */



/**
* | output |
* | --- |
* | "No longer in stock" |
*
* @param {Pairing_Out_Of_StockInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const pairing_out_of_stock = /** @type {((inputs?: Pairing_Out_Of_StockInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pairing_Out_Of_StockInputs, { locale?: "fr" | "en" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ ("No longer in stock")
	return /** @type {LocalizedString} */ ("Plus en stock")
});