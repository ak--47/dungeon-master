/**
 * Mixpanel Sender Orchestrator module
 * Handles sending all data types to Mixpanel
 */

/** @typedef {import('../../types').Context} Context */

import dayjs from "dayjs";
import { comma, rm } from "ak-tools";
import * as u from "../utils/utils.js";
import mp from "mixpanel-import";

export { collectWrittenFiles, collectProblems };

/**
 * Count of `sendToMixpanel` calls currently in flight in this process.
 *
 * `mp.destroy()` tears down mixpanel-import's PROCESS-GLOBAL undici pools, so a
 * run that finishes while another is still importing would close the sockets out
 * from under it — surfacing as `UND_ERR_CLOSED`, which mixpanel-import does not
 * retry. Only the last run out turns off the lights.
 */
let _inFlightImports = 0;

/**
 * Release mixpanel-import's shared undici connection pools, if no import is still
 * running. dungeon-master is a library — a host process that runs occasional
 * imports shouldn't hold ingest sockets open in between. Pools are lazily
 * re-created, so a later run is unaffected.
 *
 * Called automatically when the last in-flight import settles; exported so a host
 * that drives `mixpanel-import` directly can force the same cleanup. Note the
 * refcount only sees imports that go through `sendToMixpanel` — a host running its
 * own `mixpanel-import` job concurrently with a dungeon run can still have its
 * pools closed underneath it.
 * @returns {Promise<boolean>} true if pools were torn down.
 */
export async function releaseConnections() {
	// `destroy` only exists on mixpanel-import >= 3.5.1.
	if (_inFlightImports > 0 || typeof mp.destroy !== 'function') return false;
	try {
		await mp.destroy();
		return true;
	} catch (err) {
		// Never fail a completed import over socket cleanup.
		log(`  !! connection pool cleanup failed: ${err.message}\n`);
		return false;
	}
}

/**
 * Sends the data to Mixpanel
 * @param {Context} context - Context object containing config, storage, etc.
 * @returns {Promise<Object>} Import results for all data types
 */
export async function sendToMixpanel(context) {
	_inFlightImports++;
	try {
		return await _sendToMixpanel(context);
	} finally {
		_inFlightImports--;
		await releaseConnections();
	}
}

/**
 * @param {Context} context
 * @returns {Promise<Object>}
 */
