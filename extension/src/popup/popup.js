let checkbox = document.getElementById("is-enabled")
chrome.storage.local.get(["state"]).then(result => {
    if (result.state) {
        checkbox.checked = true
    }
})

checkbox.addEventListener("click", (e) => {
    let state = e.currentTarget.checked
    console.log(state)
    chrome.storage.local.set({ "state": state }).then(() => console.log("Added state to db"))
})

let button = document.getElementById("input-submit")
let inputBox = document.getElementById("input-box")
let errorbox = document.getElementById("error")

chrome.storage.local.get(["baseurl"]).then(result => {
    if (result.baseurl) {
        inputBox.value = result.baseurl
    }
})

button.addEventListener("click", () => {

    let url = inputBox.value

    if (isValidURL(inputBox.value)) {
        url = stripTrailingSlash(url)
        let p = document.createElement("p")
        let textNode = document.createTextNode(`Successfully added ${url} as baseURL`)
        p.appendChild(textNode)

        errorbox.appendChild(p)
        errorbox.classList.add("success")

        setTimeout(() => {
            errorbox.removeChild(p)
            errorbox.classList.remove("sucess")
        }, 1000)


        chrome.storage.local.set({ "baseurl": url }).then(() => {
            console.log("sucessfully added baseURL to db")
            console.log(url)
        })
    }
    else {
        let p = document.createElement("p")
        let textNode = document.createTextNode(`Not a valid url`)
        p.appendChild(textNode)

        errorbox.appendChild(p)
        errorbox.classList.add("error")

        setTimeout(() => {
            errorbox.removeChild(p)
            errorbox.classList.remove("error")
        }, 1000)

        console.log("Not valid url")
        console.log(url)
    }

    inputBox.value = ' '
})

// https://stackoverflow.com/questions/5717093/check-if-a-javascript-string-is-a-url
function isValidURL(string) {
    let url;

    try {
        url = new URL(string)
    } catch (err) {
        return false
    }

    return url.protocol === "https:";
}

function stripTrailingSlash(string) {
    if (string.endsWith("/")) {
        string = string.substring(0, string.length - 1)
        return string
    }

    return string
}
