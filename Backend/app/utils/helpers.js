import { validationResult } from 'express-validator';
import { removeUpload } from './files.js';

// Wraps an async route handler so rejected promises reach the error handler
// instead of becoming unhandled rejections (which crash Node).
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const isStaff = (req) => req.role === 'admin' || req.role === 'moderator';

// Staff may act on any document; everyone else only on their own.
export const ownedFilter = (req, id) => (isStaff(req) ? { _id: id } : { _id: id, user: req.userId });

// Unapproved listings are visible only to staff and to their owner.
export const canView = (req, doc) =>
    doc.approved || isStaff(req) || (req.userId && String(doc.user) === String(req.userId));

// Copies only the listed fields from source, skipping ones that were not sent.
// Unlike `body.x || doc.x`, this lets a field be set to 0 or an empty value.
export const assignDefined = (target, source, fields) => {
    fields.forEach((field) => {
        if (source[field] !== undefined) target[field] = source[field];
    });
    return target;
};

export const pick = (source, fields) => assignDefined({}, source, fields);

// Sends a 400 with the validation errors (and discards any uploaded file).
// Returns true when the request was rejected.
export const rejectIfInvalid = (req, res) => {
    const errors = validationResult(req);
    if (errors.isEmpty()) return false;
    if (req.file) removeUpload(`/uploads/${req.file.filename}`);
    res.status(400).json({ errors: errors.array() });
    return true;
};
