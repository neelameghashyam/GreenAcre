import { API_URL } from '../config/axios';

// Turns a stored upload path ("/uploads/abc.jpg") into a full URL on the API server.
export const fileUrl = (path) => (path ? `${API_URL}${path}` : '');

export default fileUrl;
