import { API_URL } from '../config/axios';

// Turns a stored image path ("/api/image/<id>") into a full URL on the API server.
// Values that are already complete (data:, blob:, http:, https:) are used as they are.
export const fileUrl = (path) => {
    if (!path) return '';
    return /^(data:|blob:|https?:\/\/)/i.test(path) ? path : `${API_URL}${path}`;
};

export default fileUrl;
