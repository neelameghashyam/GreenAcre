import { useReducer, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import AuthContext from '../context/AuthContext';
import axios from '../config/axios';

// The server's own message when it sent one (validation or upload errors).
const apiMessage = (err, fallback) => err.response?.data?.errors?.[0]?.msg || err.response?.data?.error || fallback;

const initialState = {
    user: null, 
    isLoggedIn: false 
};

const reducer = (state, action) => {
    switch(action.type) {
        case 'LOGIN_USER' : {
            return { ...state, isLoggedIn: true, user: action.payload };
        } 
        case 'LOGOUT_USER' : {
            return { ...state, isLoggedIn: false, user: null };
        }
        default:
            return state;
    }
};

function AuthProvider(props) {
    const navigate = useNavigate();
    const [state, dispatch] = useReducer(reducer, initialState);

    useEffect(() => {
        (async () => {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const userResponse = await axios.get('/api/user/account', {
                        headers: { 'Authorization': token },
                    });
                    dispatch({ type: 'LOGIN_USER', payload: userResponse.data });
                } catch (err) {
                    console.error('Error fetching user data:', err);
                    // Expired or invalid token: drop it so protected pages send the user to login.
                    if (err.response?.status === 401) {
                        localStorage.removeItem('token');
                    }
                }
            }
        })();
    }, []);
    const handleRegister = async (formData) => {
        try {
            await axios.post('/api/user/register', formData);
            toast('Successfully Registered', { autoClose: 1000 });
            navigate('/login');
        } catch ({ response }) {
            const errorMessage = response?.data?.message || 'error occoured while registering';
            toast.error(errorMessage, { autoClose: 1000 });
          }
    };
    

    const handleLogin = async (formData) => {
        try {
            const response = await axios.post('/api/user/login', formData);
            localStorage.setItem('token', response.data.token);
            toast('Successfully logged in', { autoClose: 500 });

            const userResponse = await axios.get('/api/user/account', {
                headers: { 'Authorization': localStorage.getItem('token') },
            });
            dispatch({ type: 'LOGIN_USER', payload: userResponse.data });
            navigate('/');
        } catch ({ response }) {
            const errorMessage = response?.data?.message || 'invalid email or password';
            toast.error(errorMessage, { autoClose: 1000 });
          }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        dispatch({ type: 'LOGOUT_USER' });
        toast('Successfully logged out');
        navigate('/login');
    };

    // Shows the API's error message (validation errors or { error }) in a toast.
    const toastApiError = (err, fallback) => {
        const data = err.response?.data;
        const message = data?.errors?.[0]?.msg || data?.error || data?.message || fallback;
        toast.error(message, { autoClose: 2000 });
    };

    const handleResetPassword = async (formData) => {
        try {
            await axios.put('/api/user/reset', formData);
            toast('Successfully Reset Password', { autoClose: 1000 });
            navigate('/');
        } catch (err) {
            toastApiError(err, 'Could not reset password');
        }
    };

    // Forgot password, step 1: email a one-time code. formData: { email }
    const handleForgotPassword = async (formData) => {
        try {
            await axios.post('/api/user/forget-password', formData);
            toast('If an account exists with that email, an OTP has been sent', { autoClose: 2000 });
            return true;
        } catch (err) {
            toastApiError(err, 'Could not send OTP');
            return false;
        }
    };

    // Forgot password, step 2: verify the code. formData: { email, otp }
    // Returns the reset token needed for step 3, or null.
    const handleOtpVerification = async (formData) => {
        try {
            const response = await axios.put('/api/user/otp-verification', formData);
            toast('OTP successfully verified', { autoClose: 1000 });
            return response.data.resetToken;
        } catch (err) {
            toastApiError(err, 'Invalid OTP');
            return null;
        }
    };

    // Forgot password, step 3: formData: { email, resetToken, newPassword }
    const handleResetForgotPassword = async (formData) => {
        try {
            await axios.put('/api/user/reset-forget-password', formData);
            toast('Password successfully reset', { autoClose: 1000 });
            navigate('/login');
            return true;
        } catch (err) {
            toastApiError(err, 'Could not reset password');
            return false;
        }
    };

    const handlePropertyCreation = async (formData) => {
        try {
            const response = await axios.post('/api/property/post-property', formData, {
                headers: { 'Authorization': localStorage.getItem('token') },
            });
            if (response.status === 201) {
                toast('Property created successfully', { autoClose: 1000 });
                navigate('/home');
            }
        } catch (err) {
            console.error('Property creation error:', err.response ? err.response.data : err.message);
            toast.error(apiMessage(err, 'Property creation failed'), { autoClose: 2500 });
        }
    };

    const handleAuctionCreation = async (formData) => {
        try {
            const response = await axios.post('/api/auction/create', formData, {
                headers: { 'Authorization': localStorage.getItem('token') },
            });
            if (response.status === 201) {
                toast('Auction created successfully', { autoClose: 1000 });
                navigate('/auctions');
            }
        } catch (err) {
            console.error('Auction creation error:', err.response ? err.response.data : err.message);
            toast.error(apiMessage(err, 'Auction creation failed'), { autoClose: 2500 });
        }
    };

    
    
    

    return (
        <AuthContext.Provider value={{ state, handleRegister, handleLogin, handleLogout, handleResetPassword, handleForgotPassword, handleOtpVerification,
         handleResetForgotPassword,handlePropertyCreation,handleAuctionCreation }}>
            { props.children }
        </AuthContext.Provider>
    );
}

export default AuthProvider;
