import { customAlphabet } from 'nanoid/non-secure'


function generateShortUId() {
    let nanoid = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")
    return nanoid(12)
}

function collectDataAndPOST(url_obj) {
    // remove any url fragments to in page anchors
    let url_without_hash = url_obj.url.slice(0, url_obj.url.indexOf("#"))
    let url_id = url_obj.url_id
    console.log(`Collecting data from tab. URL:${url_without_hash}`)
    console.log(`Collecting data from tab. URL id:${url_id}`)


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
                if (sender.tab.id === tab.id && request.msg) {
                    await chrome.tabs.remove(tab.id).catch(err => console.log(`some err occured in removing tab: ${err}`))
                    // await chrome.storage.local.remove(["scraped_data", "scraped_url_id"])
                    // chrome.storage.local.set({ "scraped_data": request.msg, "scraped_url_id": url_id }).then(() => console.log("data sent to chrome.storage.local"))

                    // post data to route
                    chrome.storage.local.get(["baseurl"]).then(result => {
                        let baseurl = result.baseurl
                        let scraped_data = request.msg
                        let scraped_url_id = url_id

                        console.log(`POSTing data. Payload:`)
                        console.log(scraped_data)
                        console.log(`POSTing data. url_id: ${scraped_url_id}`)
                        let postRoute = `${baseurl}/dp`

                        if (scraped_data['title'] !== 'none' && scraped_data['body'] !== 'none') {
                            let postBody = {
                                "url_id": scraped_url_id,
                                "data": scraped_data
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
                        }

                    })


                } else {
                    console.log('no tab')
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

    // get list of { url_id , url } objects
    chrome.storage.local.get(["urls_to_scrape"]).then(result => {
        if (result['urls_to_scrape'] && result['urls_to_scrape'].length !== 0) {
            console.log("URLS present")

            // pop an item from the list to collect data about it
            let url_to_scrape = result['urls_to_scrape'].pop()
            collectDataAndPOST(url_to_scrape)

            // set the new array
            chrome.storage.local.set({ "urls_to_scrape": result['urls_to_scrape'] }).then(() => {
                console.log(`Updated urls list. Current length:${result['urls_to_scrape'].length}`)
            })

            // // post data to route
            // chrome.storage.local.get(["baseurl", "scraped_data", "scraped_url_id"]).then(result => {
            //     let baseurl = result.baseurl
            //     let scraped_data = result.scraped_data
            //     let scraped_url_id = result.scraped_url_id

            //     console.log(`POSTing data. Payload:`)
            //     console.log(scraped_data)
            //     console.log(`POSTing data. url_id: ${scraped_url_id}`)
            //     let postRoute = `${baseurl}/dp`

            //     let postBody = {
            //         "url_id": scraped_url_id,
            //         "data": scraped_data
            //     }

            //     fetch(postRoute, {
            //         method: "POST",
            //         headers: {
            //             'Accept': 'application/json',
            //             'Content-Type': 'application/json'
            //         },
            //         body: JSON.stringify(postBody)
            //     }).then(response => {
            //         console.log(response)
            //     }).catch(err => {
            //         console.err(err)
            //     })

            // })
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
                        urls = data.results
                    }

                    console.log(`urls collected with total length ${urls.length}. Pushing to storage`)
                    chrome.storage.local.set({ "urls_to_scrape": urls }).then(() => console.log("Pushed to local store"))
                }).catch(err => {
                    console.log(`error occured ${err}`)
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
        console.log(request.url_author)

        chrome.storage.local.get(["baseurl"]).then(result => {
            let baseurl = result.baseurl
            let postRoute = `${baseurl}/r`
            let postBody = {
                "url_id": request.url_id,
                "url": request.url,
                "url_author": request.url_author
            }

            console.log(postBody)

            fetch(postRoute, {
                method: "POST",
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(postBody)
            })
                .then(async response => {
                    let data = await response.json()
                    console.log(data)
                })
                .catch(err => {
                    console.log(err)
                })

        })

    }

    return true
})