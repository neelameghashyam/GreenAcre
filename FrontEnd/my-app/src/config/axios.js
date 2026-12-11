import axios from "axios"

// REACT_APP_API_URL wins; otherwise production builds use the deployed backend
// and `npm start` uses the local one.
export const API_URL = process.env.REACT_APP_API_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://greenacre-backend.onrender.com' : 'http://localhost:2002')

const instance = axios.create({
    baseURL: API_URL
})

// Attach the login token to every request, so pages don't have to.
instance.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token && !config.headers.Authorization) {
        config.headers.Authorization = token
    }
    return config
})

export default instance
