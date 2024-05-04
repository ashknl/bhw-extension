# BHW-Extension
Monorepo for the bhw-extension project.

## The What
This project aims to create a chrome extension and its associated backend to automatically insert tracking pixels on posts (thread replies and new threads) created by a bhw user.

These tracking pixels are used to collect activity analytics and more importantly, serve dynamic banners for signature spaces.

## The How
- When enabled, the chrome extension overrides BHW's submit event listeners and inserts an `[IMG]` object dynamically in an appropriate form with its `src` set to `https://<worker_url>/b?url_id=<url-id>` where `url-id` is a randomly generated string. This is our tracking pixel.

- Chrome extension then sends a `POST` request containing the `url_id` of the tracking pixel and the `url` in which it was inserted into to `https://<worker_url>/r`.
This route is used to save these details to the `urls` table of the db.

- Extension scrapes the content of the `url` and sends it to a seperate API server.

- API server generates keywords from the scraped content and adds them to the `keywords` table of db.

- when a user visits a thread with a tracking pixel, it gets fired and the keywords associated with that thread are added to `interests` table of the db.

- Dynamic banners are served based on these interests. 

## Project structure
`backend/backend` - contains the code for the cloudflare worker.
`extension` - contains code for the chrome extension.
`backend/keywords-backend` - contains code for the api server that generates keywords from the content scraped by the extension.

## Setup and Installation
1. ### Setup Cloudflare
    1. Create a cloudflare account if not created already.
    2. Create a new D1 named `bhw`.
    3. Create 2 KV stores. One named `KEYWORDS` and other named `BANNER_COUNTER`
    4. Create a R2 bucket named `signature-banner-images`.

2. ### Setup Public Bucket
    1. To your cloudflare bucket, upload the banner images.
    2. image files should be in jpg format and named `<keyword>.jpg`. **Each banner should only target a single keyword**.
    Eg. if you have a banner image for tiktok, name it `tiktok.jpg`.
    3. Go to settings and add a custom domain for the bucket.
    4. Update CORS policy. To the `AllowedOrigins` field add your domain.

3. ### Deploy worker
    1. clone the repo.
    2. Make sure nodejs and npm are installed. cd into `backend/backend` and run `npm install`
    3. copy `workers.example.toml` to a new file and rename it to `workers.toml`.
    4. change the db id, kv namespace ids and PUBLIC_BANNER_URL values to those from your cloudflare setup and domain name.
    5. Make a cloudflare api token with respective permissions for managing r2 and workers.
    6. In a bash shell do:
    ```bash
    export CLOUDFLARE_API_TOKEN=<your_token>
    export CLOUDFLARE_ACCOUNT_ID=<your_account_id>
    npx wrangler deploy
    ```

4. ### Deploy API server
    1. clone the repo and cd into `backend/keywords-backend`.
    2. Run to build the image:
    ```
    docker build -t <your-image-name> .
    ```
    3. start a docker container from the image in a vps.

    Note: The docker image is huge. About 7 gb or so. This is primarily because of the pytorch dependencies that are installed to run KeyBert for the keywords extraction process.
