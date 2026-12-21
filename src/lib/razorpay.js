// Load the provider's checkout only after the customer chooses online payment.
let pending
export function loadCheckout() {
    if (window.Razorpay) return Promise.resolve(window.Razorpay)
    if (!pending) {
        pending = new Promise((resolve, reject) => {
            const script = document.createElement('script')
            script.src = 'https://checkout.razorpay.com/v1/checkout.js'
            const failed = () => {
                clearTimeout(timer)
                script.remove()
                pending = null
                reject(new Error('Online checkout could not load. Please retry or choose cash on delivery.'))
            }
            const timer = setTimeout(failed, 15000)
            script.onerror = failed
            script.onload = () => {
                clearTimeout(timer)
                if (window.Razorpay) resolve(window.Razorpay)
                else failed()
            }
            document.head.append(script)
        })
    }
    return pending
}
