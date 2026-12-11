import axios from "axios"

// REACT_APP_API_URL wins; otherwise production builds use the deployed backend
// and `npm start` uses the local one.
export const API_URL = process.env.REACT_APP_API_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://greenacre-backend.onrender.com' : 'http://localhost:2002')

const instance = axios.create({
    baseURL: API_URL
})

// Attach the login token to every request, so pages don't have to.
// Only for our own API: relative URLs or ones on API_URL. Third-party
// services (e.g. LocationIQ) must never receive the user's token.
const isApiRequest = (url = '') => !/^https?:\/\//i.test(url) || url.startsWith(API_URL)

instance.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token && isApiRequest(config.url) && !config.headers.Authorization) {
        config.headers.Authorization = token
    }
    return config
})

export default instance
