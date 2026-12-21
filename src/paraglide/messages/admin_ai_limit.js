/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ count: NonNullable<unknown> }} Admin_Ai_LimitInputs */



/**
* | output |
* | --- |
* | "Limit: {count} requests per day and per household (labels and pairings)" |
*
* @param {Admin_Ai_LimitInputs} inputs
* @param {{ locale?: "fr" | "en" }} options
* @returns {LocalizedString}
*/
export const admin_ai_limit = /** @type {((inputs: Admin_Ai_LimitInputs, options?: { locale?: "fr" | "en" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Ai_LimitInputs, { locale?: "fr" | "en" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "en") return /** @type {LocalizedString} */ (`Limit: ${i?.count} requests per day and per household (labels and pairings)`)
	return /** @type {LocalizedString} */ (`Limite : ${i?.count} demandes par jour et par foyer (étiquettes et accords)`)
});