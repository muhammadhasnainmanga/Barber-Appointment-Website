const express = require('express');
const AuthadminRouter = express.Router();
const {checkLogin, logoutUser, rotateAccessToken, changePassword} = require('../../controllers/Admin-Controllers/admin.controller.js');
const {verifyJWT} = require('../../middleware/auth.middleware.js');
const {createRateLimiter} = require('../../middleware/security.middleware.js');

const loginRateLimit = createRateLimiter({
  limit: 10,
  windowMs: 15 * 60 * 1000,
  message: 'Too many login attempts. Please wait and try again.',
});

AuthadminRouter.route('/login').post(loginRateLimit, checkLogin);

AuthadminRouter.route('/logout').post(logoutUser);

AuthadminRouter.route('/refresh-token').post(rotateAccessToken);

//Protected route
AuthadminRouter.route('/change-password').post(verifyJWT , changePassword);



module.exports = AuthadminRouter;
