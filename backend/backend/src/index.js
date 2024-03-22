/**
 * index.js for Worker 1:
 * - This worker handles the registration and hits for a tracking pixel.
 *
 * Routes:
 * /r - register a new tracking pixel. Primary client is chrome extension.
 * Adds url_id and url to db.
 *
 * /b - serves the tracking pixel and saves the hits details to database
 *
 */
import { Buffer } from 'node:buffer'

// 1x1 transparent pixel encoded as a base64 string
const base64_string = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAAtJREFUGFdjYAACAAAFAAGq1chRAAAAAElFTkSuQmCC"
const buffer = Buffer.from(base64_string, "base64")

async function readRequestBody(request) {
	const contentType = request.headers.get("content-type");
	if (contentType.includes("application/json")) {
		return (await request.json());
	}
}

export default {
	async fetch(request, env, ctx) {

		// add logging later

		let url = new URL(request.url)
		let db = env.DB


		// Register a tracking pixel on /r route. Grab post request body and add to db
		if (url.pathname === "/r" && request.method == "POST") {

			// grab post request body
			let requestBody = await readRequestBody(request)
			let url_id = requestBody['url_id']
			let url = requestBody['url']

			const insert_data_info = await db.prepare('INSERT INTO urls (url_id,url) VALUES (?1,?2)').bind(url_id, url).run()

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
			let user_ip = request.headers['x-real-ip']
			let user_agent = request.headers['user-agent']
			let user_country = request.cf.country
			let user_city = request.cf.city
			let user_tls_client_extensions_sha1 = request.cf.tlsClientExtensionsSha1

			console.log(user_agent, user_ip, user_country, user_city, user_tls_client_extensions_sha1)

			return new Response(buffer, {
				headers: {
					'Content-Type': 'image/png',
					'Cache-Control': 'no-store',
				}
			});
		}

		return new Response(404)
	}
};
