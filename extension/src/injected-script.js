let post_title = document.querySelector("h1.p-title-value").innerText
let first_post_body = document.querySelector(".message").querySelector(".bbWrapper").innerText

chrome.runtime.sendMessage({
    "msg": {
        "title": post_title,
        "body": first_post_body
    }
})

