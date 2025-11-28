import { User } from '../database/config.js';

declare global {
    namespace Express {
        interface Request {
            user?: User;
        }
    }
}

export {};