async function _sendToMixpanel(context) {
	const { config, storage } = context;
	const {
		adSpendData,
		standaloneEventData,
		eventData,
		groupProfilesData,
		scdTableData,
		userProfilesData,
		groupEventData
	} = storage;

	const {
		token,
		region,
		writeToDisk = true,
		format,
		serviceAccount,
		projectId,
		serviceSecret
	} = config;

	const importResults = { events: {}, users: {}, groups: [] };
	const isBATCH_MODE = context.isBatchMode();
	_verbose = config.verbose !== false;

	/** @type {import('mixpanel-import').Creds} */
	const creds = { token };
	const mpImportFormat = format === "json" ? "jsonl" : "csv";

	/** @type {import('mixpanel-import').Options} */
	const commonOpts = {
		region,
		fixData: true,
		matchMixpanelDefaults: true,
		v2_compat: true,
		verbose: false,
		forceStream: true,
		strict: false,
		epochEnd: dayjs().unix(),
		dryRun: false,
		abridged: false,
		fixJson: false,
		showProgress: !!config.verbose,
		streamFormat: mpImportFormat,
		workers: 35,
		// mixpanel-import >= 3.7 defaults this to true for event jobs. It strips
		// Mixpanel-export noise and prescans file/array input for `$delete`, which
		// reads the input twice. dungeon-master data is synthetic, so turn it off.
		// `false` is accepted for every record type.
		filterMixpanelNoise: false
	};

	const hasProgressCb = typeof config.onProgress === 'function';
	function makeProgressCallback(total) {
		if (!hasProgressCb) return undefined;
		return (recordType, processed, requests, eps, bytesProcessed) => {
			context.reportProgress({
				phase: "import",
				recordType,
				processed,
				total,
				eps,
				bytesProcessed
			});
		};
	}

	log(`\n${'─'.repeat(50)}`);
	log(`  Importing data to Mixpanel (${region})`);
	log(`${'─'.repeat(50)}\n`);

	// Import events
	if (eventData?.length > 0 || isBATCH_MODE) {
		log(`  Events`);
		let eventDataToImport = u.deepClone(eventData);
		const shouldReadFromFiles = isBATCH_MODE || (writeToDisk && eventData && eventData.length === 0);
		if (shouldReadFromFiles && eventData?.getWrittenFiles) {
			const files = eventData.getWrittenFiles();
			if (files.length > 0) eventDataToImport = files;
		}
		const eventTotal = Array.isArray(eventDataToImport) ? eventDataToImport.length : 0;
		const imported = await mp(creds, eventDataToImport, {
			recordType: "event",
			...commonOpts,
			progressCallback: makeProgressCallback(eventTotal),
		});
		log(`  -> ${comma(imported.success)} events sent\n`);
		importResults.events = imported;
		// mixpanel-import >= 3.7.4 counts a batch that /import rejects whole as
		// `failed`, so a wrong token or region surfaces here. Do not reconcile
		// against `empty` + drop counters: a deduped or listed-out record counts
		// in its own counter AND in `empty`.
		if (imported.failed > 0) {
			const top = topError(imported.errors);
			log(`  !! ${comma(imported.failed)} events failed${top ? ` — ${top.message} (x${comma(top.count)})` : ''}\n`);
		}
	}

	// Import user profiles
	if (userProfilesData?.length > 0 || isBATCH_MODE) {
		log(`  User Profiles`);
		let userProfilesToImport = u.deepClone(userProfilesData);
		const shouldReadFromFiles = isBATCH_MODE || (writeToDisk && userProfilesData && userProfilesData.length === 0);
		if (shouldReadFromFiles && userProfilesData?.getWrittenFiles) {
			const files = userProfilesData.getWrittenFiles();
			if (files.length > 0) userProfilesToImport = files;
		}
		// v1.5.1: skip `_drop` profiles (anonymous non-converters — see user-loop.js).
		// In-memory path: filter the array. Disk path: `transformFunc` filters
		// per-record as mixpanel-import streams the files.
		if (Array.isArray(userProfilesToImport)) {
			userProfilesToImport = userProfilesToImport.filter(p => !p || !p._drop);
		}
		const userTotal = Array.isArray(userProfilesToImport) ? userProfilesToImport.length : 0;
		const imported = await mp(creds, userProfilesToImport, {
			recordType: "user",
			...commonOpts,
			transformFunc: (record) => (record && record._drop) ? {} : record,
			progressCallback: makeProgressCallback(userTotal),
		});
		log(`  -> ${comma(imported.success)} user profiles sent\n`);
		// v1.7.0 (R2-5): make the receipt self-explanatory. `generated` counts every
		// profile the engine pushed to storage (bots included); `dropped_anonymous`
		// counts the `_drop`-flagged anonymous non-converters that never reach
		// /engage. `generated - dropped_anonymous - failed === success` is checkable.
		// Counters live on the context and tick at push time, so they hold in
		// batch mode where the in-memory array has been flushed.
		const generated = context.runtime.profilesGenerated;
		const dropped_anonymous = context.runtime.profilesDropped;
		importResults.users = { ...imported, generated, dropped_anonymous };
		if (imported.success + (imported.failed || 0) + dropped_anonymous !== generated) {
			log(`  !! profile receipt does not reconcile: ${comma(generated)} generated - ${comma(dropped_anonymous)} dropped anonymous - ${comma(imported.failed || 0)} failed != ${comma(imported.success)} success\n`);
		}
	}

	// Import ad spend data
	if (adSpendData?.length > 0 || isBATCH_MODE) {
		log(`  Ad Spend`);
		let adSpendDataToImport = u.deepClone(adSpendData);
		const shouldReadFromFiles = isBATCH_MODE || (writeToDisk && adSpendData && adSpendData.length === 0);
		if (shouldReadFromFiles && adSpendData?.getWrittenFiles) {
			const files = adSpendData.getWrittenFiles();
			if (files.length > 0) adSpendDataToImport = files;
		}
		const adTotal = Array.isArray(adSpendDataToImport) ? adSpendDataToImport.length : 0;
		const imported = await mp(creds, adSpendDataToImport, {
			recordType: "event",
			...commonOpts,
			progressCallback: makeProgressCallback(adTotal),
		});
		log(`  -> ${comma(imported.success)} ad spend events sent\n`);
		importResults.adSpend = imported;
	}

	// Import standalone (identity-less) metric snapshots — v1.8.0.
	// Same shape as the ad-spend path: its own stream, imported as events.
	// Gated on the config so a batch-mode run without `standaloneEvents` does
	// not attempt an empty file read.
	const hasStandaloneConfig = Array.isArray(config.standaloneEvents) && config.standaloneEvents.length > 0;
	if (hasStandaloneConfig && (standaloneEventData?.length > 0 || isBATCH_MODE)) {
		log(`  Standalone Events`);
		let standaloneToImport = u.deepClone(standaloneEventData);
		const shouldReadFromFiles = isBATCH_MODE || (writeToDisk && standaloneEventData && standaloneEventData.length === 0);
		if (shouldReadFromFiles && standaloneEventData?.getWrittenFiles) {
			const files = standaloneEventData.getWrittenFiles();
			if (files.length > 0) standaloneToImport = files;
		}
		const standaloneTotal = Array.isArray(standaloneToImport) ? standaloneToImport.length : 0;
		const imported = await mp(creds, standaloneToImport, {
			recordType: "event",
			...commonOpts,
			progressCallback: makeProgressCallback(standaloneTotal),
		});
		log(`  -> ${comma(imported.success)} standalone events sent\n`);
		importResults.standalone = imported;
	}

	// Import group profiles
	if (groupProfilesData && Array.isArray(groupProfilesData) && groupProfilesData.length > 0) {
		for (const groupEntity of groupProfilesData) {
			if (!groupEntity) continue;
		if (groupEntity.length === 0 && !isBATCH_MODE) continue;
			const groupKey = groupEntity?.groupKey;
			log(`  Group Profiles (${groupKey})`);
			let groupProfilesToImport = u.deepClone(groupEntity);
			const shouldReadFromFiles = isBATCH_MODE || (writeToDisk && groupEntity.length === 0);
			if (shouldReadFromFiles && groupEntity?.getWrittenFiles) {
				const files = groupEntity.getWrittenFiles();
				if (files.length > 0) groupProfilesToImport = files;
			}
			const groupTotal = Array.isArray(groupProfilesToImport) ? groupProfilesToImport.length : 0;
			const imported = await mp({ token, groupKey }, groupProfilesToImport, {
				recordType: "group",
				...commonOpts,
				groupKey,
				progressCallback: makeProgressCallback(groupTotal),
			});
			log(`  -> ${comma(imported.success)} ${groupKey} profiles sent\n`);
			importResults.groups.push(imported);
		}
	}

	// Import group events
	if (groupEventData?.length > 0 || (isBATCH_MODE && groupEventData)) {
		log(`  Group Events`);
		let groupEventDataToImport = u.deepClone(groupEventData);
		const shouldReadFromFiles = isBATCH_MODE || (writeToDisk && groupEventData.length === 0);
		if (shouldReadFromFiles && groupEventData?.getWrittenFiles) {
			const files = groupEventData.getWrittenFiles();
			if (files.length > 0) groupEventDataToImport = files;
		}
		const groupEvTotal = Array.isArray(groupEventDataToImport) ? groupEventDataToImport.length : 0;
		const imported = await mp(creds, groupEventDataToImport, {
			recordType: "event",
			...commonOpts,
			progressCallback: makeProgressCallback(groupEvTotal),
		});
		log(`  -> ${comma(imported.success)} group events sent\n`);
		importResults.groupEvents = imported;
	}

	// Import SCD data (requires service account)
	if (serviceAccount && projectId && serviceSecret) {
		if (scdTableData && Array.isArray(scdTableData) && scdTableData.length > 0) {
			for (const scdEntity of scdTableData) {
				const scdKey = scdEntity?.scdKey;
				const entityType = scdEntity?.entityType || 'user';
				log(`  SCD: ${scdKey}`);
				let scdDataToImport = u.deepClone(scdEntity);
				const shouldReadFromFiles = isBATCH_MODE || (writeToDisk && scdEntity && scdEntity.length === 0);
				if (shouldReadFromFiles && scdEntity?.getWrittenFiles) {
					const files = scdEntity.getWrittenFiles();
					if (files.length > 0) scdDataToImport = files;
				}

				/** @type {"string" | "number" | "boolean"} */
				let scdType = 'string';
				const scdExamplesValues = context.config.scdProps[Object.keys(context.config.scdProps).find(k => k === scdKey)].values;
				if (scdExamplesValues) {
					if (typeof scdExamplesValues[0] === 'number') {
						scdType = 'number';
					} else if (typeof scdExamplesValues[0] === 'boolean') {
						scdType = 'boolean';
					}
				}

				/** @type {import('mixpanel-import').Options} */
				const options = {
					recordType: "scd",
					scdKey,
					scdType,
					scdLabel: `${scdKey}`,
					...commonOpts,
				};

				if (entityType !== "user") {
					options.groupKey = entityType;
				}

				try {
					const scdTotal = Array.isArray(scdDataToImport) ? scdDataToImport.length : 0;
					const imported = await mp(
						{
							token,
							acct: serviceAccount,
							pass: serviceSecret,
							project: projectId
						},
						scdDataToImport,
						{ ...options, progressCallback: makeProgressCallback(scdTotal) }
					);
					log(`  -> ${comma(imported.success)} ${scdKey} SCD entries sent\n`);
					importResults[`${scdKey}_scd`] = imported;
				} catch (err) {
					log(`  !! failed: ${scdKey} SCD — ${err.message}\n`);
					importResults[`${scdKey}_scd`] = { success: 0, failed: 0, error: err.message };
				}
			}
		}
	}

	importResults.problems = collectProblems(importResults);
	logProblems(importResults.problems);

	log(`${'─'.repeat(50)}\n`);

	// Clean up batch files if needed (writeToDisk=false but batch mode wrote temp files)
	if (!writeToDisk && isBATCH_MODE) {
		const allFiles = collectWrittenFiles(storage);
		for (const file of allFiles) {
			await rm(file);
		}
	}

	return importResults;
}

