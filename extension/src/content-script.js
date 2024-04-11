// check if page has a textbox for replies and posts
let form = document.querySelectorAll("form[action$='add-reply'], form[action$='post-thread'")


// get random token if extension enabled and send POST_MESSAGE request to background
chrome.runtime.sendMessage({ type: "GENERATE_TOKEN" }, (response) => {
    let trackingToken = response.token
    let state = response.state
    let baseurl = response.baseurl

    console.log(trackingToken)
    console.log(state)
    console.log(baseurl)

    // grab username of current logged in user
    let username = document.querySelector("a[href='/account/']").innerText.trim()
    console.log(username)

    if (form.length !== 0 && state) {
        form = form[0]
        form.addEventListener('formdata', (e) => {
            let formData = e.formData
            console.log(formData)
            console.log(formData.get("message_html"))

            console.log(trackingToken)
            let baseURL = baseurl

            let trackingURLString = constructTrackingURL(baseURL, trackingToken)
            let message_string = formData.get("message_html")
            message_string = message_string.concat(trackingURLString)
            formData.set('message_html', message_string)

            console.log(formData.get("message_html"))

            if (form.getAttribute("action").endsWith("add-reply")) {
                chrome.runtime.sendMessage({
                    type: "POST_MESSAGE",
                    url_id: trackingToken,
                    url: window.location.href,
                    url_author: username
                })
            }
        })

    }

    else {
        if (!state) {
            console.log("Extension Disabled")
        }
        if (form.length == 0) {
            console.log("No forms here")
        }
    }
})

function constructTrackingURL(baseURL, trackingToken) {
    return `<img src="${baseURL}/b?url_id=${trackingToken}" />`
}
