import { customAlphabet } from 'nanoid/non-secure'


function generateShortUId() {
    let nanoid = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")
    return nanoid(12)
}

// set declarativeNetRequest to remove X-FRAME-OPTIONS headers so iFrames can be loaded in background script
// const iframeHosts = [
//     'blackhatworld.com',
// ];
// chrome.runtime.onInstalled.addListener(() => {
//     const RULE = {
//         id: 1,
//         condition: {
//             initiatorDomains: [chrome.runtime.id],
//             requestDomains: iframeHosts,
//             resourceTypes: ['sub_frame'],
//         },
//         action: {
//             type: 'modifyHeaders',
//             responseHeaders: [
//                 { header: 'X-Frame-Options', operation: 'remove' },
//                 { header: 'Frame-Options', operation: 'remove' },
//                 // Uncomment the following line to suppress `frame-ancestors` error
//                 // {header: 'Content-Security-Policy', operation: 'remove'},
//             ],
//         },
//     };
//     chrome.declarativeNetRequest.updateDynamicRules({
//         removeRuleIds: [RULE.id],
//         addRules: [RULE],
//     });
// });

function collectData(url) {
    // remove any url fragments to in page anchors
    let url_without_hash = url.slice(0, url.indexOf("#"))

    // open seperate tab to scrape data
    chrome.tabs.create({
        active: false,
        url: url_without_hash
    },
        (tab) => {
            console.log(`id of tab ${tab.id}`)

            // inject script into tab
            chrome.scripting.executeScript(
                {
                    target: { tabId: tab.id },
                    files: ["injected-script.js"]

                },
                () => console.log(`script injected into ${tab.id}`)
            )

            // event listener to grab data sent from message passing
            chrome.runtime.onMessage.addListener(async (request, sender) => {
                if (sender.tab.id === tab.id) {
                    console.log(request.msg)
                    await chrome.tabs.remove(tab.id)
                    return (request.msg)

                }
            })
        })
}



chrome.alarms.create("fetch-job", {
    periodInMinutes: 1,
    when: Date.now() + 30000
}).then(() => {
    console.log(`alarm will fire every minute`)
})

chrome.alarms.onAlarm.addListener((alarm) => {
    console.log(`Alarm fired: ${alarm.name}`)

    chrome.storage.local.get(["urls_to_scrape"]).then(result => {
        if (result['urls_to_scrape'] && result['urls_to_scrape'].length !== 0) {
            console.log("URLS present")

            let url_to_scrape = result['urls_to_scrape'].pop()
            console.log(url_to_scrape)
            collectData(url_to_scrape)

            chrome.storage.local.set({ "urls_to_scrape": result['urls_to_scrape'] }).then(() => {
                console.log(`Updated urls list. Current length:${result['urls_to_scrape'].length}`)
            })
        }
        else {
            chrome.storage.local.get(["baseurl"]).then(result => {
                let baseurl = result.baseurl
                let dataRoute = `${baseurl}/d`

                console.log(`GET: ${dataRoute}`)

                fetch(dataRoute, {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                }).then(async response => {
                    let data = await response.json()
                    let urls = []
                    if (data.success) {
                        data.results.forEach(item => urls.push(item.url))
                    }

                    console.log(`urls collected with total length ${urls.length}. Pushing to storage`)
                    chrome.storage.local.set({ "urls_to_scrape": urls }).then(() => console.log("Pushed to local store"))
                }).catch(err => {
                    console.err(`error occured ${err}`)
                })

            })
        }
    })
})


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