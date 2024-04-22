// ESM
import Fastify from 'fastify'
import { createClient } from 'redis';

const fastify = Fastify({
    logger: true
})

const publisher = await createClient({
    socket: {
        host: process.env.CONNURL || 'localhost',
        port: 6379
    }
})
    .on('error', err => console.log('Redis Client Error', err))
    .on('connect', () => console.log("connected succesfully to client on server.js"))
    .connect();

fastify.get('/', async (request, reply) => {
    reply.status(404)
})

fastify.post('/webhook', async (request, reply) => {
    let data = request.body
    let message = JSON.stringify(data)

    /* message payload should be of format
    {
        url_id: <url_id>,
        title: string
        body: string
    }
    */

    await publisher.publish('keywords_queue', message)

    reply.status(200).send({ "success": true })
})

/**
 * Run the server!
 */
const start = async () => {
    try {
        await fastify.listen({ port: 3000 })
    } catch (err) {
        fastify.log.error(err)
        process.exit(1)
    }
}
start()