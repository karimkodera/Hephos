// Main auth module exports
export { initializeAuth, requireAuth, requireApiRole, requireAdminRole } from './middleware.js';
export { validateUser, generateToken, generateUsernamePasswd, isTokenValid, consumeToken, createUser, getUserById, getUserByUsername } from './config.js';
export { default as authRoutes } from './routes.js';