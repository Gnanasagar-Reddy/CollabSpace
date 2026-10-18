const debugEnabled = () => process.env.LOG_LEVEL === "debug";
const singleLine = (value) => String(value).replace(/[\r\n]+/g, " ");

module.exports = {
    debug: (...values) => {
        if (debugEnabled()) console.debug(...values);
    },
    info: (message) => console.log(singleLine(message)),
    error: (message, error) => {
        console.error(singleLine(`${message}${error ? `: ${error.message || error}` : ""}`));
        if (debugEnabled() && error?.stack) console.error(error.stack);
    }
};
