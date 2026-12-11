import User from "../models/userModel.js";
import bcryptjs from "bcryptjs";
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { sendMail } from "../utils/mailer.js";
import { rejectIfInvalid, pick, assignDefined } from "../utils/helpers.js";

const userCntrl = {};

const ROLES = ['user', 'moderator', 'admin'];
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const RESET_TOKEN_TTL = '15m';

const hashPassword = async (plain) => bcryptjs.hash(plain, await bcryptjs.genSalt(10));
const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

// The reset token is signed with a key that includes the current password hash,
// so it stops working as soon as the password changes (single use).
const resetTokenKey = (user) => `${process.env.JWT_SECRET}:${user.password}`;

const clearOtp = (user) => {
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
};

// Register new user
userCntrl.register = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    // Only accept known fields: a client must not be able to set its own role.
    const user = new User(pick(req.body, ['name', 'email', 'phone', 'password']));
    user.password = await hashPassword(user.password);

    // The very first account becomes the admin.
    if ((await User.countDocuments()) === 0) {
        user.role = "admin";
    }

    await user.save();
    res.status(201).json(user);
};

// Login user
userCntrl.login = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcryptjs.compare(password, user.password))) {
        return res.status(404).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
};

// Change password while logged in
userCntrl.resetPass = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const { password, newPassword } = req.body;
    const user = await User.findById(req.userId);
    if (!user || !(await bcryptjs.compare(password, user.password))) {
        return res.status(400).json({ error: "Current password is incorrect." });
    }

    user.password = await hashPassword(newPassword);
    await user.save();
    res.status(200).json({ message: "Password reset successful." });
};

// List all users (admin / moderator)
userCntrl.account = async (req, res) => {
    const users = await User.find();
    res.json(users);
};

userCntrl.edit = async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) {
        return res.status(404).json({ error: "User not found" });
    }
    assignDefined(user, req.body, ['name', 'phone']);
    await user.save();
    res.status(200).json(user);
};

userCntrl.myAccount = async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) {
        return res.status(404).json({ error: "User not found" });
    }
    res.status(200).json(user);
};

// Fetch user account by ID
userCntrl.OwnerAccount = async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
        return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
};

// Forgot password: step 1 - email a one-time code
userCntrl.forgotPassword = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const genericResponse = { message: "If an account exists with that email, an OTP has been sent." };
    const user = await User.findOne({ email: req.body.email });
    // Same answer whether or not the account exists, so emails can't be enumerated.
    if (!user) {
        return res.status(200).json(genericResponse);
    }

    const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    user.otpHash = hashOtp(otp);
    user.otpExpiresAt = Date.now() + OTP_TTL_MS;
    user.otpAttempts = 0;
    await user.save();

    await sendMail({
        to: user.email,
        subject: 'Password Reset',
        text: `Your OTP for password reset is: ${otp}. It expires in 5 minutes.`
    });

    res.status(200).json(genericResponse);
};

// Forgot password: step 2 - verify the code, receive a short-lived reset token
userCntrl.otpVerification = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const { email, otp } = req.body;
    const user = await User.findOne({ email });
    if (!user || !user.otpHash) {
        return res.status(400).json({ error: "Invalid OTP" });
    }

    if (Date.now() > user.otpExpiresAt || user.otpAttempts >= OTP_MAX_ATTEMPTS) {
        clearOtp(user);
        await user.save();
        return res.status(400).json({ error: "OTP has expired, please request a new one" });
    }

    if (hashOtp(otp) !== user.otpHash) {
        user.otpAttempts += 1;
        await user.save();
        return res.status(400).json({ error: "Invalid OTP" });
    }

    clearOtp(user);
    await user.save();

    const resetToken = jwt.sign(
        { userId: user._id, purpose: 'password-reset' },
        resetTokenKey(user),
        { expiresIn: RESET_TOKEN_TTL }
    );
    res.status(200).json({ message: "OTP verified successfully", resetToken });
};

// Forgot password: step 3 - set a new password using the reset token
userCntrl.resetForgotPassword = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const { email, resetToken, newPassword } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
        return res.status(400).json({ error: "Invalid or expired reset token" });
    }

    try {
        const data = jwt.verify(resetToken, resetTokenKey(user));
        if (data.purpose !== 'password-reset' || String(data.userId) !== String(user._id)) {
            throw new Error('wrong token');
        }
    } catch {
        return res.status(400).json({ error: "Invalid or expired reset token" });
    }

    user.password = await hashPassword(newPassword);
    clearOtp(user);
    await user.save();
    res.status(200).json({ message: "Password reset successful" });
};

// Change user role (admin)
userCntrl.changeRole = async (req, res) => {
    const { id } = req.params;
    if (id === String(req.userId)) {
        return res.status(400).json({ error: "You can't change your own role" });
    }

    const { role } = req.body;
    if (!ROLES.includes(role)) {
        return res.status(400).json({ error: `role must be one of: ${ROLES.join(', ')}` });
    }

    // Only the role is updated - never arbitrary fields from the body.
    const user = await User.findByIdAndUpdate(id, { role }, { new: true, runValidators: true });
    if (!user) {
        return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
};

// Delete user (admin)
userCntrl.destroy = async (req, res) => {
    const { id } = req.params;
    if (id === String(req.userId)) {
        return res.status(400).json({ error: "You can't delete your own account" });
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
        return res.status(404).json({ error: "User not found" });
    }
    res.status(200).json({ message: "User deleted successfully", user });
};

export default userCntrl;
