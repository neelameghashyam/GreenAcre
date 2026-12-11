import mongoose from 'mongoose';

// Rejects malformed ids with a 400 instead of letting Mongoose throw a CastError (500).
const validateObjectId = (param = 'id') => (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params[param])) {
        return res.status(400).json({ error: `Invalid ${param}` });
    }
    next();
};

export default validateObjectId;
