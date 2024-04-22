import { createClient } from 'redis';
import child_process from 'node:child_process'

const client = await createClient({
    socket: {
        host: process.env.CONNURL || 'localhost',
        port: 6379
    }
})
    .on('error', err => console.log('Redis Client Error', err))
    .on('connect', () => console.log("connected succesfully to client on worker.js "))
    .connect();

// listener function that runs on every incoming message from publisher
const keywordsListener = (message) => {
    console.log(typeof (message))
    console.log(process.cwd())

    let data = JSON.parse(message)
    let url_id = data['url_id']
    let title = data['title']
    let body = data['body']

    let message_for_child_process = JSON.stringify({
        "title": title,
        "body": body
    })

    let python_process = child_process.exec('../keywords-extractor/bin/python3 ../keywords-extractor/extract.py', (error, stdout, stderr) => {
        if (error) {
            console.error(`exec error: ${error}`);
            return;
        }
        console.log(`stdout: ${stdout}`);
        console.error(`stderr: ${stderr}`);

        let data = stdout.replace(/\[|\]/g, ' ').split(',')
        data = data.map((elem) => elem.replace(/['"]+/g, '').trim())

        let payload = {
            "url_id": url_id,
            "keywords": data
        }

        let json_payload = JSON.stringify(payload)
        console.log(json_payload)

        fetch(`${process.env.BASEURL}/kp`, {
            method: "POST",
            body: json_payload,
            mode: 'cors',
            headers: {
                'Content-Type': 'application/json',
            }
        }).then(response => response.json()).then(response => console.log(response)).catch(err => console.log(err))
    })

    python_process.stdin.setEncoding('utf-8');
    python_process.stdin.write(message_for_child_process)
    python_process.stdin.end()
}

await client.subscribe('keywords_queue', keywordsListener)
