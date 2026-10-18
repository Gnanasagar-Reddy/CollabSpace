const logger = require("../utils/logger");
const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        await mongoose.connect(
            process.env.MONGO_URI
        );
        logger.debug(
            "MongoDB Connected"
        );

    } catch (error) {
        logger.error(
            "Database Connection Failed:",
            error
        );
        process.exit(1);
    }
};

module.exports = connectDB;
