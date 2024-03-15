// check if page has a textbox for replies and posts
let form = document.querySelectorAll("form[action$='add-reply'], form[action$='post-thread'")
if (form.length !== 0) {
    console.log('From Extension: textbox present')
    console.log(form)
    form = form[0]
    form.addEventListener('formdata', (e) => {
        let formData = e.formData
        console.log(formData)
        console.log(formData.get("message_html"))

        let trackingURLString = `<img src="https://backend.ashk.workers.dev/b?url_id=3546"/>`
        let message_string = formData.get("message_html")
        message_string = message_string.concat(trackingURLString)
        formData.set('message_html', message_string)

        console.log(formData.get("message_html"))

    })

} else {
    console.log("From Extension: No textbox here")
}