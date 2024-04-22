import cron from 'node-cron'
import { createClient } from 'redis';

const publisher = await createClient({
    socket: {
        host: process.env.CONNURL || 'localhost',
        port: 6379
    }
})
    .on('error', err => console.log('Redis Client Error', err))
    .on('connect', () => console.log("connected succesfully to client in cronjob.js"))
    .connect();

let url = `${process.env.BASEURL}/k`

cron.schedule('*/1 * * * *', async () => {
    console.log(`Fetching ${url} every two minutes`);
    try {
        let response = await fetch(url)
        let response_data = await response.json()

        let count = response_data['count']
        let data = response_data['data']
        console.log(`Fetched ${count} object(s)`)

        for (let item of data) {
            let url_id = item['url_id']
            let title = item['title']
            let body = item['body']

            let message = JSON.stringify({ "url_id": url_id, "title": title, "body": body })

            console.log(`Sent ${message} to keywords_queue for processing`)

            await publisher.publish('keywords_queue', message)
        }

    } catch (err) {
        console.log("Some error occured", err)
    }

})