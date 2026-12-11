import { Schema, model } from 'mongoose'

const userSchema = new Schema({
    name: String,
    phone: Number,
    email: String,
    password: String,
    role: {
        type: String,
        enum: ['user', 'moderator', 'admin'],
        default: "user"
    },
    // Password-reset OTP: only a hash is stored, never the code itself.
    otpHash: String,
    otpExpiresAt: Number,
    otpAttempts: { type: Number, default: 0 }
}, { timestamps: true })

// Never send secrets to the client, however a user document is serialized
// (direct responses, populate(), arrays, ...).
userSchema.set('toJSON', {
    transform: (doc, ret) => {
        delete ret.password
        delete ret.otpHash
        delete ret.otpExpiresAt
        delete ret.otpAttempts
        delete ret.otpSendMail // legacy field
        return ret
    }
})

const User = model('User', userSchema)

export default User
