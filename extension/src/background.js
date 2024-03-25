import { customAlphabet } from 'nanoid/non-secure'


function generateShortUId() {
    let nanoid = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")
    return nanoid(12)
}

// set declarativeNetRequest to remove X-FRAME-OPTIONS headers so iFrames can be loaded in background script
const iframeHosts = [
    'blackhatworld.com',
];
chrome.runtime.onInstalled.addListener(() => {
    const RULE = {
        id: 1,
        condition: {
            initiatorDomains: [chrome.runtime.id],
            requestDomains: iframeHosts,
            resourceTypes: ['sub_frame'],
        },
        action: {
            type: 'modifyHeaders',
            responseHeaders: [
                { header: 'X-Frame-Options', operation: 'remove' },
                { header: 'Frame-Options', operation: 'remove' },
                // Uncomment the following line to suppress `frame-ancestors` error
                // {header: 'Content-Security-Policy', operation: 'remove'},
            ],
        },
    };
    chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [RULE.id],
        addRules: [RULE],
    });
});

// listen for GENERATE_TOKEN requests
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "GENERATE_TOKEN") {

        chrome.storage.local.get(["state"]).then(result => {
            let state = result.state
            chrome.storage.local.get(["baseurl"]).then(result => {
                let baseurl = result.baseurl

                console.log("Recieved token gen request")
                let value = generateShortUId()

                let obj = {
                    "token": value,
                    "state": state,
                    "baseurl": baseurl
                }

                sendResponse(obj)
                return true

            })
        })
    }

    if (request.type === "testMessage") {
        console.log("Recieved test request")
        sendResponse(42)
        return true
    }

    if (request.type === "POST_MESSAGE") {
        console.log("Recieved post request")
        console.log(request.url_id)
        console.log(request.url)

        chrome.storage.local.get(["baseurl"]).then(result => {
            let baseurl = result.baseurl
            let postRoute = `${baseurl}/r`

            let postBody = {
                "url_id": request.url_id,
                "url": request.url
            }

            fetch(postRoute, {
                method: "POST",
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(postBody)
            }).then(response => {
                console.log(response)
            }).catch(err => {
                console.err(err)
            })

        })

    }

    return true
})