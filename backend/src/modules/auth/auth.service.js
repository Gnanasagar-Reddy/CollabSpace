const { hashPassword, verifyPassword, isLegacyHash } = require("../../utils/password");
const User = require("./user.model");
const ApiError = require("../../utils/ApiError");
const jwt = require("jsonwebtoken");
const RefreshToken = require("./refreshToken.model");

const {
    generateAccessToken,
    generateRefreshToken
} = require("../../utils/jwt");

const REFRESH_TOKEN_LIFETIME =
    7 * 24 * 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_BYTES = 72;
const MAX_NAME_LENGTH = 100;

const normalizeEmail = (email) => {
    if (typeof email !== "string") {
        return null;
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return null;
    }

    return cleanEmail;
};

const validateRegistrationData = (userData) => {
    const name =
        typeof userData?.name === "string"
            ? userData.name.trim()
            : null;
    const email = normalizeEmail(userData?.email);
    const password = userData?.password;

    if (
        !name ||
        name.length > MAX_NAME_LENGTH
    ) {
        throw new ApiError(
            400,
            "Name must be between 1 and 100 characters"
        );
    }

    if (!email) {
        throw new ApiError(
            400,
            "A valid email address is required"
        );
    }

    if (
        typeof password !== "string" ||
        password.length < MIN_PASSWORD_LENGTH ||
        Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES
    ) {
        throw new ApiError(
            400,
            "Password must be at least 6 characters and at most 72 UTF-8 bytes"
        );
    }

    return {
        name,
        email,
        password,
        avatar: typeof userData?.avatar === "string"
            ? userData.avatar
            : ""
    };
};

const issueRefreshToken = async (userId) => {
    const refreshToken = generateRefreshToken(userId);

    await RefreshToken.create({
        user: userId,
        token: refreshToken,
        expiresAt: new Date(
            Date.now() + REFRESH_TOKEN_LIFETIME
        )
    });

    return refreshToken;
};

const registerUser = async (userData) => {
    const {
        name,
        email,
        password,
        avatar
    } = validateRegistrationData(userData);

    const existingUser = await User.findOne({
        email
    });

    if (existingUser) {
        throw new ApiError(409, "User already exists");
    }

    const hashedPassword = await hashPassword(password);

    let user;

    try {
        user = await User.create({
            name,
            email,
            password: hashedPassword,
            avatar
        });
    } catch (error) {
        if (error?.code === 11000) {
            throw new ApiError(409, "User already exists");
        }

        throw error;
    }

    return user;
};


const loginUser = async (email, password) => {
    const normalizedEmail = normalizeEmail(email);

    if (
        !normalizedEmail ||
        typeof password !== "string" ||
        Buffer.byteLength(password, "utf8") > 1024
    ) {
        throw new ApiError(401, "Invalid email or password");
    }

    let user = await User.findOne({
        email: normalizedEmail
    });

    if (!user) {
        throw new ApiError(401, "Invalid email or password");
    }

    const isPasswordValid = await verifyPassword(
        password,
        user.password
    );

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid email or password");
    }

    if (isLegacyHash(user.password)) {
        const upgraded = await User.findOneAndUpdate(
            { _id: user._id, password: user.password },
            { $set: { password: await hashPassword(password) } },
            { returnDocument: 'after' }
        );
        // Another login/reset may have changed the hash while we derived it.
        // Verify the winning full-length password before issuing any tokens.
        user = upgraded || await User.findById(user._id);
        if (!user || (!upgraded && !await verifyPassword(password, user.password))) {
            throw new ApiError(401, "Invalid email or password");
        }
    }

    const accessToken =
        generateAccessToken(user._id);


    const refreshToken = await issueRefreshToken(
        user._id
    );

    return {
        user,
        accessToken,
        refreshToken
    };
};

const refreshAccessToken = async (refreshToken) => {
    if (!refreshToken) {
        throw new ApiError(
            401,
            "Refresh token is required"
        );
    }

    let decoded;

    try {
        decoded = jwt.verify(
            refreshToken,
            process.env.JWT_REFRESH_SECRET
        );
    } catch (error) {
        throw new ApiError(
            401,
            "Invalid or expired refresh token"
        );
    }


    const storedToken =
        await RefreshToken.findOneAndDelete({
            token: refreshToken,
            user: decoded.userId,
            expiresAt: {
                $gt: new Date()
            }
        });

    if (!storedToken) {
        throw new ApiError(
            401,
            "Invalid or expired refresh token"
        );
    }

    const newRefreshToken = await issueRefreshToken(
        decoded.userId
    );

    const accessToken = generateAccessToken(
        decoded.userId
    );

    return {
        accessToken,
        refreshToken: newRefreshToken
    };
};

const logoutUser = async (refreshToken) => {

    await RefreshToken.deleteOne({
        token: refreshToken
    });

};
const changePassword = async (userId, currentPassword, newPassword) => {
    if (typeof currentPassword !== "string" || !currentPassword || Buffer.byteLength(currentPassword, "utf8") > 1024) {
        throw new ApiError(400, "Current password is required");
    }
    if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(newPassword, "utf8") > MAX_PASSWORD_BYTES) {
        throw new ApiError(400, "Password must be at least 6 characters and at most 72 UTF-8 bytes");
    }
    const user = await User.findById(userId);
    if (!user) throw new ApiError(401, "Please sign in again");
    if (!await verifyPassword(currentPassword, user.password)) {
        throw new ApiError(400, "Current password is incorrect");
    }
    if (await verifyPassword(newPassword, user.password)) {
        throw new ApiError(400, "Choose a different password from your current password");
    }
    const password = await hashPassword(newPassword);
    await User.db.transaction(async (session) => {
        const result = await User.updateOne(
            { _id: userId, password: user.password },
            { $set: { password } },
            { session }
        );
        if (!result.matchedCount) throw new ApiError(409, "Your password changed during this request. Please sign in again.");
        await RefreshToken.deleteMany({ user: userId }, { session });
    });
};

module.exports = {
    changePassword,

    registerUser,

    loginUser,

    refreshAccessToken,

    logoutUser

};
