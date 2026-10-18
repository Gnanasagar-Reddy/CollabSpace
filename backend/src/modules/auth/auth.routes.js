const express = require("express");

const router = express.Router();

const {
    register,
    login,
    refreshToken,
    logout,
    changePassword
} = require("./auth.controller");

const protect = require("../../middleware/auth.middleware");
const {
    loginLimiter,
    registrationLimiter,
    refreshLimiter,
    passwordLimiter
} = require("../../middleware/rateLimit.middleware");

router.post(
    "/register",
    registrationLimiter,
    register
);

router.post(
    "/login",
    loginLimiter,
    login
);

router.post(
    "/refresh-token",
    refreshLimiter,
    refreshToken
);

router.post("/logout", logout);
router.patch("/change-password", protect, passwordLimiter, changePassword);

router.get("/me", protect, (req, res) => {

    res.json({

        success:true,

        user:req.user

    });

});

module.exports = router;
