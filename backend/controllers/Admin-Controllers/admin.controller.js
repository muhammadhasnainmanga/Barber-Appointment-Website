const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {ApiError} = require('../../utils/ApiError.utils.js');
const {GetDb} = require('../../database/connect.db.js');
const {generateAccessAndRefreshToken , logoutSession} = require('../../services/auth.service.js');

const authCookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
};

//Login
const checkLogin = async (req,res) => {
    try {
        const {Username, Password} = req.body || {};
        const username = typeof Username === 'string' ? Username.trim() : '';
        const password = typeof Password === 'string' ? Password : '';

        if(!username || !password){
            throw new ApiError(400, "Either Password or Username is empty");
        }
        if (username.length > 128 || Buffer.byteLength(password, 'utf8') > 72) {
            throw new ApiError(400, 'Invalid username or password');
        }

        const db = GetDb();

        const [rows] = await db.promise().query(
            `SELECT * FROM ADMIN WHERE USERNAME = ?`,
            [username]
        );

        if(rows.length === 0){
            throw new ApiError(401, 'Invalid username or password');
        }

        const user = rows[0];
        const passwordMatch = await bcrypt.compare(password, user.password_hash);

        if(!passwordMatch){
            throw new ApiError(401, 'Invalid username or password');
        }

        //Access and Refresh tokens can be generated here and sent to the client for further authentication and authorization.
        const {accessToken, refreshToken} = await generateAccessAndRefreshToken({username: user.username, id: user.id});

        //Sending tokens to the user through cookies
        //response back to frontend
        res.status(200)
        .cookie("accessToken", accessToken, authCookieOptions)
        .cookie("refreshToken", refreshToken, authCookieOptions)
        .json({
            id: user.id,
            username: user.username,
        });

    } catch (error) {
        const status = error.statusCode || 500;
        if (status >= 500) console.error('Admin login failed:', error.message);
        res.status(status).json({message: status >= 500 ? 'Login is temporarily unavailable.' : error.message});
    }
}

//Logout
const logoutUser = async (req, res) => {
    try {
        const refreshToken = req.cookies?.refreshToken;
    
        if(!refreshToken){
            return logoutSession(res, null, 200, "Already logged out");
        }

        const verifyJWT = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET, {
            algorithms: ['HS256'],
        });

        //case 1 : token sahi hai
        return await logoutSession(res, verifyJWT?.id, 200, "User logged out successfully");

    } catch (error) {
        //case 2 : expire tha
        if(error.name === 'TokenExpiredError'){
            console.log("Logout due to fraudulant token");
            return logoutSession(res, null, 200, "Logout with expired refresh token");
        }else
            //case 3 : fraudulant tha
            if(error.name === 'JsonWebTokenError'){
                console.log("Logout due to fraudulant token");
                return logoutSession(res, null, 401, "Logout due to fraudulant token");
            }
        else{
            const status = error.statusCode || 500;
            if (status >= 500) console.error('Admin logout failed:', error.message);
            res.status(status).json({message: status >= 500 ? 'Logout is temporarily unavailable.' : error.message});
        }
    }
}

//Change password //Authenticated Route
const changePassword = async (req,res) => {
    try {
        const {currentPassword, nextPassword, confirmPassword} = req.body || {};

        if ([currentPassword, nextPassword, confirmPassword].some((value) => typeof value !== 'string')) {
            throw new ApiError(400, 'All password fields are required.');
        }
        if (Buffer.byteLength(currentPassword, 'utf8') > 72) {
            throw new ApiError(400, 'Current password is invalid.');
        }
        if (nextPassword.length < 12 || Buffer.byteLength(nextPassword, 'utf8') > 72) {
            throw new ApiError(400, 'Use a password between 12 and 72 bytes.');
        }
        if (nextPassword !== confirmPassword) {
            throw new ApiError(400, 'New passwords do not match.');
        }

        const db = GetDb();

        const [rows] = await db.promise().query(
            'SELECT password_hash FROM admin WHERE id = ?',
            [req.user?.id]
        );

        if(rows.length === 0){ throw new ApiError(401, "Password not found")}

        const password_hash = rows[0].password_hash;

        const comparePassword = await bcrypt.compare(currentPassword, password_hash);

        if(!comparePassword){
            throw new ApiError(401, "Invalid Current Passward");
        }

        //Extra check
        if(currentPassword === nextPassword){
            throw new ApiError(401, "New Password is same as old Passowrd");
        }

        const nextPassword_hash = await bcrypt.hash(nextPassword, 10);

        await db.promise().query(
            'UPDATE admin SET password_hash = ? WHERE id = ?',
            [nextPassword_hash, req.user?.id]
        );

        return res.status(200)
        .json({
            message: "Password Changed Successfully"
        });

    } catch (error) {
        const status = error.statusCode || 500;
        if (status >= 500) console.error('Admin password update failed:', error.message);
        res.status(status).json({message: status >= 500 ? 'Password update is temporarily unavailable.' : error.message});
    }
}

//RefreshToken generator new one
const rotateAccessToken = async (req, res) => {
    try {
            const incomingRefreshToken = req.cookies.refreshToken;
        
            if(!incomingRefreshToken){
                throw new ApiError(401, "Unathorized Request - No Refresh token in the cookies");
            }
         
            const verifyJWT = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET, {
                algorithms: ['HS256'],
            });
            
            const db = GetDb();

            //case 1 : token bilkul theek hai
            const [row] = await db.promise().query(
                `Select id, username, RefreshToken from admin WHERE id = ?`,
                [verifyJWT?.id]
            ); 
            
            if(row.length === 0){
                // throw new ApiError(401, "Either decode token is empty - user from db is empty");
                console.log("No user found in the db");
                return logoutSession(res, null, 401, "Account not found");
            }    

            const user = row[0];
        
            if(user.refresh_token !== incomingRefreshToken){
                // throw new ApiError(401, "Invalid or wrong token - cookies vs Db - used or expired");
                console.log("Db RefreshToken not matched with cookie");
                return logoutSession(res, verifyJWT.id, 401, "Session mismatch — please log in again");
            }
        
            const {username, id} = user;
            const {accessToken, refreshToken} = await generateAccessAndRefreshToken({username, id});
        
            //response back to frontend
            res.status(200)
            .cookie("accessToken", accessToken, authCookieOptions)
            .cookie("refreshToken", refreshToken, authCookieOptions)
            .json({
                message : "Access and Refresh Token updated successfully"
            });

    } catch (error) {
        //case 2 : expire tha
        if(error.name === 'TokenExpiredError'){
            return logoutSession(res, null, 401, 'Session expired. Please log in again.');
        }else
            //case 3 : fraudulant tha
            if(error.name === 'JsonWebTokenError'){
                return logoutSession(res, null, 401);
            }
        else{
            console.error('Admin token refresh failed:', error?.message || 'Unknown error');
            res.status(error.statusCode || 500).json({message: error.statusCode ? error.message : 'Session refresh is temporarily unavailable.'});
        }
    }
}



module.exports = {
    checkLogin,
    logoutUser,
    rotateAccessToken,
    changePassword
}
