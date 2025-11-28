import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

let db: Database.Database | null = null;

export interface User {
    id: number;
    username: string;
    password: string;
    role: 'admin' | 'api' | 'readonly';
    created_at: string;
    updated_at: string;
}

export interface Token {
    id: number;
    token: string;
    user_id: number;
    expires_at: string;
    created_at: string;
    consumed_at: string | null;
}

export function initializeDatabase(): Database.Database {
    if (db) return db;
    
    // Ensure database directory exists
    const dbDir = path.dirname('./database/users.db');
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }
    
    db = new Database('./database/users.db');
    
    // Create empty tables - no default users
    const schema = `
-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'readonly',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Tokens table for temporary access tokens
CREATE TABLE IF NOT EXISTS tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token VARCHAR(255) UNIQUE NOT NULL,
    user_id INTEGER,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    consumed_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Index for better performance
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_tokens_token ON tokens(token);
CREATE INDEX IF NOT EXISTS idx_tokens_expires_at ON tokens(expires_at);
    `;
    
    try {
        db.exec(schema);
        console.log('Database schema initialized successfully (empty)');
    } catch (error) {
        console.error('Failed to execute schema:', error);
        throw error;
    }
    
    console.log('Database initialized successfully');
    return db;
}

export function getDatabase(): Database.Database {
    if (!db) {
        initializeDatabase();
    }
    return db!;
}

export function closeDatabase(): void {
    if (db) {
        db.close();
        db = null;
    }
}

// Check if any users exist in the database
export function hasAnyUsers(): boolean {
    const db = getDatabase();
    const count = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    return count.count > 0;
}