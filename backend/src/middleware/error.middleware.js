const logger = require("../utils/logger");

const errorHandler = (err, req, res, next) => {
    const status = err.statusCode || 500;
    const message = `${req.method} ${req.path || req.url} ${status}`;
    if (status >= 500) logger.error(message, err);
    else logger.debug(`${message}: ${err.message}`);

    res.status(
        status
    )
    .json({
        success:false,
        message:
            err.message || "Internal Server Error"

    });

};

module.exports = errorHandler;