/**
 * Logging function that respects verbose config
 * @param {string} message - Message to log
 */
let _verbose = true;
function log(message) {
	if (_verbose) console.log(message);
}

/**
 * Walk importResults and collect any failure/error indicators per import.
 * Returns an array of problem objects (empty when all imports succeeded).
 * @param {Object} importResults
 * @returns {Array<{label: string, failed: number, unparsable: number, serverErrors: number, clientErrors: number, errorCount: number, error?: string, errors?: Record<string, number>}>}
 */
function collectProblems(importResults) {
	const entries = [];
	for (const [key, value] of Object.entries(importResults)) {
		if (!value || key === 'problems') continue;
		if (Array.isArray(value)) {
			value.forEach((v, i) => entries.push([`${key}[${i}]`, v]));
		} else {
			entries.push([key, value]);
		}
	}

	const problems = [];
	for (const [label, result] of entries) {
		if (!result || typeof result !== 'object') continue;
		const failed = result.failed || 0;
		const unparsable = result.unparsable || 0;
		const serverErrors = result.serverErrors || 0;
		const clientErrors = result.clientErrors || 0;
		const errorCount = sumErrors(result.errors);
		const error = result.error;
		if (failed || unparsable || serverErrors || clientErrors || errorCount || error) {
			problems.push({ label, failed, unparsable, serverErrors, clientErrors, errorCount, error, errors: result.errors });
		}
	}
	return problems;
}

