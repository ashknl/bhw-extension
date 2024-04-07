import { createClient } from 'redis';
import child_process from 'node:child_process'

const client = await createClient()
    .on('error', err => console.log('Redis Client Error', err))
    .on('connect', () => console.log("connected succesfully to client"))
    .connect();

// listener function that runs on every incoming message from publisher
const keywordsListener = (message) => {
    console.log(typeof (message))

    let data = JSON.parse(message)
    let url_id = data['url_id']
    let title = data['title']
    let body = data['body']

    let message_for_child_process = JSON.stringify({
        "title": title,
        "body": body
    })

    let python_process = child_process.spawn('../keywords-extractor/bin/python3', ['../keywords-extractor/extract.py'])

    python_process.stdin.setEncoding('utf-8');
    python_process.stdout.pipe(process.stdout);

    python_process.stdin.write(message_for_child_process)
    python_process.stdin.end()

    process.stdout.on('data', (chunk) => console.log(chunk.toString('utf-8')))

    python_process.stderr.on('data', (data) => {
        console.error(`stderr: ${data}`);
    });

    python_process.on('close', (code) => {
        console.log(`child process exited with code ${code}`);
    });


}

await client.subscribe('keywords_queue', keywordsListener)
