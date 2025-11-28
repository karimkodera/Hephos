import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { getDatabase, User, Token } from '../database/config.js';

// Types
interface UserCredentials {
    username: string;
    password: string;
}

const SALT_ROUNDS = 10;

export async function validateUser(username: string, password: string): Promise<User | null> {
    const db = getDatabase();
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as User | undefined;
    
    if (!user) return null;
    
    const isValidPassword = await bcrypt.compare(password, user.password);
    return isValidPassword ? user : null;
}

export async function createUser(username: string, password: string, role: 'admin' | 'api' | 'readonly' = 'readonly'): Promise<User> {
    const db = getDatabase();
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    
    const result = db.prepare('INSERT INTO users (username, password, role) VALUES (?, ?, ?)').run(username, hashedPassword, role);
    
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as User | undefined;
    if (!user) {
        throw new Error('Failed to create user');
    }
    return user;
}

export async function generateUsernamePasswd(token: string): Promise<UserCredentials> {
    const hash = crypto.createHmac('sha256', token).digest('hex');
    const username = hash.substring(0, 8);
    const password = hash.substring(8, 24);
    
    // Create temporary user with api role for this token
    try {
        await createUser(username, password, 'api');
    } catch (error) {
        // User might already exist from previous token with same hash
        console.log('User might already exist:', username);
    }
    
    return { username, password };
}

export function generateToken(userId: number): string {
    const db = getDatabase();
    const token = crypto.randomBytes(12).toString('hex');
    const expiresAt = new Date(Date.now() + (24 * 60 * 60 * 1000)); // 24 hours
    
    db.prepare('INSERT INTO tokens (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt.toISOString());
    
    return token;
}

export function isTokenValid(token: string): boolean {
    if (!token || token === 'forbidden' || token === 'invalid') {
        return false;
    }
    
    const db = getDatabase();
    
    try {
        // First check if token exists at all
        const tokenExists = db.prepare('SELECT * FROM tokens WHERE token = ?').get(token) as Token | undefined;
        console.log('Token exists:', !!tokenExists);
        
        if (!tokenExists) {
            console.log('Token not found in database');
            return false;
        }
        
        // Check if token is valid (not expired and not consumed)
        const validToken = db.prepare(`
            SELECT * FROM tokens 
            WHERE token = ? 
            AND datetime(expires_at) > datetime('now') 
            AND consumed_at IS NULL
        `).get(token) as Token | undefined;
        
        console.log('Token valid:', !!validToken);
        console.log('Token expires at:', tokenExists.expires_at);
        console.log('Current time:', new Date().toISOString());
        
        return !!validToken;
    } catch (error) {
        console.error('Error validating token:', error);
        return false;
    }
}

export function consumeToken(token: string): boolean {
    const db = getDatabase();
    const result = db.prepare("UPDATE tokens SET consumed_at = datetime('now') WHERE token = ? AND consumed_at IS NULL").run(token);
    return result.changes > 0;
}

export function getUserById(id: number): User | null {
    const db = getDatabase();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User | undefined;
    return user || null;
}

export function getUserByUsername(username: string): User | null {
    const db = getDatabase();
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as User | undefined;
    return user || null;
}

// Cleanup expired tokens periodically
export function cleanupExpiredTokens(): void {
    const db = getDatabase();
    db.prepare("DELETE FROM tokens WHERE expires_at < datetime('now')").run();
}

// Run cleanup every hour
setInterval(cleanupExpiredTokens, 60 * 60 * 1000);