/**
 * mixpanel-import reports `errors` as an object: message -> count.
 * @param {Record<string, number> | undefined} errors
 * @returns {number} total error occurrences
 */
function sumErrors(errors) {
	if (!errors || typeof errors !== 'object') return 0;
	return Object.values(errors).reduce((a, b) => a + (Number(b) || 0), 0);
}

/**
 * @param {Record<string, number> | undefined} errors
 * @returns {{message: string, count: number} | null} the most frequent error message
 */
function topError(errors) {
	if (!errors || typeof errors !== 'object') return null;
	let best = null;
	for (const [message, count] of Object.entries(errors)) {
		if (!best || count > best.count) best = { message, count };
	}
	return best;
}

/**
 * Print the compact problem report. Silent when there are no problems.
 * @param {ReturnType<typeof collectProblems>} problems
 */
function logProblems(problems) {
	if (!problems || problems.length === 0) return;

	log(`  Problems`);
	for (const p of problems) {
		const parts = [];
		if (p.failed) parts.push(`${comma(p.failed)} failed`);
		if (p.unparsable) parts.push(`${comma(p.unparsable)} unparsable`);
		if (p.serverErrors) parts.push(`${comma(p.serverErrors)} 5xx (retried)`);
		if (p.clientErrors) parts.push(`${comma(p.clientErrors)} client errors (retried)`);
		if (p.errorCount) parts.push(`${comma(p.errorCount)} error responses`);
		if (p.error) parts.push(`error: ${p.error}`);
		log(`  -> ${p.label}: ${parts.join(', ')}`);
		const top = topError(p.errors);
		if (top) log(`     top error: ${top.message.slice(0, 200)} (x${comma(top.count)})`);
	}
	log('');
}

/**
 * Collect all written file paths from every storage container.
 * @param {import('../../types').Storage} storage
 * @returns {string[]}
 */
function collectWrittenFiles(storage) {
	const files = [];
	if (storage.warehouseManifestFile) files.push(storage.warehouseManifestFile);
	for (const container of [storage.eventData, storage.userProfilesData, storage.adSpendData,
		storage.standaloneEventData, storage.mirrorEventData, storage.groupEventData]) {
		if (container?.getWrittenFiles) files.push(...container.getWrittenFiles());
	}
	for (const arr of [storage.groupProfilesData, storage.scdTableData, storage.lookupTableData, storage.warehouseMetricData]) {
		if (Array.isArray(arr)) {
			for (const c of arr) {
				if (c?.getWrittenFiles) files.push(...c.getWrittenFiles());
			}
		}
	}
	return files;
}