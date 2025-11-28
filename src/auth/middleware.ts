import passport from 'passport';
import { BasicStrategy } from 'passport-http';
import { validateUser } from './config.js';
import { Express, Request, Response, NextFunction } from 'express';
import { User, hasAnyUsers } from '../database/config.js';

// Configure passport with BasicStrategy
passport.use(new BasicStrategy(async (username: string, password: string, done) => {
    try {
        console.log('Attempting to validate user:', username);
        const user = await validateUser(username, password);
        if (user) {
            console.log('User validated successfully:', user.username);
            return done(null, user);
        } else {
            console.log('Invalid credentials for user:', username);
            return done(null, false);
        }
    } catch (error) {
        console.error('Error during authentication:', error);
        return done(error);
    }
}));

// Middleware function for basic authentication
export const requireAuth = passport.authenticate('basic', { session: false });

// Middleware to allow first user creation without auth, then require auth
export const requireAuthOrFirstUser = (req: Request, res: Response, next: NextFunction) => {
    if (!hasAnyUsers()) {
        console.log('No users exist - allowing first user creation without authentication');
        return next();
    }
    
    console.log('Users exist - requiring authentication');
    return requireAuth(req, res, next);
};

// Middleware to check if user has 'api' role for SimpleFin endpoints
export const requireApiRole = (req: Request, res: Response, next: NextFunction) => {
    const user = req.user as User;
    
    if (!user) {
        console.log('No user found in request');
        return res.status(401).json({ error: 'Authentication required' });
    }
    
    console.log('Checking API role for user:', user.username, 'Role:', user.role);
    
    if (user.role !== 'api' && user.role !== 'admin') {
        console.log('User does not have required API role');
        return res.status(403).json({ error: 'API access role required' });
    }
    
    next();
};

// Middleware to check if user has admin role (except for first user)
export const requireAdminRole = (req: Request, res: Response, next: NextFunction) => {
    // Allow first user creation without admin check
    if (!hasAnyUsers()) {
        console.log('No users exist - allowing first user creation');
        return next();
    }
    
    const user = req.user as User;
    
    if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    
    if (user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    
    next();
};

// Initialize passport (call this in your main app)
export function initializeAuth(app: Express): void {
    app.use(passport.initialize());
}

// Extend Express Request type to include user
declare global {
    namespace Express {
        interface Request {
            user?: User;
        }
    }
}