/**
 * index.js for Worker 1:
 * - This worker handles the registration and hits for a tracking pixel.
 *
 * Routes:
 * /r (POST) - register a new tracking pixel. Primary client is chrome extension.
 * Adds url_id and url to db.
 *
 * /b (GET) - serves the tracking pixel and saves the hits details to database
 *
 * /d (GET) - serve list of urls whose contents have not been scraped yet. primary client:extension
 *
 * /dp (POST) - extension scrapes the post and sends the contents to this route.
 *
 * /k (GET) - get all scraped pages whose keywords have not been generated yet. client:keywords-backend
 *
 * /kp (POST) - keywords-backend generates keywords from the posts and sends them to this route. client:keywords-backend
 *
 * /s (GET) - serve dynamic banners based on user intent
 */
import { Buffer } from 'node:buffer'
import { xxHash32 } from 'js-xxhash'

// 1x1 transparent pixel encoded as a base64 string
const base64_string = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAAtJREFUGFdjYAACAAAFAAGq1chRAAAAAElFTkSuQmCC"
const buffer = Buffer.from(base64_string, "base64")

const XXHASH_SEED = 0

async function readRequestBody(request) {
	const contentType = request.headers.get("content-type");
	if (contentType.includes("application/json")) {
		return (await request.json());
	}
}

async function serveBanner(keyword, env) {
	let requestStartTime = Date.now()
	let relevant_banner = await fetch(`${env.PUBLIC_BUCKET_URL}/${keyword}.jpg`, {
		headers: {
			"Cache-Control": "public",
			"Content-Type": "image/jpeg"
		}
	})

	let executionTime = Date.now() - requestStartTime
	console.log(`Time to fetch image:${executionTime}`)

	return relevant_banner
}


