// Dev mode turns on the user switcher (log in as anyone, no password) and the
// dev mail outbox. It needs DEV_MODE=true AND must not be a production run,
// so a stray DEV_MODE on a deployed server is not enough to enable it.
export const devModeEnabled = () =>
    process.env.DEV_MODE === 'true' && process.env.NODE_ENV !== 'production';
