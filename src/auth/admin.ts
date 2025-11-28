import express, { Request, Response } from 'express';
import { requireAuthOrFirstUser, requireAdminRole } from './middleware.js';
import { createUser, getUserById, getUserByUsername } from './config.js';
import { getDatabase, hasAnyUsers } from '../database/config.js';

const router = express.Router();

// Get all users (admin only, unless no users exist)
router.get('/users', requireAuthOrFirstUser, requireAdminRole, (req: Request, res: Response) => {
    try {
        const db = getDatabase();
        const users = db.prepare(`
            SELECT id, username, role, created_at, updated_at 
            FROM users 
            ORDER BY created_at DESC
        `).all();
        res.json(users);
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// Create new user (admin only, OR first user if no users exist)
router.post('/users', requireAuthOrFirstUser, requireAdminRole, async (req: Request, res: Response) => {
    try {
        const { username, password, role } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }
        
        // For first user, default to admin role and validate role
        let userRole = role;
        if (!hasAnyUsers()) {
            userRole = 'admin'; // First user is always admin
            console.log('Creating first user as admin:', username);
        } else {
            // Validate role for subsequent users
            if (!role || !['admin', 'api', 'readonly'].includes(role)) {
                return res.status(400).json({ error: 'Invalid role. Must be admin, api, or readonly' });
            }
        }
        
        const existingUser = getUserByUsername(username);
        if (existingUser) {
            return res.status(409).json({ error: 'Username already exists' });
        }
        
        const user = await createUser(username, password, userRole);
        res.status(201).json({
            id: user.id,
            username: user.username,
            role: user.role,
            created_at: user.created_at,
            message: !hasAnyUsers() ? 'First admin user created successfully' : 'User created successfully'
        });
    } catch (error) {
        console.error('Error creating user:', error);
        res.status(500).json({ error: 'Failed to create user' });
    }
});

// Get user by ID (admin only)
router.get('/users/:id', requireAuthOrFirstUser, requireAdminRole, (req: Request, res: Response) => {
    try {
        const userId = parseInt(req.params.id);
        if (isNaN(userId)) {
            return res.status(400).json({ error: 'Invalid user ID' });
        }
        
        const user = getUserById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        res.json({
            id: user.id,
            username: user.username,
            role: user.role,
            created_at: user.created_at,
            updated_at: user.updated_at
        });
    } catch (error) {
        console.error('Error fetching user:', error);
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// Delete user (admin only)
router.delete('/users/:id', requireAuthOrFirstUser, requireAdminRole, (req: Request, res: Response) => {
    try {
        const userId = parseInt(req.params.id);
        if (isNaN(userId)) {
            return res.status(400).json({ error: 'Invalid user ID' });
        }
        
        const db = getDatabase();
        const result = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
        
        if (result.changes === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        console.error('Error deleting user:', error);
        res.status(500).json({ error: 'Failed to delete user' });
    }
});

// Get all tokens (admin only)
router.get('/tokens', requireAuthOrFirstUser, requireAdminRole, (req: Request, res: Response) => {
    try {
        const db = getDatabase();
        const tokens = db.prepare(`
            SELECT t.id, t.token, t.expires_at, t.created_at, t.consumed_at,
                   u.username, u.role
            FROM tokens t
            JOIN users u ON t.user_id = u.id
            ORDER BY t.created_at DESC
        `).all();
        res.json(tokens);
    } catch (error) {
        console.error('Error fetching tokens:', error);
        res.status(500).json({ error: 'Failed to fetch tokens' });
    }
});

// Check if database is empty (public endpoint)
router.get('/status', (req: Request, res: Response) => {
    const isEmpty = !hasAnyUsers();
    res.json({ 
        isEmpty,
        message: isEmpty ? 'No users exist. Create the first admin user.' : 'Users exist. Authentication required.'
    });
});

export default router;