export default {
	async fetch(request, env, ctx) {

		// TODO: add logging persistence

		let url = new URL(request.url)
		let db = env.DB


		// Register a tracking pixel on /r route. Grab post request body and add to db
		if (url.pathname === "/r" && request.method == "POST") {

			// grab post request body
			let requestBody = await readRequestBody(request)
			// console.log(readRequestBody)
			let url_id = requestBody['url_id']
			let url = requestBody['url']
			let url_author = requestBody['url_author']
			console.log(url_id, url, url_author)

			const insert_data_info = await db.prepare('INSERT INTO urls (url_id,url,url_author) VALUES (?1,?2,?3)').bind(url_id, url, url_author).run()

			return new Response(JSON.stringify(insert_data_info), {
				headers: {
					'Content-Type': 'application/json',
					'Cache-Control': 'no-store'
				}
			})
		}

		// send tracking pixel and add hit's details to db
		if (url.pathname === "/b") {

			// get url_id from querystring
			let url_id = url.searchParams.get('url_id')

			// get parameters to form the session identification hash and location metadata
			let user_agent = request.headers.get("user-agent")
			let user_country = request.cf.country
			let user_timezone = request.cf.timezone
			let user_asn = request.cf.asn
			let user_asOrg = request.cf.asOrganization
			let user_latitude = request.cf.latitude
			let user_longitude = request.cf.longitude

			let user_session_string = `${user_agent};${user_country};${user_timezone};${user_asn};${user_asOrg};${user_latitude};${user_longitude}`
			let user_hash_from_session_string = xxHash32(user_session_string, XXHASH_SEED).toString(16)
			let timestamp = Date.parse(new Date().toISOString())

			console.log(user_hash_from_session_string)
			console.log(user_session_string)
			console.log(timestamp)

			const insert_data_info = await db.prepare('INSERT INTO hits (timestamp,url_id,user_hash,user_country,user_session_string) VALUES (?1,?2,?3,?4,?5)').bind(timestamp, url_id, user_hash_from_session_string, user_country, user_session_string).run()

			console.log(insert_data_info)

			return new Response(buffer, {
				headers: {
					'Content-Type': 'image/png',
					'Cache-Control': 'no-store',
				}
			});
		}

		// get all url_ids to scrape
		if (url.pathname === "/d" && request.method === "GET") {
			const stmt = db.prepare("SELECT url_id,url FROM urls where is_scraped=FALSE")
			const results = await stmt.all()

			return new Response(JSON.stringify(results), {
				headers: {
					'Content-Type': 'application/json',
					'Cache-Control': 'no-store'
				}
			})
		}

		// store scraped data sent from extension to KV store
		// /dp -> data-post
		if (url.pathname === "/dp" && request.method === "POST") {
			let requestBody = await readRequestBody(request)
			let url_id = requestBody['url_id']
			let body = requestBody['data']

			console.log(url_id)
			console.log(body)

			// update table
			const insert_data_info = await db.prepare("UPDATE urls SET is_scraped=TRUE WHERE url_id = ?1").bind(url_id).run()
			// console.log(JSON.stringify(keywords_in_body))
			// console.log(keywords_in_title)

			// write to KV store for temporary persistence
			await env.KEYWORDS.put(url_id, JSON.stringify(body))

			return new Response(JSON.stringify(insert_data_info), {
				headers: {
					'Content-Type': 'application/json',
					'Cache-Control': 'no-store'
				}
			})
		}

		// get all url_ids to collect keywords from
		if (url.pathname === "/k" && request.method === "GET") {
			const stmt = db.prepare("SELECT url_id FROM urls where is_keywords_generated=FALSE")
			const results = await stmt.all()
			let data_list = []
			for (let value of results['results']) {
				let key = value['url_id']
				let kv_data = await env.KEYWORDS.get(key)
				kv_data = JSON.parse(kv_data)

				let title = kv_data['title']
				let body = kv_data['body']

				data_list.push({ "url_id": key, "title": title, "body": body })
			}

			let response = {
				"count": data_list.length,
				"data": data_list
			}


			return new Response(JSON.stringify(response), {
				headers: {
					'Content-Type': 'application/json',
					'Cache-Control': 'no-store'
				}
			})
		}

		// store processed keywords from stored kv pairs
		if (url.pathname === "/kp" && request.method === "POST") {
			let requestBody = await readRequestBody(request)
			console.log(requestBody)
			let url_id = requestBody['url_id']
			let keywords = requestBody['keywords']

			console.log(url_id)

			let comma_seperated_keywords_list = keywords.join()
			console.log(comma_seperated_keywords_list)

			// queries to insert url_id,keywords_list to keywords table and update the is_keywords_generated column of urls table
			const insert_stmt = db.prepare("INSERT OR IGNORE INTO keywords(url_id,keywords_list) VALUES(?1,?2)").bind(url_id, comma_seperated_keywords_list)

			const update_stmt = db.prepare("UPDATE urls set is_keywords_generated=TRUE WHERE url_id = ?1").bind(url_id)

			const results = await db.batch([
				insert_stmt,
				update_stmt
			])

			return new Response(JSON.stringify(results), {
				headers: {
					'Content-Type': 'application/json',
					'Cache-Control': 'no-store'
				}
			})
		}

		// route to handle serving signature banners
		if (url.pathname == "/s") {
			let user_agent = request.headers.get("user-agent")
			let user_country = request.cf.country
			let user_timezone = request.cf.timezone
			let user_asn = request.cf.asn
			let user_asOrg = request.cf.asOrganization
			let user_latitude = request.cf.latitude
			let user_longitude = request.cf.longitude

			let user_session_string = `${user_agent};${user_country};${user_timezone};${user_asn};${user_asOrg};${user_latitude};${user_longitude}`
			let user_hash_from_session_string = xxHash32(user_session_string, XXHASH_SEED).toString(16)

			const stmt = db.prepare("SELECT keywords from interests where user_hash = ?1").bind(user_hash_from_session_string)
			const result = await stmt.first()
			console.log(user_hash_from_session_string)
			console.log(result)
			if (result === null || result["keywords"] === null) {
				return await serveBanner("default", env)
			}
			// grab list of all available banners
			let objects = await env.BANNERS.list()
			let object_keys = []
			for (let object of objects['objects']) {
				let key = object.key
				if (key === "default.jpg") { continue }
				key = key.substring(0, key.indexOf('.jpg'))
				object_keys.push(key)
			}

			// find matching keys from keywords_list and banners_list
			let keywords_set = new Set(result['keywords'].split(','))
			let banners_set = new Set(object_keys)

			let matching_keywords = keywords_set.intersection(banners_set)
			let matching_keywords_list = []
			for (let item of matching_keywords) {
				matching_keywords_list.push(item)
			}

			console.log(matching_keywords_list)

			// get last served keyword
			let requestStartTime = Date.now();
			let last_served_keyword = await env.BANNER_COUNTER.get(user_hash_from_session_string)
			let executionTime = Date.now() - requestStartTime
			console.log(`Last served: `, last_served_keyword)
			console.log(`Time to KV store: ${executionTime}`)

			if (matching_keywords_list.length === 0) {
				return await serveBanner("default", env)
			}

			if (last_served_keyword === null) {
				// grab random keyword from list
				console.log(`no last served keyword`)
				let random_keyword = matching_keywords_list[Math.floor(Math.random() * matching_keywords_list.length)]
				console.log(`currently served: `, random_keyword)

				requestStartTime = Date.now()
				await env.BANNER_COUNTER.put(user_hash_from_session_string, random_keyword)
				executionTime = Date.now() - requestStartTime
				console.log(`Time to KV store: ${executionTime}`)

				return await serveBanner(random_keyword, env)
			}

			else {
				let random_keyword;
				random_keyword = matching_keywords_list[Math.floor(Math.random() * matching_keywords_list.length)]
				while (last_served_keyword === random_keyword && matching_keywords_list.length !== 1) {
					random_keyword = matching_keywords_list[Math.floor(Math.random() * matching_keywords_list.length)]
				}

				console.log(`current served: `, random_keyword)

				requestStartTime = Date.now()
				executionTime = Date.now() - requestStartTime
				await env.BANNER_COUNTER.put(user_hash_from_session_string, random_keyword)
				console.log(`Time to KV store: ${executionTime}`)
				return await serveBanner(random_keyword, env)

			}

			// 	})
			// } else {
			// 	let currentCount = metadata.count
			// 	let updatedCount;
			// 	if (currentCount === existing_matching_keywords_list.length - 1) {
			// 		updatedCount = 0
			// 	}
			// 	updatedCount = currentCount + 1
			// 	let rotated_key = matching_keywords_list[updatedCount]

			// 	await env.BANNER_COUNTER.put(user_hash_from_session_string, matching_keywords_list, {
			// 		metadata: { count: updatedCount }
			// 	})

			// 	let relevant_banner = await env.BANNERS.get(`${rotated_key}.jpg`)
			// 	const headers = new Headers();
			// 	headers.set('etag', relevant_banner.httpEtag);
			// 	headers.set('Content-Type', 'image/jpeg')

			// 	return new Response(relevant_banner.body, {
			// 		headers
			// 	})
			// }
		}

		return new Response(404)
	}
};
